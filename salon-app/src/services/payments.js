// Customers pay the salon after the visit (019, decision PAY-1, developer 2026-12-07; needs Razeen's written OK
// before real money: PRD §4 kept payments out of the MVP).
// - Who: the desk (owner, general manager, branch manager, receptionist) at their own branches. Stylists: never.
// - When: once the visit has started (still 'booked') or is completed. Never cancelled / no-show / moved bookings.
// - How: a Razorpay Payment Link (the desk opens Razorpay's page with its UPI QR, or sends the link on WhatsApp), or
//   the desk marks cash / card machine / UPI to the salon's own QR. Marking cancels an open link, so nobody pays twice.
// - Undo: owner or a manager, for a desk mark only, with a reason. Online payments are refunded in Razorpay (not here).
// The payments table is the record (who made / marked / undid it, when, why). "Booked value" stays "not collected"
// (rule K5); only rows with status 'paid' count as collected. Never logged: names, phones, amounts, keys.
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { pool, tx } from "../db/pool.js";
import { config } from "../config.js";
import { fail, forbidden, notFound } from "../lib/errors.js";
import { now } from "./clock.js";
import { requireBranch, logDenied, OWNER_OR_MANAGER } from "./context.js";
import { parse } from "./booking.js";
import * as rzp from "./razorpay.js";
import { sendText } from "./whatsapp-sender.js";
import { senderAllowed } from "./whatsapp-db.js";
import { doorFor } from "./whatsapp-feedback.js";
import { isDemoNumber } from "./whatsapp-demo-numbers.js";
import { noteOutbound } from "./whatsapp-chats.js";
import { rupees } from "./whatsapp-chat.js";

const DESK = ["owner", "general_manager", "branch_manager", "receptionist"];
async function deskOnly(ctx, req) { if (!DESK.includes(ctx.role)) { await logDenied(ctx, req, 403); throw forbidden(); } }

const amount = z.number().finite().min(1).max(100000);
const linkSchema = z.object({ amount: amount.optional() }).strict();
const markSchema = z.object({ method: z.enum(["cash", "card", "upi"]), amount: amount.optional() }).strict();
const undoSchema = z.object({ reason: z.string().trim().min(3).max(200) }).strict();
const LINK_DAYS = 3;                                         // a link stays payable for 3 days (Razorpay: 15 min … 6 months)
const toPaise = (v) => Math.round(Number(v) * 100) / 100;    // rupees, rounded to the paisa

const APPT = `SELECT a.id, a.org_id, a.branch_id, a.status, a.start_at, a.price_at_booking, a.customer_id,
                     c.display_name AS customer, c.phone_e164, s.name AS service, b.name AS branch
                FROM appointments a
                JOIN customers c ON c.id = a.customer_id AND c.org_id = a.org_id
                JOIN services s ON s.id = a.service_id AND s.org_id = a.org_id
                JOIN branches b ON b.id = a.branch_id AND b.org_id = a.org_id
               WHERE a.id = $1 AND a.org_id = $2`;
/** The booking, if this person may see it: another salon's (or none) is 404, another branch's 403 (both logged). */
async function load(c, ctx, req, id, lock = false) {
  const a = (await c.query(APPT + (lock ? " FOR UPDATE OF a" : ""), [String(id), ctx.orgId])).rows[0];
  if (!a) { await logDenied(ctx, req, 404); throw notFound(); }
  await requireBranch(ctx, req, a.branch_id, c);
  return a;
}
const isDue = (a) => a.status === "completed" || (a.status === "booked" && now() >= a.start_at);

const ROWS = `SELECT p.*, uc.display_name AS created_by_name, uu.display_name AS undone_by_name
                FROM payments p
                LEFT JOIN memberships mc ON mc.org_id = p.org_id AND mc.id = p.created_by LEFT JOIN users uc ON uc.id = mc.user_id
                LEFT JOIN memberships mu ON mu.org_id = p.org_id AND mu.id = p.undone_by LEFT JOIN users uu ON uu.id = mu.user_id
               WHERE p.org_id = $1 AND p.appointment_id = $2 ORDER BY p.id`;

/** May the salon send this customer a WhatsApp message now? "ok" | "not_allowed" | "window_closed". */
async function whatsappState(orgId, a) {
  if (isDemoNumber(a.phone_e164)) return "ok";              // WhatsApp demo: shows on the demo phone, nothing is sent
  const pnid = (await pool.query("SELECT whatsapp_phone_number_id AS pnid FROM orgs WHERE id=$1", [orgId])).rows[0]?.pnid;
  if (!doorFor(pnid) || !senderAllowed(a.phone_e164)) return "not_allowed";
  const chat = (await pool.query(
    "SELECT (last_in_at IS NOT NULL AND last_in_at > now() - interval '24 hours') AS open FROM whatsapp_chats WHERE org_id=$1 AND sender_e164=$2",
    [orgId, a.phone_e164])).rows[0];
  return chat?.open ? "ok" : "window_closed";
}

async function summary(ctx, a) {
  const rows = (await pool.query(ROWS, [ctx.orgId, a.id])).rows;
  const paid = rows.find((r) => r.status === "paid");
  const open = rows.find((r) => r.status === "pending" && r.link_url);
  return {
    due: isDue(a), price: Number(a.price_at_booking), online: rzp.onlineState(), testMode: !config.payments.live,
    paid: paid ? { amount: Number(paid.amount), method: paid.method, via: paid.provider_method ?? null, at: paid.paid_at,
      by: paid.created_by_name, canUndo: paid.method !== "online" && OWNER_OR_MANAGER.includes(ctx.role) } : null,
    link: open ? { amount: Number(open.amount), url: open.link_url, sentAt: open.sent_on_whatsapp_at, createdAt: open.created_at } : null,
    whatsapp: paid || !open ? null : await whatsappState(ctx.orgId, a),
    undone: rows.filter((r) => r.status === "undone").map((r) => ({ amount: Number(r.amount), method: r.method, at: r.ended_at,
      by: r.undone_by_name, reason: r.undo_reason })),
  };
}

/** A link turned out paid (Razorpay's webhook, or asking Razorpay): record it once; a WhatsApp receipt if it went out there. */
async function settlePaid(paymentId, link) {
  const p = rzp.capturedPayment(link);
  let r;
  try {
    r = await pool.query(
      `UPDATE payments SET status='paid', paid_at=$2, provider_payment_id=$3, provider_method=$4, ended_at=NULL
        WHERE id=$1 AND status IN ('pending','cancelled','expired') RETURNING org_id, appointment_id, amount, sent_on_whatsapp_at`,
      [paymentId, now(), p?.id ?? null, p?.method ?? null]);
  } catch (e) {
    // the booking was already marked paid another way: Razorpay took money twice. Shown to nobody automatically:
    // the owner refunds it in Razorpay's dashboard (out of scope here). Never logs ids, names or amounts.
    if (e.code === "23505") { console.warn("[payments] an online payment arrived for a booking already marked paid: refund it in Razorpay"); return; }
    throw e;
  }
  const row = r.rows[0];
  if (row?.sent_on_whatsapp_at) await sendReceipt(row).catch(() => {});
}

async function sendReceipt(row) {
  const a = (await pool.query(APPT, [row.appointment_id, row.org_id])).rows[0];
  if (!a) return;
  const text = `Payment received: ${rupees(row.amount)} for ${a.service} at ${a.branch}. Thank you, ${a.customer}! 🙏`;
  await sendToCustomer(row.org_id, a, text, null, "payment_receipt", false);
}

/** Send one WhatsApp message to the booking's customer through the salon's number (the same rules as staff replies). */
async function sendToCustomer(orgId, a, text, sentBy, kind, strict = true, opts = {}) {
  const demo = isDemoNumber(a.phone_e164);
  const pnid = (await pool.query("SELECT whatsapp_phone_number_id AS pnid FROM orgs WHERE id=$1", [orgId])).rows[0]?.pnid;
  const provider = doorFor(pnid);
  const chat = (await pool.query(
    "SELECT id, (last_in_at IS NOT NULL AND last_in_at > now() - interval '24 hours') AS open FROM whatsapp_chats WHERE org_id=$1 AND sender_e164=$2",
    [orgId, a.phone_e164])).rows[0];
  if (!demo) {
    // 021: a removed customer has no number, so nothing can be sent to them
    if (!a.phone_e164 || !provider || !senderAllowed(a.phone_e164)) { if (strict) throw fail("CHAT_NOT_ALLOWED"); return false; }
    if (!chat?.open) { if (strict) throw fail("CHAT_WINDOW_CLOSED"); return false; }
    try { await sendText(pnid, a.phone_e164, text, provider, opts); }
    catch (e) { console.error(`[payments] WhatsApp send failed: ${String(e.message).slice(0, 40)}`); if (strict) throw fail("CHAT_SEND_FAILED"); return false; }
  }
  if (chat) await noteOutbound(orgId, chat.id, { kind, customerId: a.customer_id, body: text, sentBy });
  return true;
}

/**
 * An open link must go before the desk makes another one or marks money taken. Ask Razorpay to cancel it; if it
 * can't (already paid, or expired), ask what happened. Returns { paidLink } when the customer had paid meanwhile.
 */
async function closeOpen(c, open) {
  if (open.method !== "online" || !open.provider_link_id) {
    await c.query("UPDATE payments SET status='cancelled', ended_at=$2 WHERE id=$1", [open.id, now()]);
    return {};
  }
  try {
    await rzp.cancelLink(open.provider_link_id);
    await c.query("UPDATE payments SET status='cancelled', ended_at=$2 WHERE id=$1", [open.id, now()]);
    return {};
  } catch (e) {
    let link = null;
    try { link = await rzp.getLink(open.provider_link_id); } catch { /* Razorpay down */ }
    if (link?.status === "paid") return { paidLink: link, paymentId: open.id };
    if (link && ["expired", "cancelled"].includes(link.status)) {
      await c.query("UPDATE payments SET status=$2, ended_at=$3 WHERE id=$1", [open.id, link.status, now()]);
      return {};
    }
    console.error(`[payments] could not cancel a link: razorpay ${e.status ?? "network"}`);
    throw fail("PAYMENT_PROVIDER_FAILED");      // never mark cash while the old link may still be paid
  }
}

/** Ask Razorpay about an open link (the laptop gets no webhooks): paid → recorded; expired / cancelled → closed. */
async function refresh(open) {
  let link;
  try { link = await rzp.getLink(open.provider_link_id); }
  catch (e) { console.warn(`[payments] status check failed: razorpay ${e.status ?? "network"}`); return; }
  if (link.status === "paid") await settlePaid(open.id, link);
  else if (["expired", "cancelled"].includes(link.status))
    await pool.query("UPDATE payments SET status=$2, ended_at=$3 WHERE id=$1 AND status='pending'", [open.id, link.status, now()]);
}

// ---------- the desk's actions ----------

/** GET /api/appointments/:id/payment — the payment state; an open link is checked with Razorpay first. */
export async function getPayment(ctx, req, id) {
  await deskOnly(ctx, req);
  const a = await load(pool, ctx, req, id);
  const open = (await pool.query("SELECT * FROM payments WHERE org_id=$1 AND appointment_id=$2 AND status='pending' AND provider_link_id IS NOT NULL",
    [ctx.orgId, a.id])).rows[0];
  if (open && rzp.onlineState() === "ready") await refresh(open);
  return summary(ctx, a);
}

/** POST …/payment/link {amount?} — a Razorpay link for the amount (default: the booked price). An open link for the
 *  same amount is reused (Razorpay test mode allows only 30 links in all). */
export async function createPaymentLink(ctx, req, id, body) {
  await deskOnly(ctx, req);
  const input = parse(linkSchema, body);
  const state = rzp.onlineState();
  if (state === "off") throw fail("PAYMENTS_NOT_SET_UP");
  if (state === "live_locked") throw fail("PAYMENTS_LIVE_LOCKED");
  const out = await tx(async (c) => {
    const a = await load(c, ctx, req, id, true);
    if (!isDue(a)) throw fail("PAYMENT_NOT_DUE");
    const rows = (await c.query("SELECT * FROM payments WHERE org_id=$1 AND appointment_id=$2 AND status IN ('paid','pending') FOR UPDATE",
      [ctx.orgId, a.id])).rows;
    if (rows.some((r) => r.status === "paid")) throw fail("ALREADY_PAID");
    const want = toPaise(input.amount ?? a.price_at_booking);
    if (want < 1) throw fail("VALIDATION_FAILED", { fields: ["amount"] });
    const open = rows.find((r) => r.status === "pending");
    if (open && open.method === "online" && open.link_url && Number(open.amount) === want) return { a };   // reuse it
    if (open) { const r = await closeOpen(c, open); if (r.paidLink) return { a, ...r }; }
    const p = (await c.query(
      `INSERT INTO payments (org_id, appointment_id, branch_id, amount, method, status, created_by, created_at)
       VALUES ($1,$2,$3,$4,'online','pending',$5,$6) RETURNING id`, [ctx.orgId, a.id, a.branch_id, want, ctx.membershipId, now()])).rows[0];
    let link;
    try {
      link = await rzp.createLink({
        amount: want, description: `${a.service} at ${a.branch}`,            // never the customer's name or phone
        referenceId: `sd_${p.id}_${randomUUID().slice(0, 8)}`,               // unique across the laptop and the live demo
        expireBy: Math.floor(Date.now() / 1000) + LINK_DAYS * 86400,         // Razorpay checks against the REAL clock
      });
    } catch (e) {
      console.error(`[payments] link not created: razorpay ${e.status ?? "network"}`);
      throw fail("PAYMENT_PROVIDER_FAILED");
    }
    await c.query("UPDATE payments SET provider_link_id=$2, link_url=$3 WHERE id=$1", [p.id, link.id, link.short_url]);
    return { a };
  });
  if (out.paidLink) { await settlePaid(out.paymentId, out.paidLink); throw fail("ALREADY_PAID"); }
  return summary(ctx, out.a);
}

/** POST …/payment/send — the open link to the customer on WhatsApp (allow-list, 24-hour window; demo: demo phone). */
export async function sendPaymentLink(ctx, req, id) {
  await deskOnly(ctx, req);
  const a = await load(pool, ctx, req, id);
  const open = (await pool.query("SELECT * FROM payments WHERE org_id=$1 AND appointment_id=$2 AND status='pending' AND link_url IS NOT NULL",
    [ctx.orgId, a.id])).rows[0];
  if (!open) throw fail("NO_OPEN_LINK");
  // WhatsApp shows the last two lines as one "Pay ₹400" button that opens Razorpay's page (toLinkButton). The chat log
  // keeps this same text; if WhatsApp refuses the button, the customer gets it as plain text with the link.
  const text = `Hi ${a.customer}, thank you for visiting ${a.branch}! Your bill for ${a.service} is ${rupees(open.amount)}.\n` +
    `Tap the button below to pay securely by UPI, card or netbanking on Razorpay's page.\n` +
    `Pay ${rupees(open.amount)}\n${open.link_url}`;
  await sendToCustomer(ctx.orgId, a, text, ctx.membershipId, "payment_link", true, { linkButton: true });
  await pool.query("UPDATE payments SET sent_on_whatsapp_at=now() WHERE id=$1", [open.id]);
  return summary(ctx, a);
}

/** POST …/payment/mark {method: cash|card|upi, amount?} — money taken outside the app. Closes an open link first. */
export async function markPaid(ctx, req, id, body) {
  await deskOnly(ctx, req);
  const input = parse(markSchema, body);
  const out = await tx(async (c) => {
    const a = await load(c, ctx, req, id, true);
    if (!isDue(a)) throw fail("PAYMENT_NOT_DUE");
    const rows = (await c.query("SELECT * FROM payments WHERE org_id=$1 AND appointment_id=$2 AND status IN ('paid','pending') FOR UPDATE",
      [ctx.orgId, a.id])).rows;
    if (rows.some((r) => r.status === "paid")) throw fail("ALREADY_PAID");
    const open = rows.find((r) => r.status === "pending");
    if (open) { const r = await closeOpen(c, open); if (r.paidLink) return { a, ...r }; }
    const t = now();
    await c.query(
      `INSERT INTO payments (org_id, appointment_id, branch_id, amount, method, status, created_by, created_at, paid_at)
       VALUES ($1,$2,$3,$4,$5,'paid',$6,$7,$7)`,
      [ctx.orgId, a.id, a.branch_id, toPaise(input.amount ?? a.price_at_booking), input.method, ctx.membershipId, t]);
    return { a };
  });
  if (out.paidLink) { await settlePaid(out.paymentId, out.paidLink); throw fail("ALREADY_PAID"); }
  return summary(ctx, out.a);
}

/** POST …/payment/undo {reason} — owner or a manager takes back a desk mark made by mistake. */
export async function undoPayment(ctx, req, id, body) {
  await deskOnly(ctx, req);
  if (!OWNER_OR_MANAGER.includes(ctx.role)) { await logDenied(ctx, req, 403); throw forbidden(); }
  const { reason } = parse(undoSchema, body);
  const a = await tx(async (c) => {
    const appt = await load(c, ctx, req, id, true);
    const paid = (await c.query("SELECT * FROM payments WHERE org_id=$1 AND appointment_id=$2 AND status='paid' FOR UPDATE", [ctx.orgId, appt.id])).rows[0];
    if (!paid) throw fail("NOT_PAID");
    if (paid.method === "online") throw fail("CANNOT_UNDO_ONLINE");
    await c.query("UPDATE payments SET status='undone', ended_at=$2, undone_by=$3, undo_reason=$4 WHERE id=$1",
      [paid.id, now(), ctx.membershipId, reason]);
    return appt;
  });
  return summary(ctx, a);
}

// ---------- Razorpay's webhook ----------

/** POST /api/payments/razorpay-webhook (raw body). Trusted only with a valid signature; each event once. */
export async function razorpayWebhook(req, res) {
  if (!config.payments.webhookSecret) return res.sendStatus(503);
  if (!rzp.verifyWebhook(req.body, req.get("X-Razorpay-Signature"))) { console.warn("[payments] webhook with a bad signature"); return res.sendStatus(400); }
  let ev;
  try { ev = JSON.parse(req.body.toString("utf8")); } catch { return res.sendStatus(400); }
  const eventId = String(req.get("x-razorpay-event-id") ?? "").slice(0, 100);
  if (eventId && (await pool.query("SELECT 1 FROM payment_webhook_events WHERE event_id=$1", [eventId])).rows.length) return res.sendStatus(200);
  const link = ev?.payload?.payment_link?.entity;
  const row = link?.id ? (await pool.query("SELECT id FROM payments WHERE provider_link_id=$1", [String(link.id)])).rows[0] : null;
  // a link we don't know (for example one made on the laptop, which shares the Razorpay test account): ignore it
  if (row && ev.event === "payment_link.paid") {
    const pay = ev?.payload?.payment?.entity;
    await settlePaid(row.id, { status: "paid", payments: pay ? [{ payment_id: pay.id, method: pay.method, status: pay.status }] : [] });
  } else if (row && ["payment_link.cancelled", "payment_link.expired"].includes(ev.event)) {
    await pool.query("UPDATE payments SET status=$2, ended_at=$3 WHERE id=$1 AND status='pending'",
      [row.id, ev.event === "payment_link.expired" ? "expired" : "cancelled", now()]);
  }
  if (eventId) await pool.query("INSERT INTO payment_webhook_events (event_id) VALUES ($1) ON CONFLICT DO NOTHING", [eventId]);
  res.sendStatus(200);
}

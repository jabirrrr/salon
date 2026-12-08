// WhatsApp demo (developer decision 2026-12-02): a pretend phone on the site, answered by the REAL bot engine
// (same steps, branch finder and booking rules as WhatsApp). Nothing is ever sent to WhatsApp or any phone.
// Demo customers are three reserved fake numbers; their customers, bookings and chats are tagged "Demo" by that number
// (no database change) and "Clear demo data" deletes only them. Owner and branch managers only.
// Never logged: phone numbers, names, message text.
import { randomUUID } from "node:crypto";
import { pool, tx } from "../db/pool.js";
import { config } from "../config.js";
import { forbidden, fail } from "../lib/errors.js";
import { toLocal } from "../lib/time.js";
import { logDenied } from "./context.js";
import { handleMessage } from "./whatsapp-chat.js";
import { makeDeps } from "./whatsapp-db.js";
import { noteInbound, noteOutbound, afterBot, needPersonFor, displayText, PERSON_REPLY } from "./whatsapp-chats.js";
import { toInteractive, toLinkButton } from "./whatsapp-sender.js";
import { remove as removePhoto } from "./photo-storage.js";
import { requestFeedback } from "./whatsapp-feedback.js";

import { DEMO_CUSTOMERS, DEMO_PHONES } from "./whatsapp-demo-numbers.js";
export { DEMO_CUSTOMERS, DEMO_PHONES };

const DEMO_ROLES = ["owner", "general_manager", "branch_manager"];
async function demoOnly(ctx, req) { if (!DEMO_ROLES.includes(ctx.role)) { await logDenied(ctx, req, 403); throw forbidden(); } }

function pick(n) {
  const c = DEMO_CUSTOMERS.find((x) => String(x.n) === String(n));
  if (!c) throw fail("VALIDATION_FAILED", { customer: "Choose demo customer 1, 2 or 3." });
  return c;
}

/** A payment link sent by the desk: WhatsApp shows it as one "Pay ₹400" button that opens the link (toLinkButton). */
function linkOf(text) {
  const i = toLinkButton(text);
  return i ? { kind: "link", body: i.body.text, label: i.action.parameters.display_text, url: i.action.parameters.url } : null;
}

/** Buttons / list rows the customer could tap, from the bot's reply text (same rule as real WhatsApp). */
function choicesOf(text) {
  const i = toInteractive(text);
  if (!i) return null;
  if (i.type === "button") return { kind: "buttons", body: i.body.text, options: i.action.buttons.map((b) => ({ id: b.reply.id, label: b.reply.title })) };
  return { kind: "list", body: i.body.text, options: i.action.sections[0].rows.map((r) => ({ id: r.id, label: r.title, detail: r.description ?? null })) };
}

/** What the demo phone and the "What happened in the salon" panel show. */
export async function demoState(ctx, req, n) {
  await demoOnly(ctx, req);
  const c = pick(n);
  const orgId = ctx.orgId;
  const chat = (await pool.query(
    `SELECT c.id, c.branch_id, b.name AS branch, c.handled_by, mu.display_name AS handled_by_name, c.needs_person_at, c.customer_id, cu.display_name AS customer
       FROM whatsapp_chats c LEFT JOIN branches b ON b.org_id = c.org_id AND b.id = c.branch_id
       LEFT JOIN customers cu ON cu.org_id = c.org_id AND cu.id = c.customer_id
       LEFT JOIN memberships m ON m.org_id = c.org_id AND m.id = c.handled_by LEFT JOIN users mu ON mu.id = m.user_id
      WHERE c.org_id=$1 AND c.sender_e164=$2`, [orgId, c.phone])).rows[0] ?? null;
  const messages = chat ? (await pool.query(
    `SELECT x.id, x.direction, x.kind, x.body, x.created_at, mu.display_name AS sent_by
       FROM whatsapp_messages x LEFT JOIN memberships m ON m.org_id = x.org_id AND m.id = x.sent_by LEFT JOIN users mu ON mu.id = m.user_id
      WHERE x.org_id=$1 AND x.chat_id=$2 ORDER BY x.created_at, x.id LIMIT 300`, [orgId, chat.id])).rows : [];
  const customer = (await pool.query("SELECT id, display_name FROM customers WHERE org_id=$1 AND phone_e164=$2", [orgId, c.phone])).rows[0] ?? null;
  const bookings = customer ? (await pool.query(
    `SELECT a.id, a.start_at, a.status, b.id AS branch_id, b.name AS branch, s.name AS service, st.display_name AS stylist
       FROM appointments a JOIN branches b ON b.org_id = a.org_id AND b.id = a.branch_id
       JOIN services s ON s.org_id = a.org_id AND s.id = a.service_id JOIN staff st ON st.org_id = a.org_id AND st.id = a.staff_id
      WHERE a.org_id=$1 AND a.customer_id=$2 ORDER BY a.created_at DESC LIMIT 20`, [orgId, customer.id])).rows : [];
  const last = messages[messages.length - 1];
  return {
    customer: { n: c.n, label: c.label, phone: c.phone, name: customer?.display_name ?? null },
    chat: chat ? {
      id: String(chat.id), branch: chat.branch ?? null,
      status: chat.handled_by ? "person" : chat.needs_person_at ? "waiting" : "bot",
      handledBy: chat.handled_by_name ?? null,
    } : null,
    messages: messages.map((x) => ({
      id: String(x.id), from: x.direction === "in" ? "customer" : x.sent_by ? "staff" : "bot", by: x.sent_by ?? null,
      text: x.body ?? "(message erased after 30 days)", at: x.created_at,
      // buttons on every bot message, as on a phone; only the latest can still be tapped
      choices: x.direction !== "out" || !x.body ? null : x.kind === "payment_link" ? linkOf(x.body) : !x.sent_by ? choicesOf(x.body) : null,
      active: x === last,
    })),
    bookings: bookings.map((a) => { const s = toLocal(a.start_at); return {
      id: a.id, date: s.date, start: s.time, branchId: a.branch_id, branch: a.branch, service: a.service, stylist: a.stylist, state: a.status }; }),
  };
}

/**
 * The pretend customer sends something: typed text, a tapped button / list row ({id, label}), or a location pin.
 * Runs exactly what the real webhook runs (routes/whatsapp.js processMessage), minus the sending.
 */
export async function demoSend(ctx, req, n, { text, tap, location }) {
  await demoOnly(ctx, req);
  const c = pick(n);
  const orgId = ctx.orgId;
  const org = (await pool.query("SELECT id, name, booking_horizon_days, min_notice_minutes FROM orgs WHERE id=$1", [orgId])).rows[0];
  const m = location ? { type: "location" }
    : tap ? { type: "interactive", interactive: { list_reply: { id: tap.id, title: tap.label } } }
    : { type: "text", text: { body: text } };
  const raw = location ? "" : tap ? tap.id : text;

  const row = (await pool.query(
    "INSERT INTO whatsapp_messages (org_id, direction, wamid, kind) VALUES ($1,'in',$2,$3) RETURNING id", [orgId, `demo-${randomUUID()}`, m.type])).rows[0];
  const { chat, bot, askedForPerson } = await noteInbound(orgId, c.phone, row.id, displayText(m), raw);
  if (askedForPerson) await noteOutbound(orgId, chat.id, { kind: "person", customerId: chat.customer_id, body: PERSON_REPLY });
  else if (bot) {
    const deps = { ...makeDeps(org), privacyNotice: config.whatsapp.openToAll };
    const { replies, customerId, needsPerson } = await handleMessage(deps, c.phone, raw, { location });
    for (const r of replies) await noteOutbound(orgId, chat.id, { kind: r.kind, customerId, body: r.text });
    await afterBot(orgId, chat.id, c.phone, customerId);
    if (needsPerson) await needPersonFor(orgId, chat.id, needsPerson.branchId);
  }
  return demoState(ctx, req, n);
}

/**
 * Demo only (audit 2026-12-04): "Finish the visit" — the demo customer's next booking at the caller's branches is
 * marked completed straight away (no waiting for its end time), then the after-visit message asks for the stylist
 * rating on the demo phone, exactly as after a real visit. Only demo customers; recorded in the booking's history.
 */
export async function demoFinishVisit(ctx, req, n) {
  await demoOnly(ctx, req);
  const c = pick(n);
  const id = await tx(async (q) => {
    const a = (await q.query(
      `SELECT a.id FROM appointments a JOIN customers cu ON cu.id = a.customer_id AND cu.org_id = a.org_id
        WHERE a.org_id=$1 AND cu.phone_e164=$2 AND a.status='booked' AND a.branch_id = ANY($3)
        ORDER BY a.start_at LIMIT 1 FOR UPDATE OF a`, [ctx.orgId, c.phone, [...ctx.branchIds]])).rows[0];
    if (!a) throw fail("VALIDATION_FAILED", { visit: "Book something in the demo chat first." });
    await q.query("UPDATE appointments SET status='completed', marked_at=now() WHERE id=$1 AND org_id=$2", [a.id, ctx.orgId]);
    await q.query(
      `INSERT INTO appointment_events (org_id, appointment_id, seq, from_status, to_status, actor_membership_id, note, at)
       VALUES ($1, $2, (SELECT coalesce(max(seq), 0) + 1 FROM appointment_events WHERE appointment_id = $2), 'booked', 'completed', $3,
               'WhatsApp demo: visit finished', now())`, [ctx.orgId, a.id, ctx.membershipId]);
    // the demo phone should see the rating question, so the bot (not a person) has this chat again
    await q.query("UPDATE whatsapp_chats SET handled_by=NULL, handled_at=NULL, needs_person_at=NULL, last_message_at=now() WHERE org_id=$1 AND sender_e164=$2",
      [ctx.orgId, c.phone]);
    return a.id;
  });
  await requestFeedback(ctx.orgId, id);
  return demoState(ctx, req, n);
}

/** Start this demo customer's chat again (bookings stay until "Clear demo data"). */
export async function demoRestart(ctx, req, n) {
  await demoOnly(ctx, req);
  const c = pick(n);
  await tx(async (q) => {
    const chats = (await q.query("SELECT id FROM whatsapp_chats WHERE org_id=$1 AND sender_e164=$2", [ctx.orgId, c.phone])).rows.map((r) => r.id);
    await q.query("DELETE FROM whatsapp_messages WHERE org_id=$1 AND chat_id = ANY($2::bigint[])", [ctx.orgId, chats]);
    await q.query("DELETE FROM whatsapp_chats WHERE org_id=$1 AND sender_e164=$2", [ctx.orgId, c.phone]);
    await q.query("DELETE FROM whatsapp_sessions WHERE org_id=$1 AND sender_e164=$2", [ctx.orgId, c.phone]);
  });
  return demoState(ctx, req, n);
}

/** Deletes every demo customer of this salon with their bookings, photos and chats. Real records are never touched. */
export async function demoClear(ctx, req) {
  await demoOnly(ctx, req);
  const orgId = ctx.orgId;
  const files = [];
  const counts = await tx(async (q) => {
    const customers = (await q.query("SELECT id FROM customers WHERE org_id=$1 AND phone_e164 = ANY($2)", [orgId, DEMO_PHONES])).rows.map((r) => r.id);
    const appts = (await q.query("SELECT id FROM appointments WHERE org_id=$1 AND customer_id = ANY($2)", [orgId, customers])).rows.map((r) => r.id);
    const chats = (await q.query("SELECT id FROM whatsapp_chats WHERE org_id=$1 AND sender_e164 = ANY($2)", [orgId, DEMO_PHONES])).rows.map((r) => r.id);
    files.push(...(await q.query("DELETE FROM style_photos WHERE org_id=$1 AND (customer_id = ANY($2) OR appointment_id = ANY($3)) RETURNING file_key",
      [orgId, customers, appts])).rows.map((r) => r.file_key));
    await q.query("DELETE FROM appointment_events WHERE org_id=$1 AND appointment_id = ANY($2)", [orgId, appts]);
    await q.query("UPDATE appointments SET rescheduled_from_id = NULL WHERE org_id=$1 AND id = ANY($2)", [orgId, appts]);
    await q.query("DELETE FROM appointments WHERE org_id=$1 AND id = ANY($2)", [orgId, appts]);
    await q.query("DELETE FROM whatsapp_messages WHERE org_id=$1 AND (chat_id = ANY($2::bigint[]) OR customer_id = ANY($3))", [orgId, chats, customers]);
    await q.query("DELETE FROM whatsapp_chats WHERE org_id=$1 AND id = ANY($2::bigint[])", [orgId, chats]);
    await q.query("DELETE FROM whatsapp_sessions WHERE org_id=$1 AND sender_e164 = ANY($2)", [orgId, DEMO_PHONES]);
    await q.query("DELETE FROM customers WHERE org_id=$1 AND id = ANY($2)", [orgId, customers]);
    return { customers: customers.length, bookings: appts.length, chats: chats.length };
  });
  for (const f of files) await removePhoto(orgId, f).catch(() => {});
  return { ok: true, removed: counts };
}

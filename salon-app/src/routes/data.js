// Everything the screens need, read from the database and limited to what the signed-in user may see.
// `GET /api/bootstrap` returns the data in the shape the M1 screens already use, so they could switch
// from fake data to the database in one evening (change entry CH-010: not in the Day 4 API contracts).
import express, { Router } from "express";
import { z } from "zod";
import { pool, tx } from "../db/pool.js";
import { config } from "../config.js";
import { ApiError, fail, forbidden, notFound, fromDb, unauthenticated } from "../lib/errors.js";
import { toLocal, hhmm, addDays } from "../lib/time.js";
import { now, realNow } from "../services/clock.js";
import { requireBranch, logDenied, isGM, isManagerRole, OWNER_OR_MANAGER } from "../services/context.js";
import { createBooking, changeState, reschedule, parse, bookingSchema } from "../services/booking.js";
import { searchSlots } from "../services/slots.js";
import { requestFeedback } from "../services/whatsapp-feedback.js";
import { getPayment, createPaymentLink, sendPaymentLink, markPaid, undoPayment } from "../services/payments.js";
import { createBreak, withdrawBreak, breaksFor } from "../services/breaks.js";
import { listNotifications, markNotificationsSeen } from "../services/notifications.js";
import { listChats, openChat, takeOver, handBack, staffReply } from "../services/whatsapp-chats.js";
import { staffPerformance } from "../services/performance.js";
import { demoState, demoSend, demoRestart, demoClear, demoFinishVisit } from "../services/whatsapp-demo.js";
import { isDemoNumber } from "../services/whatsapp-demo-numbers.js";
import { removeCustomer } from "../services/customers.js";
import { checkUpload, savePhoto, loadViewable, photoStream, withdrawPhoto, photosFor, PHOTO_MAX_BYTES } from "../services/photos.js";
import { createService, editService, setServiceOffered, editStaff, addStaff, setReviewLink, setBranchMap, setChatAccess, changesFor } from "../services/admin.js";

const r = Router();
const ROLE_UI = { owner: "owner", general_manager: "gm", branch_manager: "manager", receptionist: "receptionist", stylist: "stylist" };
const LABEL = { owner: "Owner", general_manager: "General manager", branch_manager: "Branch manager", receptionist: "Receptionist", stylist: "Stylist" };
const wrap = (fn) => async (req, res, next) => { try { if (!req.ctx) throw unauthenticated(); await fn(req, res); } catch (e) { next(fromDb(e) ?? e); } };

r.get("/bootstrap", wrap(async (req, res) => {
  const ctx = req.ctx;
  const branchIds = [...ctx.branchIds];
  const isStylist = ctx.role === "stylist";
  const q = (sql, p) => pool.query(sql, p).then((x) => x.rows);

  const org = (await q("SELECT * FROM orgs WHERE id=$1", [ctx.orgId]))[0];
  const branches = await q("SELECT * FROM branches WHERE org_id=$1 AND archived_at IS NULL AND id = ANY($2) ORDER BY name", [ctx.orgId, branchIds]);
  const hours = await q("SELECT * FROM branch_hours WHERE org_id=$1", [ctx.orgId]);
  const people = await q(
    `SELECT u.id AS user_id, u.display_name, u.email, m.id AS membership_id, m.role, m.active, m.chat_access, s.id AS staff_id,
            coalesce(array_agg(a.branch_id) FILTER (WHERE a.branch_id IS NOT NULL), '{}') AS branch_ids
       FROM memberships m JOIN users u ON u.id = m.user_id LEFT JOIN staff s ON s.membership_id = m.id
       LEFT JOIN branch_access a ON a.membership_id = m.id
      WHERE m.org_id = $1 GROUP BY u.id, m.id, s.id ORDER BY u.display_name`, [ctx.orgId]);
  const shifts = await q("SELECT * FROM shifts WHERE org_id=$1", [ctx.orgId]);
  const staffServices = await q("SELECT staff_id, service_id FROM staff_services WHERE org_id=$1", [ctx.orgId]);   // SWAP-1
  const services = await q("SELECT * FROM services WHERE org_id=$1 ORDER BY duration_minutes", [ctx.orgId]);
  const servicesOff = await q("SELECT branch_id, service_id FROM branch_services_off WHERE org_id=$1", [ctx.orgId]);   // BM-2
  // 020: what each combo includes, in order; items sharing a group are "one of these"
  const comboItems = await q("SELECT combo_id, item_id, choice_group FROM service_combo_items WHERE org_id=$1 ORDER BY combo_id, position", [ctx.orgId]);
  const closures = await q("SELECT * FROM branch_closures WHERE org_id=$1 AND withdrawn_at IS NULL", [ctx.orgId]);
  // F3: stylists see only their own absences
  const absences = isStylist
    ? await q("SELECT * FROM staff_absences WHERE org_id=$1 AND staff_id=$2 AND withdrawn_at IS NULL", [ctx.orgId, ctx.staffId])
    : await q("SELECT * FROM staff_absences WHERE org_id=$1 AND withdrawn_at IS NULL", [ctx.orgId]);
  const appts = isStylist
    ? await q("SELECT * FROM appointments WHERE org_id=$1 AND staff_id=$2", [ctx.orgId, ctx.staffId])
    : await q("SELECT * FROM appointments WHERE org_id=$1 AND branch_id = ANY($2)", [ctx.orgId, branchIds]);
  // 019 (PAY-1): which bookings are paid, how and when (never for stylists: they don't see money)
  const paidRows = isStylist ? [] : await q("SELECT appointment_id, amount, method, paid_at FROM payments WHERE org_id=$1 AND status='paid' AND branch_id = ANY($2)", [ctx.orgId, branchIds]);
  const paidOf = Object.fromEntries(paidRows.map((p) => [p.appointment_id, { amount: Number(p.amount), method: p.method, at: `${toLocal(p.paid_at).date}T${toLocal(p.paid_at).time}` }]));
  const customerIds = [...new Set(appts.map((a) => a.customer_id))];
  // F1: owner sees every salon customer; BM / receptionist only customers with a booking at their branches or added
  // at their branches (others are found with POST /api/customers/lookup, rate-limited); a stylist only their own
  // customers, never phones (PRD §13)
  const customers = isStylist
    ? await q("SELECT id, org_id, display_name, created_via, gender, photo_consent, photo_consent_at, photo_consent_by, photo_consent_via, style_note, style_note_by FROM customers WHERE org_id=$1 AND id = ANY($2)", [ctx.orgId, customerIds])
    : ctx.role === "owner"
      ? await q("SELECT * FROM customers WHERE org_id=$1 ORDER BY display_name", [ctx.orgId])
      : await q(`SELECT * FROM customers WHERE org_id=$1 AND (id = ANY($2) OR created_branch_id = ANY($3)) ORDER BY display_name`,
          [ctx.orgId, customerIds, branchIds]);   // + customers added at my branches (migration 002), so a new one stays
  const movedTo = Object.fromEntries(appts.filter((a) => a.rescheduled_from_id).map((a) => [a.rescheduled_from_id, a.id]));
  const memberStaff = Object.fromEntries(people.map((p) => [p.membership_id, p.staff_id ?? p.display_name]));   // 006: "recorded by ST2"
  const memberUser = Object.fromEntries(people.map((p) => [p.membership_id, p.display_name]));
  const staffBranches = Object.fromEntries(people.filter((p) => p.staff_id).map((p) => [p.staff_id, p.branch_ids]));
  const canSeeReason = (staffId) => (isStylist ? staffId === ctx.staffId
    : ctx.role === "owner" || (isManagerRole(ctx) && (staffBranches[staffId] ?? []).some((b) => ctx.branchIds.has(b))));

  const photos = await photosFor(ctx);   // PHO-1: metadata only; owner all, stylist own; BM and receptionist [] (2026-11-25)
  const breaks = await breaksFor(ctx);   // BRK-1: active only; stylist own, owner all, BM / R their branches
  res.json({
    now: toLocal(now()),
    orgs: [{ id: org.id, name: org.name, whatsapp: org.whatsapp_number, lateWindowHours: org.late_cancel_window_hours,
      horizonDays: org.booking_horizon_days, minNoticeMinutes: org.min_notice_minutes }],
    branches: branches.map((b) => ({
      id: b.id, org: b.org_id, name: b.name, area: b.area, address: b.address, phone: b.phone,
      googleReviewUrl: isStylist ? undefined : b.google_review_url ?? null,   // D13-G
      lat: b.lat ?? null, lng: b.lng ?? null, rangeKm: Number(b.range_km ?? 5),   // 016: map point and range (nearest branch)
      hours: Object.fromEntries(hours.filter((h) => h.branch_id === b.id).map((h) => [h.weekday, { open: hhmm(h.open_time), close: hhmm(h.close_time) }])),
    })),
    users: people
      .filter((p) => !isStylist || p.membership_id === ctx.membershipId || p.role === "stylist")
      .map((p) => ({
        id: p.staff_id ?? p.display_name, org: ctx.orgId, role: ROLE_UI[p.role], label: LABEL[p.role],
        // STF-1: the id for PUT /api/staff/:id. BM-2: a manager also gets it for stylists/receptionists at their branches.
        // 018: a General manager also gets it for branch managers at their branches.
        editId: ctx.role === "owner" || (isManagerRole(ctx)
          && (isGM(ctx) ? ["stylist", "receptionist", "branch_manager"] : ["stylist", "receptionist"]).includes(p.role)
          && p.branch_ids.some((b) => ctx.branchIds.has(b))) ? p.staff_id ?? p.membership_id : undefined,
        branches: p.role === "owner" ? "all" : p.branch_ids, active: p.active, email: isStylist ? undefined : p.email,
        // 017: may use WhatsApp chats (owner always; managers and receptionists as the owner set; stylists never)
        chatAccess: isStylist ? undefined : ["owner", "general_manager"].includes(p.role) || (p.chat_access === true && ["branch_manager", "receptionist"].includes(p.role)),
      })),
    shifts: shifts.map((s) => ({ stylist: s.staff_id, branch: s.branch_id, day: s.weekday, start: hhmm(s.start_time), end: hhmm(s.end_time) })),
    staffServices: staffServices.map((r) => ({ stylist: r.staff_id, service: r.service_id })),   // SWAP-1: none for a stylist = every service
    services: services.map((s) => ({ id: s.id, org: s.org_id, name: s.name, minutes: s.duration_minutes, buffer: s.buffer_minutes,
      price: isStylist ? undefined : s.price, whatsapp: s.bookable_on_whatsapp, active: s.active, audience: s.audience,
      branch: s.branch_id ?? null,   // BM-2: null = every branch, else that branch only
      category: s.category ?? null, description: s.description ?? null,   // 020
      includes: (() => { const it = comboItems.filter((x) => x.combo_id === s.id); return it.length ? it.map((x) => ({ id: x.item_id, group: x.choice_group })) : undefined; })(),
    })),
    servicesOff: servicesOff.map((r) => ({ branch: r.branch_id, service: r.service_id })),   // BM-2: salon-wide service not offered there
    customers: customers.map((c) => ({ id: c.id, org: c.org_id, name: c.display_name, phone: c.phone_e164 ?? null, createdVia: c.created_via,
      gender: c.gender ?? null,   // 011: men | women | all, chosen once on WhatsApp
      demo: isDemoNumber(c.phone_e164) || undefined,   // made on the WhatsApp demo page
      photoConsent: c.photo_consent,
      photoConsentGranted: c.photo_consent_at ? { date: toLocal(c.photo_consent_at).date, by: memberStaff[c.photo_consent_by] ?? null, via: c.photo_consent_via } : null,
      note: c.style_note ? { text: c.style_note, by: c.style_note_by } : null,
      removed: c.removed_at ? true : undefined })),   // 021: details erased on request; past visits still listed
    closures: closures.map((c) => ({ id: c.id, branch: c.branch_id, label: c.name, from: c.start_date, to: c.end_date })),
    breaks,
    photos,
    absences: absences.flatMap((a) => {
      // F3: the reason (can be health-related) only for the stylist themself, the owner, or a BM of one of their branches
      const reason = canSeeReason(a.staff_id) ? a.reason : undefined;
      const out = []; for (let d = a.start_date; d <= a.end_date; d = addDays(d, 1)) out.push({ id: a.id, stylist: a.staff_id, date: d, reason });
      return out;
    }),
    appointments: appts.map((a) => {
      const s = toLocal(a.start_at);
      return {
        id: a.id, org: a.org_id, branch: a.branch_id, date: s.date, start: s.time, end: toLocal(a.end_at).time, stylist: a.staff_id, customer: a.customer_id,
        service: a.service_id, source: a.source === "whatsapp" ? "whatsapp" : "desk", state: a.status,
        createdBy: a.created_by ? memberUser[a.created_by] ?? a.created_by : null, price: isStylist ? undefined : a.price_at_booking,
        walkIn: a.walk_in, replaces: a.rescheduled_from_id ?? undefined, movedTo: movedTo[a.id], moveReason: a.reschedule_reason ?? undefined,
        cancel: a.cancel_reason ? { by: a.cancel_reason === "customer" ? "customer" : "salon", at: `${toLocal(a.cancelled_at).date}T${toLocal(a.cancelled_at).time}` } : undefined,
        isLate: a.is_late ?? undefined,
        rating: a.rating ? { stars: a.rating, comment: a.rating_comment ?? undefined } : undefined,
        paid: paidOf[a.id],
      };
    }),
  });
}));

r.get("/branches", wrap(async (req, res) => {
  const { rows } = await pool.query("SELECT id, name, area, timezone FROM branches WHERE org_id=$1 AND id = ANY($2) ORDER BY name",
    [req.ctx.orgId, [...req.ctx.branchIds]]);
  res.json(rows);
}));
r.get("/branches/:id", wrap(async (req, res) => {
  const b = await requireBranch(req.ctx, req, req.params.id);
  res.json({ id: b.id, name: b.name, area: b.area, address: b.address, phone: b.phone, timezone: b.timezone });
}));

// Appointments
r.post("/appointments", wrap(async (req, res) => res.status(201).json({ id: await createBooking(req.ctx, req, parse(bookingSchema, req.body)) })));
r.post("/appointments/:id/cancel", wrap(async (req, res) => res.json(await changeState(req.ctx, req, req.params.id, "cancel", req.body))));
r.post("/appointments/:id/no-show", wrap(async (req, res) => res.json(await changeState(req.ctx, req, req.params.id, "no_show"))));
r.post("/appointments/:id/complete", wrap(async (req, res) => {
  const out = await changeState(req.ctx, req, req.params.id, "complete");
  // D13: one WhatsApp feedback request, after the commit; awaited (serverless), never fails the completion
  if (out.status === "completed") await requestFeedback(req.ctx.orgId, req.params.id);
  res.json(out);
}));
// 019 (PAY-1): customers pay after the visit: Razorpay link, WhatsApp, or the desk marks cash / card / UPI
r.get("/appointments/:id/payment", wrap(async (req, res) => res.json(await getPayment(req.ctx, req, req.params.id))));
r.post("/appointments/:id/payment/link", wrap(async (req, res) => res.json(await createPaymentLink(req.ctx, req, req.params.id, req.body))));
r.post("/appointments/:id/payment/send", wrap(async (req, res) => res.json(await sendPaymentLink(req.ctx, req, req.params.id))));
r.post("/appointments/:id/payment/mark", wrap(async (req, res) => res.json(await markPaid(req.ctx, req, req.params.id, req.body))));
r.post("/appointments/:id/payment/undo", wrap(async (req, res) => res.json(await undoPayment(req.ctx, req, req.params.id, req.body))));
r.post("/appointments/:id/reschedule", wrap(async (req, res) => res.status(201).json(await reschedule(req.ctx, req, req.params.id, req.body))));
r.get("/appointments/:id/history", wrap(async (req, res) => {
  await deskOnly(req);   // F2: API contracts — O, BM, R only; stylists 403
  const a = (await pool.query("SELECT branch_id FROM appointments WHERE id=$1 AND org_id=$2", [req.params.id, req.ctx.orgId])).rows[0];
  if (!a) { await logDenied(req.ctx, req, 404); throw notFound(); }
  await requireBranch(req.ctx, req, a.branch_id);
  const { rows } = await pool.query("SELECT seq, from_status, to_status, note, at FROM appointment_events WHERE org_id=$2 AND appointment_id=$1 ORDER BY seq", [req.params.id, req.ctx.orgId]);
  res.json(rows);
}));

// Desk slot search (PRD §9.5): own branches only today; every slot passed checkBooking
r.get("/slots", wrap(async (req, res) => res.json(await searchSlots(req.ctx, req, req.query))));

// Stylist breaks (BRK-1): stylists only
r.post("/breaks", wrap(async (req, res) => res.status(201).json(await createBreak(req.ctx, req, req.body))));
r.post("/breaks/:id/withdraw", wrap(async (req, res) => res.json(await withdrawBreak(req.ctx, req, req.params.id))));

// Style photos (PHO-1: demo, sample images only). Upload body = the raw image bytes (JPEG / PNG / WebP, max 2 MB).
// Who may upload is checked BEFORE the body is read; the raw parser is mounted for this route only.
const photoAccess = async (req, res, next) => {
  try {
    if (!req.ctx) throw unauthenticated();
    const consent = req.query.consent;                                            // only "in_person" (or absent)
    if (consent !== undefined && consent !== "in_person") throw fail("VALIDATION_FAILED", { fields: ["consent"], rule: "only in_person" });
    req.photoAppt = await checkUpload(req.ctx, req, req.params.id, { inPerson: consent === "in_person" });
    next();
  }
  catch (e) { next(fromDb(e) ?? e); }
};
const rawImage = express.raw({ type: () => true, limit: PHOTO_MAX_BYTES });
const readImage = (req, res, next) => rawImage(req, res, (err) => {
  if (!err) return next();
  if (err.type === "entity.too.large") return next(new ApiError(413, "413", "The photo is larger than 2 MB."));
  return next(new ApiError(400, "VALIDATION_FAILED", "The photo could not be read."));
});
const photosOn = (req, res, next) => (config.photosEnabled ? next()
  : next(new ApiError(503, "PHOTOS_UNAVAILABLE", "Style photos aren't available in the online demo yet.")));
r.post("/appointments/:id/photos", photosOn, photoAccess, readImage,
  wrap(async (req, res) => res.status(201).json(await savePhoto(req.ctx, req.photoAppt, req.get("Content-Type"), req.body))));
const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
r.get("/photos/:id", wrap(async (req, res) => {
  const p = await loadViewable(req.ctx, req, req.params.id);
  const stream = photoStream(p);
  await new Promise((resolve, reject) => {
    stream.on("error", (e) => (e.code === "ENOENT" && !res.headersSent ? reject(notFound()) : reject(e)));
    stream.on("open", () => {
      res.set({
        "Content-Type": p.mime, "Content-Length": String(p.bytes), "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff", "Content-Disposition": `inline; filename="style-photo.${EXT[p.mime]}"`,
      });
      stream.pipe(res);
    });
    res.on("finish", resolve);
    res.on("close", resolve);
  });
}));
// Notification bell (NTF-1): recent booking changes in my scope that I did not make myself
r.get("/notifications", wrap(async (req, res) => res.json(await listNotifications(req.ctx))));
r.post("/notifications/seen", wrap(async (req, res) => res.json(await markNotificationsSeen(req.ctx))));
r.post("/photos/:id/withdraw", wrap(async (req, res) => res.json(await withdrawPhoto(req.ctx, req, req.params.id))));

// Customers (one per phone per salon, AC-09)
const DESK = ["owner", "general_manager", "branch_manager", "receptionist"];
const deskOnly = async (req) => { if (!DESK.includes(req.ctx.role)) { await logDenied(req.ctx, req, 403); throw forbidden(); } };
export function normalisePhone(raw) {
  const d = String(raw ?? "").replace(/\D/g, "");
  if (d.length === 10) return `+91${d}`;
  if (d.length === 12 && d.startsWith("91")) return `+${d}`;
  return null;
}
/** Any common format → +91…; 400 unless it is a valid number in the fake range (prototype rule). */
function fakePhone(raw) {
  const phone = normalisePhone(raw);
  if (!phone) throw fail("VALIDATION_FAILED", { fields: ["phone"] });
  if (!/^\+919000000\d{3}$/.test(phone)) throw fail("VALIDATION_FAILED", { fields: ["phone"], rule: "prototype: fake numbers only" });
  return phone;
}
// Find one customer by exact phone, salon-wide (API contracts §2.4). Rate limit: middleware/security.js.
r.post("/customers/lookup", wrap(async (req, res) => {
  await deskOnly(req);
  const phone = fakePhone(parse(z.object({ phone: z.string().max(30) }).strict(), req.body).phone);
  const c = (await pool.query("SELECT id, display_name, phone_e164 FROM customers WHERE org_id=$1 AND phone_e164=$2", [req.ctx.orgId, phone])).rows[0];
  res.json(c ? { found: true, customer: { id: c.id, display_name: c.display_name, phone: c.phone_e164 } } : { found: false });
}));
r.post("/customers", wrap(async (req, res) => {
  await deskOnly(req);
  const body = parse(z.object({
    display_name: z.string().trim().min(1).max(80), phone: z.string().max(30), created_via: z.string().max(60).optional(),
    branch_id: z.string().min(1).max(64).optional(),
    // developer 2026-12-09: Man / Woman / Other is required (stored as men / women / all; Other sees every service)
    gender: z.enum(["men", "women", "all"]),
  }).strict(), req.body);
  // The branch where the customer is added, so it stays on that branch's screens (migration 002).
  // Given: same access check as every branch route (other salon 404, not mine 403). Absent: my only branch, else NULL.
  const createdBranch = body.branch_id
    ? (await requireBranch(req.ctx, req, body.branch_id)).id
    : req.ctx.branchIds.size === 1 ? [...req.ctx.branchIds][0] : null;
  const phone = fakePhone(body.phone);
  const existing = (await pool.query("SELECT id, display_name FROM customers WHERE org_id=$1 AND phone_e164=$2", [req.ctx.orgId, phone])).rows[0];
  if (existing) throw fail("DUPLICATE_PHONE", { existing_customer_id: existing.id, existing_name: existing.display_name });
  const { rows } = await pool.query(
    "INSERT INTO customers (org_id, display_name, phone_e164, created_via, created_branch_id, gender) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id",
    [req.ctx.orgId, body.display_name, phone, body.created_via ?? "Front desk", createdBranch, body.gender ?? null]);
  res.status(201).json({ id: rows[0].id });
}));
// Men / Women / All for a customer (developer decision 2026-11-30): the same field WhatsApp saves (migration 011).
// Desk staff only (owner, branch manager, receptionist); only changes which services are listed first.
r.put("/customers/:id/gender", wrap(async (req, res) => {
  await deskOnly(req);
  const { gender } = parse(z.object({ gender: z.enum(["men", "women", "all"]) }).strict(), req.body);
  const c = (await pool.query("UPDATE customers SET gender=$3 WHERE id=$1 AND org_id=$2 RETURNING id", [req.params.id, req.ctx.orgId, gender])).rows[0];
  if (!c) { await logDenied(req.ctx, req, 404); throw notFound(); }
  res.json({ ok: true, gender });
}));
r.put("/customers/:id/note", wrap(async (req, res) => {
  const { text } = parse(z.object({ text: z.string().trim().min(1).max(500) }).strict(), req.body);
  const c = (await pool.query("SELECT id FROM customers WHERE id=$1 AND org_id=$2", [req.params.id, req.ctx.orgId])).rows[0];
  if (!c) { await logDenied(req.ctx, req, 404); throw notFound(); }
  if (req.ctx.role === "receptionist") { await logDenied(req.ctx, req, 403); throw forbidden(); }
  if (req.ctx.role === "stylist") {   // stylists: only customers on their own schedule (PRD §13)
    const own = (await pool.query("SELECT 1 FROM appointments WHERE org_id=$3 AND customer_id=$1 AND staff_id=$2 LIMIT 1", [c.id, req.ctx.staffId, req.ctx.orgId])).rows[0];
    if (!own) { await logDenied(req.ctx, req, 403); throw forbidden(); }
  }
  await pool.query("UPDATE customers SET style_note=$2, style_note_by=$3 WHERE id=$1 AND org_id=$4", [c.id, text, req.ctx.displayName, req.ctx.orgId]);
  res.json({ ok: true });
}));

// 021: remove a customer's personal details on request (owner; general / branch manager for their branches' customers)
r.post("/customers/:id/remove", wrap(async (req, res) => res.json(await removeCustomer(req.ctx, req, req.params.id, req.body))));

// Closures (owner; branch manager for own branch — R-1). Withdrawn, never deleted.
r.post("/branches/:id/closures", wrap(async (req, res) => {
  if (!OWNER_OR_MANAGER.includes(req.ctx.role)) { await logDenied(req.ctx, req, 403); throw forbidden(); }
  await requireBranch(req.ctx, req, req.params.id);
  const b = parse(z.object({ name: z.string().trim().min(1).max(60), start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).strict(), req.body);
  if (b.end_date < b.start_date) throw fail("VALIDATION_FAILED", { fields: ["end_date"] });
  const { rows } = await pool.query(
    "INSERT INTO branch_closures (org_id, branch_id, name, start_date, end_date, created_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id",
    [req.ctx.orgId, req.params.id, b.name, b.start_date, b.end_date, req.ctx.membershipId]);
  const affected = (await pool.query(
    `SELECT count(*)::int AS n FROM appointments a JOIN branches br ON br.id = a.branch_id AND br.org_id = a.org_id
      WHERE a.org_id=$5 AND a.branch_id=$1 AND a.status='booked' AND a.start_at >= $2
        AND (a.start_at AT TIME ZONE br.timezone)::date BETWEEN $3 AND $4`, [req.params.id, now(), b.start_date, b.end_date, req.ctx.orgId])).rows[0].n;
  res.status(201).json({ id: rows[0].id, affected_bookings: affected });
}));
r.post("/closures/:id/withdraw", wrap(async (req, res) => {
  if (!OWNER_OR_MANAGER.includes(req.ctx.role)) { await logDenied(req.ctx, req, 403); throw forbidden(); }
  const cl = (await pool.query("SELECT * FROM branch_closures WHERE id=$1 AND org_id=$2", [req.params.id, req.ctx.orgId])).rows[0];
  if (!cl) { await logDenied(req.ctx, req, 404); throw notFound(); }
  await requireBranch(req.ctx, req, cl.branch_id);
  await pool.query("UPDATE branch_closures SET withdrawn_at = $3 WHERE id=$1 AND org_id=$2", [cl.id, req.ctx.orgId, realNow()]);
  res.json({ ok: true });
}));

// Absences (owner; BM if the stylist works at one of their branches — R-1, R-1a). Withdrawn, never deleted.
r.post("/absences", wrap(async (req, res) => {
  if (!OWNER_OR_MANAGER.includes(req.ctx.role)) { await logDenied(req.ctx, req, 403); throw forbidden(); }
  const b = parse(z.object({ stylist_id: z.string(), start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), reason: z.string().trim().min(1).max(80) }).strict(), req.body);
  if (b.end_date < b.start_date) throw fail("VALIDATION_FAILED", { fields: ["end_date"] });
  const s = (await pool.query(
    `SELECT s.id, array_agg(a.branch_id) AS branches FROM staff s JOIN branch_access a ON a.membership_id = s.membership_id
      WHERE s.id=$1 AND s.org_id=$2 GROUP BY s.id`, [b.stylist_id, req.ctx.orgId])).rows[0];
  if (!s) { await logDenied(req.ctx, req, 404); throw notFound(); }
  if (isManagerRole(req.ctx) && !s.branches.some((x) => req.ctx.branchIds.has(x))) { await logDenied(req.ctx, req, 403); throw forbidden(); }
  const dup = (await pool.query(`SELECT 1 FROM staff_absences WHERE org_id=$4 AND staff_id=$1 AND withdrawn_at IS NULL AND daterange(start_date, end_date, '[]') && daterange($2::date, $3::date, '[]')`,
    [s.id, b.start_date, b.end_date, req.ctx.orgId])).rows[0];
  if (dup) throw fail("VALIDATION_FAILED", { fields: ["start_date"], rule: "already recorded" });
  const { rows } = await pool.query(
    "INSERT INTO staff_absences (org_id, staff_id, start_date, end_date, reason, created_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id",
    [req.ctx.orgId, s.id, b.start_date, b.end_date, b.reason, req.ctx.membershipId]);
  // R-1a: affected bookings at EVERY branch, grouped by branch
  const affected = (await pool.query(
    `SELECT a.branch_id, count(*)::int AS n FROM appointments a JOIN branches br ON br.id = a.branch_id AND br.org_id = a.org_id
      WHERE a.org_id=$5 AND a.staff_id=$1 AND a.status='booked' AND a.start_at >= $2
        AND (a.start_at AT TIME ZONE br.timezone)::date BETWEEN $3 AND $4 GROUP BY a.branch_id`, [s.id, now(), b.start_date, b.end_date, req.ctx.orgId])).rows;
  res.status(201).json({ id: rows[0].id, affected_bookings: affected });
}));
r.post("/absences/:id/withdraw", wrap(async (req, res) => {
  if (!OWNER_OR_MANAGER.includes(req.ctx.role)) { await logDenied(req.ctx, req, 403); throw forbidden(); }
  const a = (await pool.query(
    `SELECT ab.id, array_agg(ba.branch_id) AS branches FROM staff_absences ab JOIN staff s ON s.id = ab.staff_id
       JOIN branch_access ba ON ba.membership_id = s.membership_id WHERE ab.id=$1 AND ab.org_id=$2 GROUP BY ab.id`, [req.params.id, req.ctx.orgId])).rows[0];
  if (!a) { await logDenied(req.ctx, req, 404); throw notFound(); }
  if (isManagerRole(req.ctx) && !a.branches.some((x) => req.ctx.branchIds.has(x))) { await logDenied(req.ctx, req, 403); throw forbidden(); }
  await pool.query("UPDATE staff_absences SET withdrawn_at = $3 WHERE id=$1 AND org_id=$2", [a.id, req.ctx.orgId, realNow()]);
  res.json({ ok: true });
}));

// Services and staff: only the owner changes them (salon-wide; decisions SVC-1, STF-1). Nothing is deleted.
r.post("/services", wrap(async (req, res) => res.status(201).json(await createService(req.ctx, req, req.body))));
r.put("/services/:id", wrap(async (req, res) => res.json(await editService(req.ctx, req, req.params.id, req.body))));
r.put("/staff/:id", wrap(async (req, res) => res.json(await editStaff(req.ctx, req, req.params.id, req.body))));
r.put("/staff/:id/chat-access", wrap(async (req, res) => res.json(await setChatAccess(req.ctx, req, req.params.id, req.body))));
r.post("/staff", wrap(async (req, res) => res.status(201).json(await addStaff(req.ctx, req, req.body))));
r.put("/branches/:id/review-link", wrap(async (req, res) => res.json(await setReviewLink(req.ctx, req, req.params.id, req.body))));
// (2026-12-05) PUT /branches/:id/areas was removed: WhatsApp finds the branch by name, map point or Google geocoding.
r.put("/branches/:id/map", wrap(async (req, res) => res.json(await setBranchMap(req.ctx, req, req.params.id, req.body))));
r.put("/branches/:id/services/:serviceId", wrap(async (req, res) => res.json(await setServiceOffered(req.ctx, req, req.params.id, req.params.serviceId, req.body))));
r.get("/changes", wrap(async (req, res) => res.json(await changesFor(req.ctx, req, req.query))));
// Staff performance (2026-12-04): owner, General manager, branch manager; only bookings at the caller's branches.
r.get("/staff/performance", wrap(async (req, res) => res.json(await staffPerformance(req.ctx, req, req.query))));

// Weekly summary from the database (PRD §14, §30.8). Owner: all; BM: own branches; others 403.
r.get("/summary/weekly", wrap(async (req, res) => {
  if (!OWNER_OR_MANAGER.includes(req.ctx.role)) { await logDenied(req.ctx, req, 403); throw forbidden(); }
  const week = parse(z.object({ week_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).strict(), req.query).week_start;
  const { rows } = await pool.query(
    `SELECT b.id AS branch_id, b.name,
        count(a.*) FILTER (WHERE a.status='booked')::int AS still_booked,
        count(a.*) FILTER (WHERE a.status='completed')::int AS completed,
        count(a.*) FILTER (WHERE a.status='cancelled' AND a.is_late)::int AS cancelled_late,
        count(a.*) FILTER (WHERE a.status='cancelled' AND a.cancel_reason='customer' AND NOT a.is_late)::int AS cancelled_not_late,
        count(a.*) FILTER (WHERE a.status='cancelled' AND a.cancel_reason='salon_initiated')::int AS cancelled_salon,
        count(a.*) FILTER (WHERE a.status='no_show')::int AS no_show,
        count(a.*) FILTER (WHERE a.status='rescheduled')::int AS rescheduled,
        count(a.*)::int AS total,
        count(a.*) FILTER (WHERE a.source='front_desk')::int AS desk,
        count(a.*) FILTER (WHERE a.source='whatsapp')::int AS whatsapp,
        coalesce(sum(a.price_at_booking) FILTER (WHERE a.status IN ('booked','completed')), 0)::numeric AS booked_value_not_collected
       FROM branches b LEFT JOIN appointments a ON a.branch_id = b.id
            AND (a.start_at AT TIME ZONE b.timezone)::date BETWEEN $2::date AND $2::date + 6
      WHERE b.org_id = $1 AND b.id = ANY($3) GROUP BY b.id ORDER BY b.name`, [req.ctx.orgId, week, [...req.ctx.branchIds]]);
  res.json({ week_start: week, branches: rows, note: "Booked value is not money received." });
}));

// WhatsApp takeover (migration 015): desk staff read chats, take over from the bot, reply, hand back.
r.get("/chats", wrap(async (req, res) => { res.json(await listChats(req.ctx, req)); }));
r.get("/chats/:id", wrap(async (req, res) => { res.json(await openChat(req.ctx, req, req.params.id)); }));
r.post("/chats/:id/take", wrap(async (req, res) => { res.json(await takeOver(req.ctx, req, req.params.id)); }));
r.post("/chats/:id/release", wrap(async (req, res) => { res.json(await handBack(req.ctx, req, req.params.id)); }));
r.post("/chats/:id/reply", wrap(async (req, res) => {
  const { text } = parse(z.object({ text: z.string().trim().min(1).max(1000) }).strict(), req.body);
  res.json(await staffReply(req.ctx, req, req.params.id, text));
}));

// WhatsApp demo (2026-12-02): a pretend phone answered by the real bot; nothing is sent. Owner and branch managers.
const demoBody = z.object({
  text: z.string().trim().min(1).max(500).optional(),
  tap: z.object({ id: z.string().regex(/^\d{1,2}$/), label: z.string().max(100) }).strict().optional(),
  location: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).strict().optional(),
}).strict().refine((b) => [b.text, b.tap, b.location].filter((x) => x !== undefined).length === 1, { message: "Send one of text, tap or location." });
r.get("/whatsapp-demo/:n", wrap(async (req, res) => { res.json(await demoState(req.ctx, req, req.params.n)); }));
r.post("/whatsapp-demo/:n/send", wrap(async (req, res) => { res.json(await demoSend(req.ctx, req, req.params.n, parse(demoBody, req.body))); }));
r.post("/whatsapp-demo/:n/finish-visit", wrap(async (req, res) => { res.json(await demoFinishVisit(req.ctx, req, req.params.n)); }));
r.post("/whatsapp-demo/:n/restart", wrap(async (req, res) => { res.json(await demoRestart(req.ctx, req, req.params.n)); }));
r.post("/whatsapp-demo-clear", wrap(async (req, res) => { res.json(await demoClear(req.ctx, req)); }));

export default r;

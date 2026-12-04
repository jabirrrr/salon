// The booking rules (PRD §9.2) and the booking actions (architecture §6.3–§6.5).
// ONE implementation, used by every door. The database constraints remain the final guarantee.
import { z } from "zod";
import { pool, tx } from "../db/pool.js";
import { fail, forbidden, notFound, fromDb } from "../lib/errors.js";
import { localToDate, toLocal, addMinutes, minutesOf, hhmm, toHHMM } from "../lib/time.js";
import { now } from "./clock.js";
import { requireBranch, logDenied } from "./context.js";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const bookingSchema = z.object({
  branch_id: z.string().min(1), stylist_id: z.string().min(1), customer_id: z.string().min(1),
  service_id: z.string().min(1), local_date: date, local_time: time,
}).strict();
export const rescheduleSchema = z.object({
  stylist_id: z.string().min(1), local_date: date, local_time: time,
  reason: z.enum(["customer", "salon_initiated"]), note: z.string().max(200).optional(),
}).strict();
export const cancelSchema = z.object({ reason: z.enum(["customer", "salon_initiated"]), note: z.string().max(200).optional() }).strict();

export const parse = (schema, body) => {
  const r = schema.safeParse(body ?? {});
  if (!r.success) throw fail("VALIDATION_FAILED", { fields: r.error.issues.map((i) => i.path.join(".") || i.message) });
  return r.data;
};

/**
 * Checks 1–7 in PRD order (+ the 15-minute grid right after check 2, audit R8).
 * Throws the first failure; returns the times and rows needed to save.
 */
export async function checkBooking(c, ctx, req, input, { excludeId = null, withCustomer = true, loaded = {}, keepService = false } = {}) {
  // load everything scoped by salon; archived / inactive counts as missing (audit M6)
  // `loaded` lets the slot search pass rows it already loaded (same scoped queries, run once per search).
  // withCustomer=false: slot search (no customer yet) — every rule except the customer clash.
  const branch = loaded.branch ?? await requireBranch(ctx, req, input.branch_id, c);    // check 1 (403/404)
  // SVC-1: a switched-off service is refused for NEW bookings (SERVICE_INACTIVE, after the 404 check); keepService =
  // moving an existing booking, which keeps its service.
  const svc = loaded.svc ?? (await c.query("SELECT * FROM services WHERE id=$1 AND org_id=$2", [input.service_id, ctx.orgId])).rows[0];
  const stylist = loaded.stylist ?? (await c.query(
    `SELECT s.* FROM staff s JOIN memberships m ON m.id = s.membership_id AND m.org_id = s.org_id WHERE s.id=$1 AND s.org_id=$2 AND m.active`,
    [input.stylist_id, ctx.orgId])).rows[0];
  const customer = withCustomer
    ? (await c.query("SELECT * FROM customers WHERE id=$1 AND org_id=$2", [input.customer_id, ctx.orgId])).rows[0]
    : null;
  if (!svc || !stylist || (withCustomer && !customer)) { await logDenied(ctx, req, 404); throw notFound(); }
  if (!svc.active && !keepService) throw fail("SERVICE_INACTIVE");

  const start = localToDate(input.local_date, input.local_time, branch.timezone);
  if (!start) throw fail("VALIDATION_FAILED", { fields: ["local_time"] });
  const end = addMinutes(start, svc.duration_minutes);
  const block = addMinutes(end, svc.buffer_minutes);
  if (start < now()) throw fail("START_IN_PAST");                                            // check 2
  if (minutesOf(input.local_time) % 15 !== 0) throw fail("VALIDATION_FAILED", { fields: ["local_time"], rule: "15-minute grid" });

  // Checks 3–7 (+ break, BRK-1) read in ONE round trip (the database is on Neon: each query costs ~140 ms), then judged in PRD order below.
  const day = toLocal(start, branch.timezone);
  const s = minutesOf(input.local_time), e = s + svc.duration_minutes;
  const f = (await c.query(
    `SELECT
       (SELECT name FROM branch_closures WHERE org_id=$1 AND branch_id=$2 AND withdrawn_at IS NULL
           AND $3::date BETWEEN start_date AND end_date LIMIT 1) AS closure,
       (SELECT open_time FROM branch_hours WHERE org_id=$1 AND branch_id=$2 AND weekday=$4) AS open_time,
       (SELECT close_time FROM branch_hours WHERE org_id=$1 AND branch_id=$2 AND weekday=$4) AS close_time,
       EXISTS (SELECT 1 FROM staff_absences WHERE org_id=$1 AND staff_id=$5 AND withdrawn_at IS NULL
           AND $3::date BETWEEN start_date AND end_date) AS absent,
       EXISTS (SELECT 1 FROM shifts WHERE org_id=$1 AND staff_id=$5 AND branch_id=$2 AND weekday=$4
           AND start_time <= $6::time AND end_time >= $7::time) AS on_shift,
       EXISTS (SELECT 1 FROM staff_breaks WHERE org_id=$1 AND staff_id=$5 AND withdrawn_at IS NULL
           AND tstzrange(start_at, end_at, '[)') && tstzrange($8, $10, '[)')) AS on_break,
       clash.start_at AS clash_start, clash.end_at AS clash_end,
       ($12::text IS NOT NULL AND EXISTS (SELECT 1 FROM appointments WHERE org_id=$1 AND customer_id=$12
           AND status IN ('booked','completed') AND id IS DISTINCT FROM $11
           AND tstzrange(start_at, end_at, '[)') && tstzrange($8, $10, '[)'))) AS customer_clash,
       (NOT EXISTS (SELECT 1 FROM staff_services WHERE org_id=$1 AND staff_id=$5)
         OR EXISTS (SELECT 1 FROM staff_services WHERE org_id=$1 AND staff_id=$5 AND service_id=$13)) AS can_do,
       (($14::text IS NULL OR $14::text = $2)
         AND NOT EXISTS (SELECT 1 FROM branch_services_off WHERE org_id=$1 AND branch_id=$2 AND service_id=$13)) AS svc_here
     FROM (SELECT 1) AS one
     LEFT JOIN LATERAL (SELECT start_at, end_at FROM appointments WHERE org_id=$1 AND staff_id=$5
           AND status IN ('booked','completed') AND id IS DISTINCT FROM $11
           AND tstzrange(start_at, block_end_at, '[)') && tstzrange($8, $9, '[)') LIMIT 1) AS clash ON true`,
    [ctx.orgId, branch.id, day.date, day.weekday, stylist.id, input.local_time, toHHMM(Math.min(e, 24 * 60)),
     start, block, end, excludeId, withCustomer ? customer.id : null, svc.id, svc.branch_id ?? null])).rows[0];

  if (!f.svc_here && !keepService) throw fail("SERVICE_NOT_AT_BRANCH");                    // BM-2: not offered at this branch
  if (f.closure) throw fail("BRANCH_CLOSED", { closure: f.closure });                        // check 3
  if (!f.open_time) throw fail("BRANCH_CLOSED");
  if (s < minutesOf(hhmm(f.open_time)) || e > minutesOf(hhmm(f.close_time))) throw fail("OUTSIDE_BRANCH_HOURS"); // check 4
  if (f.absent) throw fail("STAFF_ABSENT");                                                  // check 5
  if (!f.on_shift || e > 24 * 60) throw fail("STAFF_NOT_ON_SHIFT_AT_BRANCH");               // check 6
  if (!f.can_do) throw fail("STYLIST_CANNOT_DO_SERVICE");                                   // SWAP-1: not one of their services
  if (f.on_break) throw fail("STAFF_ON_BREAK");                                              // BRK-1: [start, end) meets an active break
  if (f.clash_start) throw fail("STAFF_CONFLICT", { clash_local: `${toLocal(f.clash_start, branch.timezone).time}–${toLocal(f.clash_end, branch.timezone).time}` }); // check 7
  if (f.customer_clash) throw fail("CUSTOMER_CONFLICT");                                     // OQ-19
  return { branch, svc, stylist, customer, start, end, block };
}

async function addEvent(c, ctx, apptId, from, to, note = null) {
  await c.query(
    `INSERT INTO appointment_events (org_id, appointment_id, seq, from_status, to_status, actor_membership_id, note, at)
     VALUES ($1, $2, (SELECT coalesce(max(seq), 0) + 1 FROM appointment_events WHERE org_id = $1 AND appointment_id = $2), $3, $4, $5, $6, $7)`,
    [ctx.orgId, apptId, from, to, ctx.membershipId, note, now()]);
}

const DESK = ["owner", "general_manager", "branch_manager", "receptionist"];
async function deskOnly(ctx, req) { if (!DESK.includes(ctx.role)) { await logDenied(ctx, req, 403); throw forbidden(); } }

/** Create a front-desk booking (one transaction). */
export async function createBooking(ctx, req, input) {
  await deskOnly(ctx, req);
  try {
    return await createInTx(ctx, req, input);
  } catch (e) {
    const err = fromDb(e) ?? e;
    // §6.3: after ROLLBACK, in a NEW query — is this the second tap of a double tap (same customer, stylist, start)?
    if (err.name === "STAFF_CONFLICT") {
      const branch = (await pool.query("SELECT timezone FROM branches WHERE id=$1 AND org_id=$2", [input.branch_id, ctx.orgId])).rows[0];
      const start = branch && localToDate(input.local_date, input.local_time, branch.timezone);
      const mine = start && (await pool.query(
        `SELECT 1 FROM appointments WHERE org_id=$1 AND customer_id=$2 AND staff_id=$3 AND start_at=$4 AND status='booked' LIMIT 1`,
        [ctx.orgId, input.customer_id, input.stylist_id, start])).rows[0];
      if (mine) throw fail("STAFF_CONFLICT", { ...(err.details ?? {}), already_booked: true });
    }
    throw err;
  }
}

function createInTx(ctx, req, input) {
  {
    return tx(async (c) => {
      const k = await checkBooking(c, ctx, req, input);
      const { rows } = await c.query(
        `INSERT INTO appointments (org_id, branch_id, staff_id, customer_id, service_id, start_at, end_at, block_end_at,
           status, source, created_by, price_at_booking)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'booked','front_desk',$9,$10) RETURNING id`,
        [ctx.orgId, k.branch.id, k.stylist.id, k.customer.id, k.svc.id, k.start, k.end, k.block, ctx.membershipId, k.svc.price]);
      await addEvent(c, ctx, rows[0].id, null, "booked");
      return rows[0].id;
    });
  }
}

async function lockBooked(c, ctx, req, id) {
  const a = (await c.query("SELECT * FROM appointments WHERE id=$1 AND org_id=$2 FOR UPDATE", [id, ctx.orgId])).rows[0];
  if (!a) { await logDenied(ctx, req, 404); throw notFound(); }
  await requireBranch(ctx, req, a.branch_id, c);
  // STY-1: a stylist may act only on their OWN booking (checked before the state, so nothing leaks about others)
  if (ctx.role === "stylist" && a.staff_id !== ctx.staffId) { await logDenied(ctx, req, 403); throw forbidden(); }
  if (a.status !== "booked") throw fail("INVALID_STATE_TRANSITION");
  return a;
}

/** Cancel / no-show / complete (architecture §6.5). */
export async function changeState(ctx, req, id, action, body = {}) {
  // STY-1: a stylist may Complete their own booking once it has STARTED; cancel and no-show stay desk-only
  const byStylist = ctx.role === "stylist" && action === "complete";
  if (!byStylist) await deskOnly(ctx, req);
  try {
    return await tx(async (c) => {
      const a = await lockBooked(c, ctx, req, id);
      const t = now();
      if (action === "cancel") {
        const { reason, note } = parse(cancelSchema, body);
        if (t >= a.start_at) throw fail("CANCEL_AFTER_START");
        const win = (await c.query("SELECT late_cancel_window_hours FROM orgs WHERE id=$1", [ctx.orgId])).rows[0].late_cancel_window_hours;
        const late = reason === "customer" && a.start_at - t < win * 3600000;
        await c.query("UPDATE appointments SET status='cancelled', cancel_reason=$2, cancelled_at=$3, is_late=$4 WHERE id=$1 AND org_id=$5", [a.id, reason, t, late, ctx.orgId]);
        await addEvent(c, ctx, a.id, "booked", "cancelled", note ?? null);
        return { status: "cancelled", is_late: late };
      }
      if (action === "no_show") {
        if (t < a.start_at) throw fail("TOO_EARLY_FOR_NO_SHOW");
        await c.query("UPDATE appointments SET status='no_show', marked_at=$2 WHERE id=$1 AND org_id=$3", [a.id, t, ctx.orgId]);
        await addEvent(c, ctx, a.id, "booked", "no_show");
        return { status: "no_show" };
      }
      if (action === "complete") {
        // desk: only after the scheduled end; stylist (own booking, STY-1): once it has started
        if (t < (byStylist ? a.start_at : a.end_at)) throw fail("TOO_EARLY_TO_COMPLETE");
        await c.query("UPDATE appointments SET status='completed', marked_at=$2 WHERE id=$1 AND org_id=$3", [a.id, t, ctx.orgId]);
        await addEvent(c, ctx, a.id, "booked", "completed", byStylist ? "completed by stylist" : null);
        return { status: "completed" };
      }
      throw notFound();
    });
  } catch (e) {
    // §6.5: a deadlock between two state changes is "please try again", not a stylist clash
    if (e.code === "40P01" || e.code === "40001") throw fail("INVALID_STATE_TRANSITION");
    throw fromDb(e) ?? e;
  }
}

/** Reschedule = old row 'rescheduled' first, then a new linked 'booked' row (architecture §6.4). Same branch only. */
export async function reschedule(ctx, req, id, body) {
  await deskOnly(ctx, req);
  const input = parse(rescheduleSchema, body);
  try {
    return await tx(async (c) => {
      const old = await lockBooked(c, ctx, req, id);
      // §6.4 order: the new stylist is loaded as in create (other salon / inactive → 404), then same branch, then timing
      const stylist = (await c.query(
        `SELECT s.id, s.membership_id FROM staff s JOIN memberships m ON m.id = s.membership_id AND m.org_id = s.org_id
          WHERE s.id=$1 AND s.org_id=$2 AND m.active`, [input.stylist_id, ctx.orgId])).rows[0];
      if (!stylist) { await logDenied(ctx, req, 404); throw notFound(); }
      const works = (await c.query(
        "SELECT 1 FROM branch_access WHERE org_id=$3 AND membership_id=$1 AND branch_id=$2",
        [stylist.membership_id, old.branch_id, ctx.orgId])).rows[0];
      if (!works) throw fail("STAFF_NOT_ASSIGNED_TO_BRANCH");
      if (now() >= old.start_at) throw fail("MOVE_AFTER_START");
      // the old row leaves the no-overlap constraint BEFORE the new one is inserted (audit A9)
      await c.query("UPDATE appointments SET status='rescheduled', reschedule_reason=$2 WHERE id=$1 AND org_id=$3", [old.id, input.reason, ctx.orgId]);
      const k = await checkBooking(c, ctx, req, {
        branch_id: old.branch_id, stylist_id: input.stylist_id, customer_id: old.customer_id, service_id: old.service_id,
        local_date: input.local_date, local_time: input.local_time,
      }, { excludeId: old.id, keepService: true });
      const { rows } = await c.query(
        `INSERT INTO appointments (org_id, branch_id, staff_id, customer_id, service_id, start_at, end_at, block_end_at, status,
           source, created_by, price_at_booking, rescheduled_from_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'booked','front_desk',$9,$10,$11) RETURNING id`,
        [ctx.orgId, old.branch_id, k.stylist.id, old.customer_id, old.service_id, k.start, k.end, k.block, ctx.membershipId,
         old.price_at_booking, old.id]);
      await addEvent(c, ctx, old.id, "booked", "rescheduled", input.note ?? null);
      await addEvent(c, ctx, rows[0].id, null, "booked");
      return { old: { id: old.id, status: "rescheduled" }, new: { id: rows[0].id, status: "booked", rescheduled_from_id: old.id } };
    });
  } catch (e) { throw fromDb(e) ?? e; }
}

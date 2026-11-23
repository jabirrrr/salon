// The booking rules (PRD §9.2) and the booking actions (architecture §6.3–§6.5).
// ONE implementation, used by every door. The database constraints remain the final guarantee.
import { z } from "zod";
import { tx } from "../db/pool.js";
import { fail, forbidden, notFound, fromDb } from "../lib/errors.js";
import { localToDate, toLocal, addMinutes, minutesOf, hhmm } from "../lib/time.js";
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
export async function checkBooking(c, ctx, req, input, { excludeId = null } = {}) {
  // load everything scoped by salon; archived / inactive counts as missing (audit M6)
  const branch = await requireBranch(ctx, req, input.branch_id, c);                       // check 1 (403/404)
  const svc = (await c.query("SELECT * FROM services WHERE id=$1 AND org_id=$2 AND active", [input.service_id, ctx.orgId])).rows[0];
  const stylist = (await c.query(
    `SELECT s.* FROM staff s JOIN memberships m ON m.id = s.membership_id WHERE s.id=$1 AND s.org_id=$2 AND m.active`,
    [input.stylist_id, ctx.orgId])).rows[0];
  const customer = (await c.query("SELECT * FROM customers WHERE id=$1 AND org_id=$2", [input.customer_id, ctx.orgId])).rows[0];
  if (!svc || !stylist || !customer) { await logDenied(ctx, req, 404); throw notFound(); }

  const start = localToDate(input.local_date, input.local_time, branch.timezone);
  if (!start) throw fail("VALIDATION_FAILED", { fields: ["local_time"] });
  const end = addMinutes(start, svc.duration_minutes);
  const block = addMinutes(end, svc.buffer_minutes);
  if (start < now()) throw fail("START_IN_PAST");                                            // check 2
  if (minutesOf(input.local_time) % 15 !== 0) throw fail("VALIDATION_FAILED", { fields: ["local_time"], rule: "15-minute grid" });

  const day = toLocal(start, branch.timezone);
  const closure = (await c.query(
    `SELECT name FROM branch_closures WHERE branch_id=$1 AND withdrawn_at IS NULL AND $2::date BETWEEN start_date AND end_date`,
    [branch.id, day.date])).rows[0];
  if (closure) throw fail("BRANCH_CLOSED", { closure: closure.name });                       // check 3
  const hours = (await c.query("SELECT * FROM branch_hours WHERE branch_id=$1 AND weekday=$2", [branch.id, day.weekday])).rows[0];
  if (!hours) throw fail("BRANCH_CLOSED");
  const s = minutesOf(input.local_time), e = s + svc.duration_minutes;
  if (s < minutesOf(hhmm(hours.open_time)) || e > minutesOf(hhmm(hours.close_time))) throw fail("OUTSIDE_BRANCH_HOURS"); // check 4
  const absent = (await c.query(
    `SELECT 1 FROM staff_absences WHERE staff_id=$1 AND withdrawn_at IS NULL AND $2::date BETWEEN start_date AND end_date`,
    [stylist.id, day.date])).rows[0];
  if (absent) throw fail("STAFF_ABSENT");                                                    // check 5
  const shift = (await c.query(
    `SELECT * FROM shifts WHERE staff_id=$1 AND branch_id=$2 AND weekday=$3 AND start_time <= $4::time AND end_time >= $5::time`,
    [stylist.id, branch.id, day.weekday, input.local_time, `${String(Math.floor(e / 60)).padStart(2, "0")}:${String(e % 60).padStart(2, "0")}`])).rows[0];
  if (!shift || e > 24 * 60) throw fail("STAFF_NOT_ON_SHIFT_AT_BRANCH");                    // check 6
  const clash = (await c.query(
    `SELECT start_at, end_at FROM appointments WHERE staff_id=$1 AND status IN ('booked','completed') AND id IS DISTINCT FROM $4
        AND tstzrange(start_at, block_end_at, '[)') && tstzrange($2, $3, '[)') LIMIT 1`,
    [stylist.id, start, block, excludeId])).rows[0];
  if (clash) throw fail("STAFF_CONFLICT", { clash_local: `${toLocal(clash.start_at).time}–${toLocal(clash.end_at).time}` }); // check 7
  const custClash = (await c.query(
    `SELECT 1 FROM appointments WHERE customer_id=$1 AND status IN ('booked','completed') AND id IS DISTINCT FROM $4
        AND tstzrange(start_at, end_at, '[)') && tstzrange($2, $3, '[)') LIMIT 1`,
    [customer.id, start, end, excludeId])).rows[0];
  if (custClash) throw fail("CUSTOMER_CONFLICT");                                            // OQ-19
  return { branch, svc, stylist, customer, start, end, block };
}

async function addEvent(c, ctx, apptId, from, to, note = null) {
  await c.query(
    `INSERT INTO appointment_events (org_id, appointment_id, seq, from_status, to_status, actor_membership_id, note, at)
     VALUES ($1, $2, (SELECT coalesce(max(seq), 0) + 1 FROM appointment_events WHERE appointment_id = $2), $3, $4, $5, $6, $7)`,
    [ctx.orgId, apptId, from, to, ctx.membershipId, note, now()]);
}

const DESK = ["owner", "branch_manager", "receptionist"];
async function deskOnly(ctx, req) { if (!DESK.includes(ctx.role)) { await logDenied(ctx, req, 403); throw forbidden(); } }

/** Create a front-desk booking (one transaction). */
export async function createBooking(ctx, req, input) {
  await deskOnly(ctx, req);
  try {
    return await tx(async (c) => {
      const k = await checkBooking(c, ctx, req, input);
      const { rows } = await c.query(
        `INSERT INTO appointments (org_id, branch_id, staff_id, customer_id, service_id, start_at, end_at, block_end_at,
           status, source, created_by, price_at_booking)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'booked','front_desk',$9,$10) RETURNING id`,
        [ctx.orgId, k.branch.id, k.stylist.id, k.customer.id, k.svc.id, k.start, k.end, k.block, ctx.membershipId, k.svc.price]);
      await addEvent(c, ctx, rows[0].id, null, "booked");
      return rows[0].id;
    });
  } catch (e) { throw fromDb(e) ?? e; }
}

async function lockBooked(c, ctx, req, id) {
  const a = (await c.query("SELECT * FROM appointments WHERE id=$1 AND org_id=$2 FOR UPDATE", [id, ctx.orgId])).rows[0];
  if (!a) { await logDenied(ctx, req, 404); throw notFound(); }
  await requireBranch(ctx, req, a.branch_id, c);
  if (a.status !== "booked") throw fail("INVALID_STATE_TRANSITION");
  return a;
}

/** Cancel / no-show / complete (architecture §6.5). */
export async function changeState(ctx, req, id, action, body = {}) {
  await deskOnly(ctx, req);
  try {
    return await tx(async (c) => {
      const a = await lockBooked(c, ctx, req, id);
      const t = now();
      if (action === "cancel") {
        const { reason, note } = parse(cancelSchema, body);
        if (t >= a.start_at) throw fail("CANCEL_AFTER_START");
        const win = (await c.query("SELECT late_cancel_window_hours FROM orgs WHERE id=$1", [ctx.orgId])).rows[0].late_cancel_window_hours;
        const late = reason === "customer" && a.start_at - t < win * 3600000;
        await c.query("UPDATE appointments SET status='cancelled', cancel_reason=$2, cancelled_at=$3, is_late=$4 WHERE id=$1", [a.id, reason, t, late]);
        await addEvent(c, ctx, a.id, "booked", "cancelled", note ?? null);
        return { status: "cancelled", is_late: late };
      }
      if (action === "no_show") {
        if (t < a.start_at) throw fail("TOO_EARLY_FOR_NO_SHOW");
        await c.query("UPDATE appointments SET status='no_show', marked_at=$2 WHERE id=$1", [a.id, t]);
        await addEvent(c, ctx, a.id, "booked", "no_show");
        return { status: "no_show" };
      }
      if (action === "complete") {
        if (t < a.end_at) throw fail("TOO_EARLY_TO_COMPLETE");
        await c.query("UPDATE appointments SET status='completed', marked_at=$2 WHERE id=$1", [a.id, t]);
        await addEvent(c, ctx, a.id, "booked", "completed");
        return { status: "completed" };
      }
      throw notFound();
    });
  } catch (e) { throw fromDb(e) ?? e; }
}

/** Reschedule = old row 'rescheduled' first, then a new linked 'booked' row (architecture §6.4). Same branch only. */
export async function reschedule(ctx, req, id, body) {
  await deskOnly(ctx, req);
  const input = parse(rescheduleSchema, body);
  try {
    return await tx(async (c) => {
      const old = await lockBooked(c, ctx, req, id);
      if (now() >= old.start_at) throw fail("MOVE_AFTER_START");
      const works = (await c.query(
        `SELECT 1 FROM staff s JOIN branch_access a ON a.membership_id = s.membership_id WHERE s.id=$1 AND a.branch_id=$2`,
        [input.stylist_id, old.branch_id])).rows[0];
      if (!works) throw fail("STAFF_NOT_ASSIGNED_TO_BRANCH");
      await c.query("UPDATE appointments SET status='rescheduled', reschedule_reason=$2 WHERE id=$1", [old.id, input.reason]);
      const k = await checkBooking(c, ctx, req, {
        branch_id: old.branch_id, stylist_id: input.stylist_id, customer_id: old.customer_id, service_id: old.service_id,
        local_date: input.local_date, local_time: input.local_time,
      }, { excludeId: old.id });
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

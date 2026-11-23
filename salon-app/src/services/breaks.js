// Stylist breaks (decision BRK-1): a time block picked in advance, inside the stylist's shift, 15–120 minutes on the
// 15-minute grid. Over 90 minutes in one local day is allowed but flagged (over_limit). Bookings already in that
// time are never changed; new bookings are refused with STAFF_ON_BREAK (checkBooking in booking.js).
import { z } from "zod";
import { pool, tx } from "../db/pool.js";
import { ApiError, fail, forbidden, notFound, fromDb } from "../lib/errors.js";
import { localToDate, toLocal, addMinutes, minutesOf, toHHMM } from "../lib/time.js";
import { now, realNow } from "./clock.js";
import { requireBranch, logDenied } from "./context.js";
import { parse } from "./booking.js";

export const BREAK_LIMIT_MINUTES = 90;   // per stylist per local date: a flag, not a block (BRK-1)

export const breakSchema = z.object({
  branch_id: z.string().min(1).max(64),
  local_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  local_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  minutes: z.number().int().min(15).max(120).refine((m) => m % 15 === 0, "multiple of 15"),
}).strict();

async function stylistOnly(ctx, req) {
  if (ctx.role !== "stylist" || !ctx.staffId) { await logDenied(ctx, req, 403); throw forbidden(); }
}

/** POST /api/breaks — 201 { id, minutes_today, over_limit, affected_bookings } */
export async function createBreak(ctx, req, body) {
  await stylistOnly(ctx, req);
  const input = parse(breakSchema, body);
  if (minutesOf(input.local_time) % 15 !== 0) throw fail("VALIDATION_FAILED", { fields: ["local_time"], rule: "15-minute grid" });
  const branch = await requireBranch(ctx, req, input.branch_id);                      // other salon 404, not mine 403
  const start = localToDate(input.local_date, input.local_time, branch.timezone);
  if (!start) throw fail("VALIDATION_FAILED", { fields: ["local_time"] });
  const end = addMinutes(start, input.minutes);
  if (start < now()) throw fail("START_IN_PAST");
  const day = toLocal(start, branch.timezone);
  const e = minutesOf(input.local_time) + input.minutes;

  try {
    return await tx(async (c) => {
      const f = (await c.query(
        `SELECT
           EXISTS (SELECT 1 FROM staff_absences WHERE org_id=$1 AND staff_id=$2 AND withdrawn_at IS NULL
               AND $3::date BETWEEN start_date AND end_date) AS absent,
           EXISTS (SELECT 1 FROM shifts WHERE org_id=$1 AND staff_id=$2 AND branch_id=$4 AND weekday=$5
               AND start_time <= $6::time AND end_time >= $7::time) AS on_shift`,
        [ctx.orgId, ctx.staffId, day.date, branch.id, day.weekday, input.local_time, toHHMM(Math.min(e, 24 * 60))])).rows[0];
      if (f.absent) throw fail("STAFF_ABSENT");
      if (!f.on_shift || e > 24 * 60) throw fail("STAFF_NOT_ON_SHIFT_AT_BRANCH");
      const { rows: [{ id }] } = await c.query(
        `INSERT INTO staff_breaks (org_id, staff_id, branch_id, start_at, end_at, created_by)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`, [ctx.orgId, ctx.staffId, branch.id, start, end, ctx.membershipId]);  // 23P01 → BREAK_OVERLAP
      const { rows: [s] } = await c.query(
        `SELECT
           (SELECT coalesce(sum(extract(epoch FROM (k.end_at - k.start_at)) / 60), 0)::int
              FROM staff_breaks k JOIN branches b ON b.id = k.branch_id AND b.org_id = k.org_id
             WHERE k.org_id=$1 AND k.staff_id=$2 AND k.withdrawn_at IS NULL
               AND (k.start_at AT TIME ZONE b.timezone)::date = $3::date) AS minutes_today,
           (SELECT count(*)::int FROM appointments WHERE org_id=$1 AND staff_id=$2 AND status='booked'
               AND tstzrange(start_at, end_at, '[)') && tstzrange($4, $5, '[)')) AS affected_bookings`,
        [ctx.orgId, ctx.staffId, day.date, start, end]);
      return { id, minutes_today: s.minutes_today, over_limit: s.minutes_today > BREAK_LIMIT_MINUTES, affected_bookings: s.affected_bookings };
    });
  } catch (err) { throw fromDb(err) ?? err; }
}

/** POST /api/breaks/:id/withdraw — own break only, and only before it has ended. */
export async function withdrawBreak(ctx, req, id) {
  await stylistOnly(ctx, req);
  return tx(async (c) => {
    const k = (await c.query("SELECT * FROM staff_breaks WHERE id=$1 AND org_id=$2 FOR UPDATE", [id, ctx.orgId])).rows[0];
    if (!k) { await logDenied(ctx, req, 404); throw notFound(); }
    if (k.staff_id !== ctx.staffId) { await logDenied(ctx, req, 403); throw forbidden(); }
    if (k.withdrawn_at || now() >= k.end_at)
      throw new ApiError(422, "INVALID_STATE_TRANSITION", "This break has already ended or was withdrawn.");
    await c.query("UPDATE staff_breaks SET withdrawn_at=$3 WHERE id=$1 AND org_id=$2", [k.id, ctx.orgId, realNow()]);
    return { ok: true };
  });
}

/** Active breaks for the bootstrap: stylist own only; owner all; BM / receptionist at their branches. */
export async function breaksFor(ctx) {
  const { rows } = await pool.query(
    `SELECT k.id, k.staff_id, k.branch_id, k.start_at, k.end_at, b.timezone
       FROM staff_breaks k JOIN branches b ON b.id = k.branch_id AND b.org_id = k.org_id
      WHERE k.org_id=$1 AND k.withdrawn_at IS NULL
        AND (CASE WHEN $2 = 'stylist' THEN k.staff_id = $3 WHEN $2 = 'owner' THEN true ELSE k.branch_id = ANY($4) END)
      ORDER BY k.start_at`, [ctx.orgId, ctx.role, ctx.staffId ?? null, [...ctx.branchIds]]);
  return rows.map((k) => {
    const s = toLocal(k.start_at, k.timezone);
    return { id: k.id, stylist: k.staff_id, branch: k.branch_id, date: s.date, start: s.time, minutes: Math.round((k.end_at - k.start_at) / 60000) };
  });
}


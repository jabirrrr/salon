// Staff performance (developer decision 2026-12-04). GET /api/staff/performance?from=&to=&branch_id=
// Owner, General manager and branch manager; counts ONLY bookings at the caller's branches (or the one branch asked for).
// Per stylist: visits and booked value (not money received), ratings, no-shows and changes, repeat customers, busy %.
// Busy % = booked minutes ÷ shift minutes in the period: the weekly shift template, minus absence days and branch
// closures (shifts are a template with no history, so a past period uses today's shifts).
import { z } from "zod";
import { pool } from "../db/pool.js";
import { fail, forbidden } from "../lib/errors.js";
import { addDays } from "../lib/time.js";
import { logDenied, requireBranch, OWNER_OR_MANAGER } from "./context.js";
import { parse } from "./booking.js";

// a real calendar day (2026-02-30 is refused here, not by the database)
const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((d) => { const t = new Date(`${d}T00:00:00Z`); return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d; }, "not a real date");
const MAX_DAYS = 92;
const num = (x) => (x == null ? null : Number(x));
const round1 = (x) => (x == null ? null : Math.round(x * 10) / 10);

export async function staffPerformance(ctx, req, query) {
  if (!OWNER_OR_MANAGER.includes(ctx.role)) { await logDenied(ctx, req, 403); throw forbidden(); }
  const q = parse(z.object({ from: DATE, to: DATE, branch_id: z.string().min(1).max(64).optional() }).strict(), query);
  if (q.to < q.from) throw fail("VALIDATION_FAILED", { fields: ["to"], rule: "the end is before the start" });
  if (q.to > addDays(q.from, MAX_DAYS - 1)) throw fail("VALIDATION_FAILED", { fields: ["to"], rule: `at most ${MAX_DAYS} days` });
  if (q.branch_id) await requireBranch(ctx, req, q.branch_id);
  const scope = q.branch_id ? [q.branch_id] : [...ctx.branchIds];
  const args = [ctx.orgId, scope, q.from, q.to];

  // The bookings in scope: at these branches, starting on a day in the period (branch time).
  const IN_SCOPE = `
    FROM appointments a JOIN branches br ON br.id = a.branch_id AND br.org_id = a.org_id
   WHERE a.org_id = $1 AND a.branch_id = ANY($2) AND (a.start_at AT TIME ZONE br.timezone)::date BETWEEN $3::date AND $4::date`;
  const COUNTS = `
    count(*) FILTER (WHERE a.status = 'completed')::int AS completed,
    count(*) FILTER (WHERE a.status = 'booked')::int AS still_booked,
    coalesce(sum(a.price_at_booking) FILTER (WHERE a.status IN ('booked', 'completed')), 0)::numeric AS booked_value,
    count(*) FILTER (WHERE a.status = 'no_show')::int AS no_show,
    count(*) FILTER (WHERE a.status = 'cancelled' AND a.is_late)::int AS cancelled_late,
    count(*) FILTER (WHERE a.status = 'cancelled' AND a.cancel_reason = 'customer' AND NOT coalesce(a.is_late, false))::int AS cancelled_customer,
    count(*) FILTER (WHERE a.status = 'cancelled' AND a.cancel_reason = 'salon_initiated')::int AS cancelled_salon,
    count(*) FILTER (WHERE a.status = 'rescheduled')::int AS moved,
    avg(a.rating)::numeric AS rating_avg, count(a.rating)::int AS ratings,
    coalesce(sum(extract(epoch FROM a.end_at - a.start_at) / 60) FILTER (WHERE a.status IN ('booked', 'completed')), 0)::numeric AS booked_minutes`;

  const perStaff = (await pool.query(`SELECT a.staff_id, ${COUNTS} ${IN_SCOPE} GROUP BY a.staff_id`, args)).rows;
  const perBranch = (await pool.query(
    `SELECT b.id AS bid, b.name, x.* FROM branches b LEFT JOIN (SELECT a.branch_id, ${COUNTS} ${IN_SCOPE} GROUP BY a.branch_id) x
       ON x.branch_id = b.id WHERE b.org_id = $1 AND b.id = ANY($2) ORDER BY b.name`, args)).rows;

  // Repeat customers: of the customers a stylist served (completed) in the period, those who had a completed visit
  // anywhere in the salon before the period.
  const repeat = (await pool.query(
    `SELECT a.staff_id, count(DISTINCT a.customer_id)::int AS served,
            count(DISTINCT a.customer_id) FILTER (WHERE EXISTS (
              SELECT 1 FROM appointments p JOIN branches pb ON pb.id = p.branch_id AND pb.org_id = p.org_id
               WHERE p.org_id = a.org_id AND p.customer_id = a.customer_id AND p.status = 'completed'
                 AND (p.start_at AT TIME ZONE pb.timezone)::date < $3::date))::int AS returning
       ${IN_SCOPE} AND a.status = 'completed' GROUP BY a.staff_id`, args)).rows;

  // Shift minutes per stylist: every day of the period × their shifts at these branches that weekday,
  // minus days they were absent and days the branch was closed.
  const shiftMin = (await pool.query(
    `SELECT s.staff_id, coalesce(sum(extract(epoch FROM s.end_time - s.start_time) / 60), 0)::numeric AS shift_minutes
       FROM generate_series($3::date, $4::date, interval '1 day') d
       JOIN shifts s ON s.org_id = $1 AND s.branch_id = ANY($2) AND s.weekday = extract(isodow FROM d)
      WHERE NOT EXISTS (SELECT 1 FROM staff_absences ab WHERE ab.org_id = s.org_id AND ab.staff_id = s.staff_id
                          AND ab.withdrawn_at IS NULL AND d::date BETWEEN ab.start_date AND ab.end_date)
        AND NOT EXISTS (SELECT 1 FROM branch_closures c WHERE c.org_id = s.org_id AND c.branch_id = s.branch_id
                          AND c.withdrawn_at IS NULL AND d::date BETWEEN c.start_date AND c.end_date)
      GROUP BY s.staff_id`, args)).rows;

  // Latest 3 comments per stylist (stars + text + date only: no customer names or numbers)
  const comments = (await pool.query(
    `SELECT staff_id, rating, rating_comment, day FROM (
       SELECT a.staff_id, a.rating, a.rating_comment, (a.start_at AT TIME ZONE br.timezone)::date::text AS day,
              row_number() OVER (PARTITION BY a.staff_id ORDER BY a.start_at DESC) AS n
       ${IN_SCOPE} AND a.rating IS NOT NULL AND coalesce(a.rating_comment, '') <> '') x WHERE n <= 3 ORDER BY staff_id, n`, args)).rows;

  // Stylists to list: everyone who works at a branch in scope, plus anyone with bookings in scope
  const stylists = (await pool.query(
    `SELECT DISTINCT s.id, s.display_name, m.active,
            array(SELECT ba.branch_id FROM branch_access ba WHERE ba.membership_id = s.membership_id ORDER BY ba.branch_id) AS branch_ids
       FROM staff s JOIN memberships m ON m.id = s.membership_id AND m.org_id = s.org_id
      WHERE s.org_id = $1 AND (EXISTS (SELECT 1 FROM branch_access ba WHERE ba.membership_id = s.membership_id AND ba.branch_id = ANY($2))
                               OR s.id = ANY($3))
      ORDER BY s.display_name`, [ctx.orgId, scope, perStaff.map((r) => r.staff_id)])).rows;

  // For the charts (2026-12-04): day by day, and how many of each star
  const daily = (await pool.query(
    `SELECT a.staff_id, (a.start_at AT TIME ZONE br.timezone)::date::text AS day,
            count(*) FILTER (WHERE a.status = 'completed')::int AS completed,
            coalesce(sum(a.price_at_booking) FILTER (WHERE a.status IN ('booked', 'completed')), 0)::numeric AS booked_value
       ${IN_SCOPE} GROUP BY a.staff_id, day`, args)).rows;
  const starRows = (await pool.query(
    `SELECT a.staff_id, a.rating, count(*)::int AS n ${IN_SCOPE} AND a.rating IS NOT NULL GROUP BY a.staff_id, a.rating`, args)).rows;
  const dates = [];
  for (let d = q.from; d <= q.to; d = addDays(d, 1)) dates.push(d);
  const series = (rows) => dates.map((d) => {
    const hit = rows.filter((r) => r.day === d);
    return { date: d, completed: hit.reduce((n, r) => n + r.completed, 0), booked_value: hit.reduce((n, r) => n + Number(r.booked_value), 0) };
  });
  const stars = (rows) => [1, 2, 3, 4, 5].map((k) => rows.filter((r) => r.rating === k).reduce((n, r) => n + r.n, 0));

  const shape = (r, extra = {}) => ({
    completed: r?.completed ?? 0, still_booked: r?.still_booked ?? 0, booked_value_not_collected: num(r?.booked_value) ?? 0,
    no_show: r?.no_show ?? 0, cancelled_late: r?.cancelled_late ?? 0, cancelled_customer: r?.cancelled_customer ?? 0,
    cancelled_salon: r?.cancelled_salon ?? 0, moved: r?.moved ?? 0,
    rating_avg: round1(num(r?.rating_avg)), ratings: r?.ratings ?? 0, booked_minutes: Math.round(num(r?.booked_minutes) ?? 0), ...extra,
  });
  const by = (rows) => Object.fromEntries(rows.map((r) => [r.staff_id, r]));
  const [ps, rp, sm] = [by(perStaff), by(repeat), by(shiftMin)];
  return {
    from: q.from, to: q.to, branch_id: q.branch_id ?? null,
    note: "Booked value is not money received.",
    stylists: stylists.map((s) => {
      const shift = Math.round(num(sm[s.id]?.shift_minutes) ?? 0);
      const base = shape(ps[s.id]);
      return {
        id: s.id, name: s.display_name, active: s.active, branch_ids: s.branch_ids.filter((b) => ctx.branchIds.has(b)),
        ...base,
        served_customers: rp[s.id]?.served ?? 0, returning_customers: rp[s.id]?.returning ?? 0,
        shift_minutes: shift, busy_pct: shift ? Math.round((base.booked_minutes / shift) * 100) : null,
        comments: comments.filter((c) => c.staff_id === s.id).map((c) => ({ stars: c.rating, text: c.rating_comment, date: c.day })),
        daily_completed: series(daily.filter((r) => r.staff_id === s.id)).map((x) => x.completed),
        stars: stars(starRows.filter((r) => r.staff_id === s.id)),   // how many 1★ … 5★
      };
    }),
    branches: perBranch.map((b) => ({ id: b.bid, name: b.name, ...shape(b) })),
    days: series(daily),          // every day of the period: completed visits, booked value (not collected)
    stars: stars(starRows),       // the whole scope: how many 1★ … 5★
  };
}

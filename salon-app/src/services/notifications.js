// The notification bell (decision NTF-1): recent booking changes the signed-in person did NOT make themselves.
// Scope follows the same rules as /api/bootstrap: owner = every branch, branch manager / receptionist = their branches,
// stylist = only their own bookings. Names only, never phone numbers. Last 7 days (by the app clock), at most 30.
import { pool } from "../db/pool.js";
import { now } from "./clock.js";
import { toLocal } from "../lib/time.js";

const DAYS = 7;
const LIMIT = 30;
const KINDS = ["booked", "cancelled", "rescheduled", "no_show", "completed"];

// ctx.branchIds is a Set (context.js): owner = every open branch, others = their branches
const branchesFor = (ctx) => [...(ctx.branchIds ?? [])];

export async function listNotifications(ctx) {
  const since = new Date(now().getTime() - DAYS * 24 * 3600 * 1000);
  const stylist = ctx.role === "stylist";
  const scope = stylist ? ctx.staffId : branchesFor(ctx);
  const { rows } = await pool.query(
    `SELECT e.id, e.at, e.to_status, a.id AS appointment_id, a.branch_id, a.staff_id, a.start_at, a.source,
            c.display_name AS customer, s.name AS service, b.name AS branch
       FROM appointment_events e
       JOIN appointments a ON a.id = e.appointment_id AND a.org_id = e.org_id
       JOIN customers c ON c.id = a.customer_id AND c.org_id = a.org_id
       JOIN services s ON s.id = a.service_id AND s.org_id = a.org_id
       JOIN branches b ON b.id = a.branch_id AND b.org_id = a.org_id
      WHERE e.org_id = $1 AND e.at >= $2 AND e.to_status = ANY($3)
        AND ${stylist ? "a.staff_id = $4" : "a.branch_id = ANY($4)"}
        AND e.actor_membership_id IS DISTINCT FROM $5                       -- not my own actions
        AND NOT (e.to_status = 'booked' AND a.rescheduled_from_id IS NOT NULL) -- a move shows once, as "moved"
      ORDER BY e.id DESC LIMIT ${LIMIT}`,
    [ctx.orgId, since, KINDS, scope, ctx.membershipId]);
  const seen = Number((await pool.query("SELECT notifications_seen_event_id AS s FROM memberships WHERE id=$1 AND org_id=$2",
    [ctx.membershipId, ctx.orgId])).rows[0]?.s ?? 0);
  const items = rows.map((r) => {
    const when = toLocal(r.start_at);
    const kind = r.to_status === "booked" ? (r.source === "whatsapp" ? "whatsapp_booking" : "new_booking") : r.to_status;
    return { id: String(r.id), kind, at: r.at, unread: Number(r.id) > seen, appointmentId: r.appointment_id,
      customer: r.customer, service: r.service, branch: r.branch, branchId: r.branch_id, stylist: r.staff_id, date: when.date, time: when.time };
  });
  return { items, unread: items.filter((i) => i.unread).length };
}

/** Everything up to the newest event the person can see now counts as seen. */
export async function markNotificationsSeen(ctx) {
  const { items } = await listNotifications(ctx);
  const top = items.reduce((m, i) => Math.max(m, Number(i.id)), 0);
  if (top > 0)
    await pool.query("UPDATE memberships SET notifications_seen_event_id = GREATEST(notifications_seen_event_id, $3) WHERE id=$1 AND org_id=$2",
      [ctx.membershipId, ctx.orgId, top]);
  return { ok: true };
}

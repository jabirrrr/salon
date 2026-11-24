// The WhatsApp door's booking: the SAME rules function as the desk (checkBooking), plus the WhatsApp-only rules
// (PRD §9.2 checks 2 and 2a, OQ-19 limit). The desk's createBooking is desk-staff only and writes source 'front_desk',
// so the door runs checkBooking itself and inserts source 'whatsapp' (created_by NULL, CHECK in 001_core.sql).
import { pool, tx } from "../db/pool.js";
import { fail, fromDb, notFound } from "../lib/errors.js";
import { addDays, addMinutes, localToDate, toLocal, TZ } from "../lib/time.js";
import { now } from "./clock.js";
import { checkBooking } from "./booking.js";

export const MAX_UPCOMING_WHATSAPP = 3;
const FAKE_REQ = { method: "POST", originalUrl: "/api/whatsapp/webhook" };   // for the access-denied log only

/** The bot is not a person: a context limited to ONE salon, with every active branch of it. */
export async function botContext(orgId) {
  const branches = (await pool.query("SELECT * FROM branches WHERE org_id=$1 AND archived_at IS NULL ORDER BY name", [orgId])).rows;
  return {
    orgId, role: "owner", userId: null, membershipId: null, branchIds: new Set(branches.map((b) => b.id)),
    branches,
  };
}

export async function bookViaWhatsapp(orgId, customerId, input) {
  const ctx = await botContext(orgId);
  try {
    return await tx(async (c) => {
      // Two quick taps from one number wait for each other here, so the "3 upcoming" count stays right (architecture §6.3)
      const cust = (await c.query("SELECT id FROM customers WHERE id=$1 AND org_id=$2 FOR NO KEY UPDATE", [customerId, orgId])).rows[0];
      const org = (await c.query("SELECT booking_horizon_days, min_notice_minutes FROM orgs WHERE id=$1", [orgId])).rows[0];
      const svc = (await c.query("SELECT * FROM services WHERE id=$1 AND org_id=$2", [input.service_id, orgId])).rows[0];
      const branch = (await c.query("SELECT timezone FROM branches WHERE id=$1 AND org_id=$2 AND archived_at IS NULL", [input.branch_id, orgId])).rows[0];
      if (!cust || !svc || !branch) throw notFound();
      if (!svc.active) throw fail("SERVICE_INACTIVE");                                         // SVC-1: switched off mid-chat

      // check 2 (WhatsApp): at least min_notice from now, and within the booking horizon (before the 15-minute grid, audit R8)
      const start = localToDate(input.local_date, input.local_time, branch.timezone ?? TZ);
      if (!start) throw fail("VALIDATION_FAILED", { fields: ["local_time"] });
      const lastDay = addDays(toLocal(now(), branch.timezone ?? TZ).date, org.booking_horizon_days);
      if (start < addMinutes(now(), org.min_notice_minutes) || input.local_date > lastDay) throw fail("OUTSIDE_BOOKING_WINDOW");
      if (!svc.bookable_on_whatsapp) throw fail("SERVICE_NOT_ON_WHATSAPP");                // check 2a
      const n = (await c.query(
        `SELECT count(*)::int n FROM appointments WHERE org_id=$1 AND customer_id=$2 AND source='whatsapp' AND status='booked' AND start_at > $3`,
        [orgId, customerId, now()])).rows[0].n;
      if (n >= MAX_UPCOMING_WHATSAPP) throw fail("WHATSAPP_BOOKING_LIMIT");

      const k = await checkBooking(c, ctx, FAKE_REQ, { ...input, customer_id: customerId });   // checks 1, 3–7 + customer clash: the desk's code
      const { rows } = await c.query(
        `INSERT INTO appointments (org_id, branch_id, staff_id, customer_id, service_id, start_at, end_at, block_end_at,
           status, source, created_by, price_at_booking)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'booked','whatsapp',NULL,$9) RETURNING id`,
        [orgId, k.branch.id, k.stylist.id, customerId, k.svc.id, k.start, k.end, k.block, k.svc.price]);
      await c.query(
        `INSERT INTO appointment_events (org_id, appointment_id, seq, from_status, to_status, actor_membership_id, note, at)
         VALUES ($1,$2,1,NULL,'booked',NULL,$3,$4)`, [orgId, rows[0].id, `customer:${customerId}`, now()]);
      return { id: rows[0].id, branch: k.branch, stylist: k.stylist, svc: k.svc, start: k.start };
    });
  } catch (e) {
    const err = fromDb(e) ?? e;
    if (err.name === "STAFF_CONFLICT") {   // a double tap of the same slot by the same customer (US-26.3)
      const start = localToDate(input.local_date, input.local_time, (ctx.branches.find((b) => b.id === input.branch_id)?.timezone) ?? TZ);
      const mine = start && (await pool.query(
        `SELECT 1 FROM appointments WHERE org_id=$1 AND customer_id=$2 AND staff_id=$3 AND start_at=$4 AND status='booked' LIMIT 1`,
        [orgId, customerId, input.stylist_id, start])).rows[0];
      if (mine) throw fail("STAFF_CONFLICT", { ...(err.details ?? {}), already_booked: true });
    }
    throw err;
  }
}

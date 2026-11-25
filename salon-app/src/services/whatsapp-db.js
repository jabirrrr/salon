// The real dependencies of the chat engine: the database, the shared slot search and the shared booking rules.
// Every query is scoped by org_id; the org itself came from Meta's phone_number_id after the signature was valid.
import { DateTime } from "luxon";
import { pool } from "../db/pool.js";
import { config } from "../config.js";
import { addDays, addMinutes, localToDate, toLocal, TZ } from "../lib/time.js";
import { now, realNow } from "./clock.js";
import { searchSlots } from "./slots.js";
import { botContext, bookViaWhatsapp } from "./whatsapp-booking.js";

const FAKE_REQ = { method: "POST", originalUrl: "/api/whatsapp/webhook" };
const dayLabel = (date, zone) => DateTime.fromISO(date, { zone }).toFormat("ccc d LLL");
const mapUrl = (address) => `https://www.openstreetmap.org/search?query=${encodeURIComponent(address)}`;

/** APP-15: only the allow-list, unless the W-LIVE switch (WHATSAPP_OPEN_TO_ALL=yes) is on. */
export const senderAllowed = (sender) => config.whatsapp.openToAll || config.whatsapp.allowedSenders.includes(sender);

export async function orgByPhoneNumberId(phoneNumberId) {
  const { rows } = await pool.query(
    "SELECT id, name, booking_horizon_days, min_notice_minutes FROM orgs WHERE whatsapp_phone_number_id = $1", [phoneNumberId]);
  return rows[0] ?? null;
}

export function makeDeps(org) {
  const orgId = org.id;
  const zoneOf = async () => (await botContext(orgId)).branches[0]?.timezone ?? TZ;
  return {
    org,
    realNow,

    async loadSession(sender) {
      return (await pool.query("SELECT state, context, updated_at FROM whatsapp_sessions WHERE org_id=$1 AND sender_e164=$2", [orgId, sender])).rows[0] ?? null;
    },
    async saveSession(sender, state, context) {
      await pool.query(
        `INSERT INTO whatsapp_sessions (org_id, sender_e164, state, context, updated_at) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (org_id, sender_e164) DO UPDATE SET state=EXCLUDED.state, context=EXCLUDED.context, updated_at=EXCLUDED.updated_at`,
        [orgId, sender, state, JSON.stringify(context ?? {}), realNow()]);
    },
    async clearSession(sender) {
      await pool.query("DELETE FROM whatsapp_sessions WHERE org_id=$1 AND sender_e164=$2", [orgId, sender]);
    },

    /** W-40/W-41 (D13): only this customer's own COMPLETED visit, only if a request was sent, rating only once. */
    async saveRating(customerId, appointmentId, stars) {
      const r = await pool.query(
        `UPDATE appointments SET rating=$4 WHERE id=$1 AND org_id=$2 AND customer_id=$3 AND status='completed'
           AND feedback_requested_at IS NOT NULL AND rating IS NULL`, [appointmentId, orgId, customerId, stars]);
      return r.rowCount === 1;
    },
    async saveComment(customerId, appointmentId, text) {
      await pool.query(
        `UPDATE appointments SET rating_comment=$4 WHERE id=$1 AND org_id=$2 AND customer_id=$3 AND status='completed'
           AND rating IS NOT NULL AND rating_comment IS NULL`, [appointmentId, orgId, customerId, String(text).slice(0, 500)]);
    },

    async findCustomer(sender) {
      return (await pool.query("SELECT id, display_name FROM customers WHERE org_id=$1 AND phone_e164=$2", [orgId, sender])).rows[0] ?? null;
    },
    /** ON CONFLICT DO NOTHING then read back: two first messages at once still make ONE customer (architecture §7). */
    async createCustomer(sender, name) {
      await pool.query(
        `INSERT INTO customers (org_id, display_name, phone_e164, created_via) VALUES ($1,$2,$3,'whatsapp')
         ON CONFLICT (org_id, phone_e164) DO NOTHING`, [orgId, name, sender]);
      return (await pool.query("SELECT id, display_name FROM customers WHERE org_id=$1 AND phone_e164=$2", [orgId, sender])).rows[0];
    },

    /** Only WhatsApp-bookable, active services (PRD W-05, max 10). */
    async listServices() {
      return (await pool.query(
        "SELECT id, name, duration_minutes AS minutes FROM services WHERE org_id=$1 AND active AND bookable_on_whatsapp ORDER BY name LIMIT 10", [orgId])).rows;
    },

    /** Today and the next four days, never beyond the booking horizon. */
    async dayOptions() {
      const zone = await zoneOf();
      const today = toLocal(now(), zone).date;
      const out = [];
      for (let i = 0; i < 5 && i <= org.booking_horizon_days; i++) {
        const date = addDays(today, i);
        out.push({ date, label: i === 0 ? `Today (${dayLabel(date, zone)})` : i === 1 ? `Tomorrow (${dayLabel(date, zone)})` : dayLabel(date, zone) });
      }
      return out;
    },

    /** The shared desk search, then the WhatsApp rules: notice, horizon, at most 2 per stylist and 5 in all (PRD §9.5). */
    async findSlots(serviceId, date) {
      const ctx = await botContext(orgId);
      const zone = ctx.branches[0]?.timezone ?? TZ;
      const lastDay = addDays(toLocal(now(), zone).date, org.booking_horizon_days);
      if (date > lastDay) return [];
      const svc = (await pool.query("SELECT 1 FROM services WHERE id=$1 AND org_id=$2 AND active AND bookable_on_whatsapp", [serviceId, orgId])).rows[0];
      if (!svc) return [];
      let found;
      try { found = await searchSlots(ctx, FAKE_REQ, { service_id: serviceId, date }); } catch (e) { if (e.name === "404") return []; throw e; }
      const earliest = addMinutes(now(), org.min_notice_minutes);
      const perStylist = new Map();
      const picks = [];
      for (const k of found) {
        const branch = ctx.branches.find((b) => b.id === k.branch.id);
        const [dd, tt] = k.start.split("T");
        if (localToDate(dd, tt, branch.timezone) < earliest) continue;
        const n = perStylist.get(k.stylist.id) ?? 0;
        if (n >= 2) continue;
        perStylist.set(k.stylist.id, n + 1);
        picks.push({ branch_id: k.branch.id, stylist_id: k.stylist.id, date: dd, time: tt, label: `${tt} · ${k.branch.name} · ${k.stylist.label} (${k.address})` });
        if (picks.length === 5) break;
      }
      return picks;
    },

    /** The one booking path (checkBooking + WhatsApp rules). Returns what the confirmation needs. */
    async book(customerId, slot, serviceId) {
      const done = await bookViaWhatsapp(orgId, customerId, {
        branch_id: slot.branch_id, stylist_id: slot.stylist_id, service_id: serviceId, local_date: slot.date, local_time: slot.time,
      });
      const b = done.branch;
      return {
        when: `${dayLabel(slot.date, b.timezone)}, ${slot.time}`, branch: b.name, stylist: done.stylist.display_name ?? slot.stylist_id,
        address: b.address, map_url: mapUrl(b.address), phone: b.phone,
      };
    },

    /** Own upcoming bookings only (AC-15): customer_id comes from the sender's number, never from the message. */
    async myBookings(customerId) {
      const { rows } = await pool.query(
        `SELECT a.start_at, sv.name AS service, b.name AS branch, b.timezone FROM appointments a
           JOIN services sv ON sv.id = a.service_id AND sv.org_id = a.org_id
           JOIN branches b ON b.id = a.branch_id AND b.org_id = a.org_id
          WHERE a.org_id=$1 AND a.customer_id=$2 AND a.status='booked' AND a.start_at > $3 ORDER BY a.start_at LIMIT 5`,
        [orgId, customerId, now()]);
      return rows.map((r) => { const l = toLocal(r.start_at, r.timezone); return `${dayLabel(l.date, r.timezone)} ${l.time} · ${r.service} · ${r.branch}`; });
    },

    /** "call {branch} on {branch_phone}": the branch of the next booking, else the last one, else the first branch. */
    async contact(customerId) {
      const { rows } = await pool.query(
        `SELECT b.name, b.phone FROM appointments a JOIN branches b ON b.id = a.branch_id AND b.org_id = a.org_id
          WHERE a.org_id=$1 AND a.customer_id=$2 AND a.status='booked' ORDER BY (a.start_at > $3) DESC,
                CASE WHEN a.start_at > $3 THEN a.start_at END ASC, a.start_at DESC LIMIT 1`, [orgId, customerId, now()]);
      if (rows[0]) return rows[0];
      return (await pool.query("SELECT name, phone FROM branches WHERE org_id=$1 AND archived_at IS NULL ORDER BY name LIMIT 1", [orgId])).rows[0] ?? { name: "the salon", phone: "" };
    },
  };
}

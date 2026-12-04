// The real dependencies of the chat engine: the database, the shared slot search and the shared booking rules.
// Every query is scoped by org_id; the org itself came from Meta's phone_number_id after the signature was valid.
import { geocode, km } from "./geo.js";
import { DateTime } from "luxon";
import { pool } from "../db/pool.js";
import { config } from "../config.js";
import { addDays, addMinutes, isoWeekday, localToDate, toLocal, TZ } from "../lib/time.js";
import { now, realNow } from "./clock.js";
import { searchSlots } from "./slots.js";
import { botContext, bookViaWhatsapp } from "./whatsapp-booking.js";

const FAKE_REQ = { method: "POST", originalUrl: "/api/whatsapp/webhook" };
const dayLabel = (date, zone) => DateTime.fromISO(date, { zone }).toFormat("ccc d LLL");
/** "19:30" -> "7:30 PM": the one time format customers see on WhatsApp. */
const to12 = (hhmm) => DateTime.fromFormat(hhmm, "HH:mm").toFormat("h:mm a");
export const MAX_TIMES = 10, TIMES_PER_DAY = 4;   // v2 time list: WhatsApp list limit; spread over a few days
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

  /** The next free times at one branch (see findTimes), at most `max`; only stylistId's when given. */
  async function times(serviceId, branchId, customerId, stylistId, max) {
    const ctx = await botContext(orgId);
    const branch = ctx.branches.find((b) => b.id === branchId);
    if (!branch) return [];
    const zone = branch.timezone ?? TZ;
    const svc = (await pool.query("SELECT duration_minutes FROM services WHERE id=$1 AND org_id=$2 AND active AND bookable_on_whatsapp", [serviceId, orgId])).rows[0];
    if (!svc) return [];
    // speed (Neon): only the weekdays someone (or this stylist) has a shift here; searchSlots finds nothing on the others
    const workdays = new Set((await pool.query(
      "SELECT DISTINCT weekday FROM shifts WHERE org_id=$1 AND branch_id=$2 AND ($3::text IS NULL OR staff_id=$3)",
      [orgId, branchId, stylistId ?? null])).rows.map((r) => Number(r.weekday)));
    if (!workdays.size) return [];
    const today = toLocal(now(), zone).date;
    const earliest = addMinutes(now(), org.min_notice_minutes);
    const mine = customerId ? (await pool.query(
      `SELECT start_at, end_at FROM appointments WHERE org_id=$1 AND customer_id=$2 AND status IN ('booked','completed') AND end_at > $3`,
      [orgId, customerId, now()])).rows : [];
    const picks = [];
    for (let i = 0; i <= org.booking_horizon_days && picks.length < max; i++) {
      const date = addDays(today, i);
      if (!workdays.has(isoWeekday(date))) continue;
      let found;
      const query = { service_id: serviceId, branch_id: branchId, date, ...(stylistId ? { stylist_id: stylistId } : {}) };
      try { found = await searchSlots(ctx, FAKE_REQ, query, { notBefore: earliest }); }
      catch (e) { if (["404", "SERVICE_INACTIVE"].includes(e.name)) return picks; throw e; }
      let perDay = 0;
      for (const k of found) {
        const [dd, tt] = k.start.split("T");
        const start = localToDate(dd, tt, zone);
        if (start < earliest) continue;
        const end = addMinutes(start, svc.duration_minutes);
        if (mine.some((a) => a.start_at < end && start < a.end_at)) continue;
        const day = dayLabel(dd, zone), time12 = DateTime.fromFormat(tt, "HH:mm").toFormat("h:mm a");
        picks.push({ branch_id: k.branch.id, stylist_id: k.stylist.id, stylist: k.stylist.label, date: dd, time: tt, day, time12,
          label: `${day} · ${time12} · ${k.stylist.label}` });
        if (++perDay >= TIMES_PER_DAY || picks.length >= max) break;
      }
    }
    return picks;
  }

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
    /** A3: the Google review link of the visit's branch (null when the owner set none). Own visits only. */
    async reviewLink(customerId, appointmentId) {
      return (await pool.query(
        `SELECT b.google_review_url FROM appointments a JOIN branches b ON b.id = a.branch_id AND b.org_id = a.org_id
          WHERE a.id=$1 AND a.org_id=$2 AND a.customer_id=$3`, [appointmentId, orgId, customerId])).rows[0]?.google_review_url ?? null;
    },

    async findCustomer(sender) {
      return (await pool.query("SELECT id, display_name, gender FROM customers WHERE org_id=$1 AND phone_e164=$2", [orgId, sender])).rows[0] ?? null;
    },
    /** ON CONFLICT DO NOTHING then read back: two first messages at once still make ONE customer (architecture §7). */
    async createCustomer(sender, name) {
      await pool.query(
        `INSERT INTO customers (org_id, display_name, phone_e164, created_via) VALUES ($1,$2,$3,'whatsapp')
         ON CONFLICT (org_id, phone_e164) DO NOTHING`, [orgId, name, sender]);
      return (await pool.query("SELECT id, display_name, gender FROM customers WHERE org_id=$1 AND phone_e164=$2", [orgId, sender])).rows[0];
    },
    /** v2 (011): asked once, used only to filter the service list. */
    async saveGender(customerId, gender) {
      if (!["men", "women", "all"].includes(gender)) throw new Error("bad gender value");
      await pool.query("UPDATE customers SET gender=$3 WHERE id=$1 AND org_id=$2", [customerId, orgId, gender]);
    },

    /** v2: every active branch of this salon with the areas it serves (branch_areas), for the nearest-branch question. */
    /** 016: a typed address -> {lat,lng} through Google (null when unknown or no key). Never stored. */
    geocode,

    async listBranches() {
      return (await pool.query(
        `SELECT b.id, b.name, b.address, b.phone, b.lat, b.lng, b.range_km,
                coalesce(array_agg(a.area ORDER BY a.id) FILTER (WHERE a.area IS NOT NULL), '{}') AS areas
           FROM branches b LEFT JOIN branch_areas a ON a.org_id = b.org_id AND a.branch_id = b.id
          WHERE b.org_id=$1 AND b.archived_at IS NULL
          GROUP BY b.id, b.name, b.address, b.phone, b.lat, b.lng, b.range_km ORDER BY b.name`, [orgId])).rows;
    },

    /** Only WhatsApp-bookable, active services for this audience (PRD W-05, max 10): 'all' always, men/women by the saved choice.
     *  A1: with the price (numeric -> a string such as "400.00"; the chat shows it as ₹400). */
    async listServices(gender = "all", branchId = null) {
      // BM-2: only services offered at the chosen branch (salon-wide and not switched off there, or that branch's own)
      return (await pool.query(
        `SELECT id, name, duration_minutes AS minutes, price FROM services s
          WHERE org_id=$1 AND active AND bookable_on_whatsapp AND (audience='all' OR $2='all' OR audience=$2)
            AND ($3::text IS NULL OR ((s.branch_id IS NULL OR s.branch_id = $3)
              AND NOT EXISTS (SELECT 1 FROM branch_services_off o WHERE o.org_id = s.org_id AND o.branch_id = $3 AND o.service_id = s.id)))
          ORDER BY (audience = 'all'), name LIMIT 10`, [orgId, gender, branchId])).rows;
    },

    /**
     * v2: the next free times at ONE branch, over the coming days (today .. the booking horizon), at most 10 in all
     * (WhatsApp list limit) and at most 4 a day so several days show. The shared desk search (branch hours, closures,
     * absences, breaks, shifts, existing bookings, checkBooking) plus the WhatsApp rules: minimum notice, horizon,
     * and none that overlaps the customer's own bookings (the same customer rule checkBooking applies at booking).
     * A2: stylistId (optional) = only that stylist's times (searchSlots filters by stylist_id).
     */
    findTimes(serviceId, branchId, customerId, stylistId = null) {
      return times(serviceId, branchId, customerId, stylistId, MAX_TIMES);
    },

    /**
     * A2 "Do you have a preferred stylist?": the stylists at this branch who can do this service — a shift at the
     * branch, an active login, and the SWAP-1 services rule (same as slots.js). The stylist of the customer's last
     * visit (anywhere in the salon) first, marked last: true; then by name. All of them (the chat shows 9).
     */
    async listStylists(serviceId, branchId, customerId) {
      const { rows } = await pool.query(
        `WITH last AS (SELECT staff_id FROM appointments WHERE org_id=$1 AND customer_id=$4::text AND status='completed'
                        ORDER BY start_at DESC LIMIT 1)
         SELECT st.id, st.display_name AS name, (st.id = (SELECT staff_id FROM last)) IS TRUE AS last
           FROM staff st JOIN memberships m ON m.id = st.membership_id AND m.org_id = st.org_id AND m.active
          WHERE st.org_id=$1
            AND EXISTS (SELECT 1 FROM shifts sh WHERE sh.org_id = st.org_id AND sh.staff_id = st.id AND sh.branch_id = $2)
            AND (NOT EXISTS (SELECT 1 FROM staff_services ss WHERE ss.org_id = st.org_id AND ss.staff_id = st.id)
                 OR EXISTS (SELECT 1 FROM staff_services ss WHERE ss.org_id = st.org_id AND ss.staff_id = st.id AND ss.service_id = $3))
          ORDER BY 3 DESC, st.display_name`, [orgId, branchId, serviceId, customerId ?? null]);
      return rows;
    },
    /** A2: every active stylist of the salon, for a typed name. */
    async allStylists() {
      return (await pool.query(
        `SELECT st.id, st.display_name AS name FROM staff st
           JOIN memberships m ON m.id = st.membership_id AND m.org_id = st.org_id AND m.active
          WHERE st.org_id=$1 ORDER BY st.display_name`, [orgId])).rows;
    },
    /**
     * A2: the OTHER branches where this stylist works (a shift there) and that offer the service (BM-2), if the stylist
     * can do it (SWAP-1); each with its distance from fromBranchId (null without map points) and the stylist's first
     * free time there (null if none). Nearest first, then the earliest time.
     */
    async stylistBranches(serviceId, stylistId, customerId, fromBranchId) {
      const { rows } = await pool.query(
        `SELECT DISTINCT b.id, b.name, b.address, b.phone, b.lat, b.lng FROM shifts sh
           JOIN branches b ON b.id = sh.branch_id AND b.org_id = sh.org_id AND b.archived_at IS NULL
           JOIN services s ON s.id = $3 AND s.org_id = sh.org_id AND s.active AND s.bookable_on_whatsapp
           JOIN staff st ON st.id = sh.staff_id AND st.org_id = sh.org_id
           JOIN memberships m ON m.id = st.membership_id AND m.org_id = st.org_id AND m.active
          WHERE sh.org_id=$1 AND sh.staff_id=$2 AND b.id <> $4
            AND (s.branch_id IS NULL OR s.branch_id = b.id)
            AND NOT EXISTS (SELECT 1 FROM branch_services_off o WHERE o.org_id = b.org_id AND o.branch_id = b.id AND o.service_id = s.id)
            AND (NOT EXISTS (SELECT 1 FROM staff_services ss WHERE ss.org_id = sh.org_id AND ss.staff_id = sh.staff_id)
                 OR EXISTS (SELECT 1 FROM staff_services ss WHERE ss.org_id = sh.org_id AND ss.staff_id = sh.staff_id AND ss.service_id = s.id))`,
        [orgId, stylistId, serviceId, fromBranchId]);
      const from = (await pool.query("SELECT lat, lng FROM branches WHERE id=$1 AND org_id=$2", [fromBranchId, orgId])).rows[0];
      const point = (b) => (b && b.lat != null && b.lng != null ? { lat: Number(b.lat), lng: Number(b.lng) } : null);
      const list = await Promise.all(rows.map(async (b) => ({
        branch: { id: b.id, name: b.name, address: b.address, phone: b.phone ?? "" },
        km: point(from) && point(b) ? km(point(from), point(b)) : null,
        first: (await times(serviceId, b.id, customerId, stylistId, 1))[0] ?? null,
      })));
      const at = (x) => (x.first ? `${x.first.date}T${x.first.time}` : "~");
      return list.sort((x, y) => (x.km ?? Infinity) - (y.km ?? Infinity) || at(x).localeCompare(at(y)) || x.branch.name.localeCompare(y.branch.name));
    },

    /** The one booking path (checkBooking + WhatsApp rules). Returns what the confirmation needs. */
    async book(customerId, slot, serviceId) {
      const done = await bookViaWhatsapp(orgId, customerId, {
        branch_id: slot.branch_id, stylist_id: slot.stylist_id, service_id: serviceId, local_date: slot.date, local_time: slot.time,
      });
      const b = done.branch;
      return {
        when: `${dayLabel(slot.date, b.timezone)}, ${slot.time12 ?? to12(slot.time)}`, branch: b.name, stylist: done.stylist.display_name ?? slot.stylist_id,
        address: b.address, map_url: mapUrl(b.address), phone: b.phone, price: done.svc?.price ?? null,
      };
    },

    /** Own upcoming bookings only (AC-15): customer_id comes from the sender's number, never from the message. */
    async myBookings(customerId) {
      const { rows } = await pool.query(
        `SELECT a.id, a.start_at, sv.name AS service, b.id AS branch_id, b.name AS branch, b.phone, b.timezone, st.display_name AS stylist
           FROM appointments a
           JOIN services sv ON sv.id = a.service_id AND sv.org_id = a.org_id
           JOIN staff st ON st.id = a.staff_id AND st.org_id = a.org_id
           JOIN branches b ON b.id = a.branch_id AND b.org_id = a.org_id
          WHERE a.org_id=$1 AND a.customer_id=$2 AND a.status='booked' AND a.start_at > $3 ORDER BY a.start_at LIMIT 5`,
        [orgId, customerId, now()]);
      // CHG-1: each booking with what "Request a change" needs (which branch's staff get it)
      return rows.map((r) => {
        const l = toLocal(r.start_at, r.timezone);
        const when = `${dayLabel(l.date, r.timezone)}, ${to12(l.time)}`;
        return { id: r.id, label: `${when} · ${r.service} · ${r.branch} · ${r.stylist}`, when,
          service: r.service, branch: r.branch, branchId: r.branch_id, phone: r.phone };
      });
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

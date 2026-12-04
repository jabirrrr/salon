// Loads the fictional seed (PRD §30 + decisions S-1, C-PHONE) into the database.
// Source of truth for the data: client/src/data/seed.js (the same file the prototype uses).
// Only runs on salon_dev, salon_test or salon_demo (+ --confirm-demo).
import bcrypt from "bcryptjs";
import { fileURLToPath } from "node:url";
import * as S from "../../client/src/data/seed.js";
import { pool, tx } from "./pool.js";
import { assertAllowedDatabase } from "./guard.js";
import { localToDate, addMinutes } from "../lib/time.js";

// Test-only password for every demo account (fictional accounts on a local or demo database only).
export const DEMO_PASSWORD = "demo-salon-2026";

const ROLE = { owner: "owner", gm: "general_manager", manager: "branch_manager", receptionist: "receptionist", stylist: "stylist" };
const m = (userId) => `m-${userId}`;

export async function seed({ quiet = false, rounds = 10 } = {}) {
  const hash = await bcrypt.hash(DEMO_PASSWORD, rounds);
  await tx(async (c) => {
    await assertAllowedDatabase(c, { demoConfirmed: process.argv.includes("--confirm-demo") });
    // start from empty tables (keeps the schema)
    await c.query(`TRUNCATE appointment_events, appointments, customers, staff_absences, branch_closures, shifts, branch_areas,
      services, staff, branch_access, branch_hours, branches, memberships, users, orgs, login_attempts,
      access_denied_log, session RESTART IDENTITY CASCADE`);

    for (const o of S.ORGS)
      await c.query(`INSERT INTO orgs (id, name, whatsapp_number, late_cancel_window_hours, booking_horizon_days, min_notice_minutes)
                     VALUES ($1,$2,$3,$4,$5,$6)`, [o.id, o.name, o.whatsapp, o.lateWindowHours, o.horizonDays, o.minNoticeMinutes]);

    for (const b of S.BRANCHES) {
      await c.query(`INSERT INTO branches (id, org_id, name, area, address, phone, lat, lng, range_km) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [b.id, b.org, b.name, b.area, b.address, b.phone, b.lat ?? null, b.lng ?? null, b.rangeKm ?? 5]);
      for (const [day, h] of Object.entries(b.hours))
        await c.query(`INSERT INTO branch_hours (org_id, branch_id, weekday, open_time, close_time) VALUES ($1,$2,$3,$4,$5)`,
          [b.org, b.id, Number(day), h.open, h.close]);
      for (const area of b.areas ?? [])   // 011: the areas each branch serves (WhatsApp nearest-branch question)
        await c.query(`INSERT INTO branch_areas (org_id, branch_id, area) VALUES ($1,$2,$3)`, [b.org, b.id, area]);
    }

    for (const u of S.USERS) {
      await c.query(`INSERT INTO users (id, email, password_hash, display_name) VALUES ($1,$2,$3,$4)`, [`u-${u.id}`, u.email, hash, u.name ?? u.id]);   // display name (BR-NAMES); ids stay the codes
      // 017: the demo's managers and receptionists may use WhatsApp chats (the owner switches it per person)
      await c.query(`INSERT INTO memberships (id, org_id, user_id, role, active, chat_access) VALUES ($1,$2,$3,$4,$5,$6)`,
        [m(u.id), u.org, `u-${u.id}`, ROLE[u.role], u.active !== false, ["branch_manager", "receptionist"].includes(ROLE[u.role])]);
      if (u.branches !== "all")
        for (const b of u.branches)
          await c.query(`INSERT INTO branch_access (org_id, membership_id, branch_id) VALUES ($1,$2,$3)`, [u.org, m(u.id), b]);
      if (u.role === "stylist")
        await c.query(`INSERT INTO staff (id, org_id, membership_id, display_name) VALUES ($1,$2,$3,$4)`, [u.id, u.org, m(u.id), u.id]);
    }

    for (const s of S.SHIFTS)
      await c.query(`INSERT INTO shifts (org_id, staff_id, branch_id, weekday, start_time, end_time) VALUES ('demo',$1,$2,$3,$4,$5)`,
        [s.stylist, s.branch, s.day, s.start, s.end]);

    for (const s of S.SERVICES)
      await c.query(`INSERT INTO services (id, org_id, name, duration_minutes, buffer_minutes, price, bookable_on_whatsapp, active, audience)
                     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`, [s.id, s.org, s.name, s.minutes, s.buffer, s.price, s.whatsapp, s.active, s.audience ?? "all"]);

    for (const x of S.CUSTOMERS)
      await c.query(`INSERT INTO customers (id, org_id, display_name, phone_e164, created_via, photo_consent, style_note, style_note_by)
                     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [x.id, x.org, x.name, x.phone, x.createdVia, x.photoConsent, x.note?.text ?? null, x.note?.by ?? null]);

    for (const cl of S.CLOSURES)
      await c.query(`INSERT INTO branch_closures (id, org_id, branch_id, name, start_date, end_date, created_by) VALUES ($1,'demo',$2,$3,$4,$5,$6)`,
        [cl.id, cl.branch, cl.label, cl.from, cl.to, m(cl.addedBy)]);
    for (const a of S.ABSENCES)
      await c.query(`INSERT INTO staff_absences (org_id, staff_id, start_date, end_date, reason, created_by) VALUES ('demo',$1,$2,$2,$3,$4)`,
        [a.stylist, a.date, a.reason, m(a.recordedBy)]);

    const svc = Object.fromEntries(S.SERVICES.map((s) => [s.id, s]));
    const org = Object.fromEntries(S.ORGS.map((o) => [o.id, o]));
    // X01 (Other Salon) has no stylist in the PRD seed, and every appointment needs one: it is not loaded.
    const rows = S.APPOINTMENTS.filter((a) => a.stylist).sort((p, q) => (p.replaces ? 1 : 0) - (q.replaces ? 1 : 0));
    for (const a of rows) {
      const start = localToDate(a.date, a.start);
      const end = addMinutes(start, svc[a.service].minutes);
      const block = addMinutes(end, svc[a.service].buffer);
      const cancelledAt = a.cancel ? localToDate(a.cancel.at.slice(0, 10), a.cancel.at.slice(11, 16)) : null;
      const isLate = a.cancel ? a.cancel.by === "customer" && start - cancelledAt < org[a.org].lateWindowHours * 3600000 : null;
      const desk = a.source !== "whatsapp";
      await c.query(
        `INSERT INTO appointments (id, org_id, branch_id, staff_id, customer_id, service_id, start_at, end_at, block_end_at, status,
           source, created_by, price_at_booking, walk_in, cancel_reason, cancelled_at, is_late, rescheduled_from_id, reschedule_reason,
           rating, rating_comment)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)`,
        [a.id, a.org, a.branch, a.stylist, a.customer, a.service, start, end, block, a.state,
         desk ? "front_desk" : "whatsapp", desk ? m(a.createdBy) : null,
         a.price ?? svc[a.service].price, !!a.walkIn,
         a.cancel ? (a.cancel.by === "salon" ? "salon_initiated" : "customer") : null, cancelledAt, isLate,
         a.replaces ?? null, a.moveReason ?? null, a.rating?.stars ?? null, a.rating?.comment ?? null]);
      await c.query(`INSERT INTO appointment_events (org_id, appointment_id, seq, from_status, to_status, actor_membership_id, note, at)
                     VALUES ($1,$2,1,NULL,'booked',$3,'seed',$4)`, [a.org, a.id, desk ? m(a.createdBy) : null, addMinutes(start, -24 * 60)]);
      if (a.state !== "booked")
        await c.query(`INSERT INTO appointment_events (org_id, appointment_id, seq, from_status, to_status, note, at)
                       VALUES ($1,$2,2,'booked',$3,'seed',$4)`, [a.org, a.id, a.state, cancelledAt ?? end]);
    }
    // the seed week's history counts as already seen on the notification bell (NTF-1)
    await c.query("UPDATE memberships SET notifications_seen_event_id = (SELECT coalesce(max(id), 0) FROM appointment_events)");
  });
  if (!quiet) console.log("seed loaded: PRD §30 + S-1 (5 branches) + C-PHONE branch numbers. Demo password: see DEMO_PASSWORD in src/db/seed.js");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  seed().then(() => pool.end()).catch((e) => { console.error("SEED FAILED:", e.message); process.exit(1); });
}

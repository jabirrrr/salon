// Notification sounds, server side (plan Part C): GET /api/notifications also answers `urgent.absences` — stylists marked
// absent TODAY (not withdrawn, not entered by me) who still have bookings to come today at MY branches.
// Demo clock: Sunday 29 Nov 2026, 18:00 IST. Seed: ST1 works at Chrompet (central); ST2 at Anna Nagar (north) and
// Chrompet; A16 = ST2 at Chrompet today 17:00, still "booked" but already started (not counted).
import { freshDb, pool, signIn, post, EMAIL } from "./helpers.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

before(async () => {
  await freshDb();
  // two bookings later today at Chrompet (18:30 IST), fictional customers from the seed
  for (const [id, staff, customer] of [["T31-1", "ST1", "C1"], ["T31-2", "ST2", "C2"]])
    await pool.query(
      `INSERT INTO appointments (id, org_id, branch_id, staff_id, customer_id, service_id, start_at, end_at, block_end_at, status, source, created_by, price_at_booking)
       VALUES ($1, 'demo', 'central', $2, $3, 'haircut', '2026-11-29T18:30:00+05:30', '2026-11-29T19:15:00+05:30', '2026-11-29T19:15:00+05:30',
               'booked', 'front_desk', 'm-R-Central', 400)`, [id, staff, customer]);
});
after(async () => { await pool.end(); });

const urgent = async (email) => {
  const r = await (await signIn(email)).agent.get("/api/notifications");
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(r.body.items), "the bell's items are still there");
  return r.body.urgent.absences;
};
const absent = async (agent, stylist_id, start_date, end_date = start_date) => {
  const r = await post(agent, "/api/absences", { stylist_id, start_date, end_date, reason: "sick" });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.id;
};

test("ALERT-1: ST1 marked absent today by the Chrompet manager → the Chrompet desk and the owner see it with the bookings to move", async () => {
  const bmc = (await signIn(EMAIL.BMC)).agent;
  const id = await absent(bmc, "ST1", "2026-11-29");
  const desk = await urgent(EMAIL.RC);
  const st1 = desk.find((a) => a.stylistId === "ST1");
  assert.ok(st1, "listed for the desk");
  assert.equal(st1.id, String(id));
  assert.equal(st1.stylist, "ST1");
  assert.equal(st1.bookings, 1);
  assert.deepEqual(st1.branchIds, ["central"]);
  assert.equal(st1.from, "2026-11-29");
  assert.equal(JSON.stringify(desk).includes("+91"), false);              // names only, never phone numbers
  assert.ok((await urgent(EMAIL.O1)).some((a) => a.stylistId === "ST1"), "listed for the owner");
});

test("ALERT-1: not for the person who entered it, not for another branch's manager, not for stylists", async () => {
  assert.equal((await urgent(EMAIL.BMC)).some((a) => a.stylistId === "ST1"), false, "BM-Chrompet entered it");
  assert.equal((await urgent(EMAIL.BMN)).some((a) => a.stylistId === "ST1"), false, "ST1 has no bookings at Anna Nagar");
  assert.deepEqual(await urgent(EMAIL.ST1), []);
  assert.deepEqual(await urgent(EMAIL.RE), [], "no branch, nothing");
});

test("ALERT-1: today only — an absence from tomorrow is not listed; a range that covers today is", async () => {
  const owner = (await signIn(EMAIL.O1)).agent;
  const tomorrow = await absent(owner, "ST2", "2026-11-30");
  assert.equal((await urgent(EMAIL.RC)).some((a) => a.stylistId === "ST2"), false);
  assert.equal((await post(owner, `/api/absences/${tomorrow}/withdraw`)).status, 200);
  await absent(owner, "ST2", "2026-11-28", "2026-11-30");
  const st2 = (await urgent(EMAIL.RC)).find((a) => a.stylistId === "ST2");
  assert.ok(st2, "the range covers today");
  assert.equal(st2.bookings, 1, "A16 (17:00) has already started: only the 18:30 booking needs moving");
  assert.deepEqual([st2.from, st2.to], ["2026-11-28", "2026-11-30"]);
});

test("ALERT-1: only my branches — ST2 also works at Anna Nagar, but today's bookings are at Chrompet", async () => {
  assert.equal((await urgent(EMAIL.BMN)).some((a) => a.stylistId === "ST2"), false);
  assert.equal((await urgent(EMAIL.BME)).length, 0);
  assert.ok((await urgent(EMAIL.BMC)).some((a) => a.stylistId === "ST2"), "BM-Chrompet didn't enter this one");
});

test("ALERT-1: withdrawn → gone; all bookings moved or cancelled → gone", async () => {
  const owner = (await signIn(EMAIL.O1)).agent;
  const st2 = (await urgent(EMAIL.RC)).find((a) => a.stylistId === "ST2");
  assert.equal((await post(owner, `/api/absences/${st2.id}/withdraw`)).status, 200);
  assert.equal((await urgent(EMAIL.RC)).some((a) => a.stylistId === "ST2"), false);
  assert.equal((await post(owner, "/api/appointments/T31-1/cancel", { reason: "salon_initiated" })).status, 200);
  assert.equal((await urgent(EMAIL.RC)).some((a) => a.stylistId === "ST1"), false, "nothing left to move for ST1");
});

test("ALERT-2: a moved booking carries its new date and time (the bell checks both for 'today')", async () => {
  const owner = (await signIn(EMAIL.O1)).agent;
  const r = await post(owner, "/api/appointments/B01/reschedule", { stylist_id: "ST1", local_date: "2026-12-02", local_time: "14:00", reason: "salon_initiated" });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const items = (await (await signIn(EMAIL.RC)).agent.get("/api/notifications")).body.items;
  const moved = items.find((i) => i.appointmentId === "B01" && i.kind === "rescheduled");
  assert.ok(moved, "listed as moved");
  assert.deepEqual(moved.movedTo, { date: "2026-12-02", time: "14:00" });
  assert.equal(moved.date, "2026-12-01");
  assert.equal(items.some((i) => i.appointmentId === r.body.new.id), false, "the new booking is not listed twice");
});

// Stylist breaks (decision BRK-1): POST /api/breaks, withdraw, STAFF_ON_BREAK in the booking rules,
// slot search, reschedule, bootstrap visibility, the 90-minute flag and affected bookings.
import { freshDb, pool, signIn, post, EMAIL } from "./helpers.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

before(freshDb);
after(() => pool.end());

// Demo clock: Sunday 29 Nov 2026, 18:00 IST. ST1: Central Tue–Sun 10:00–19:00. ST5: West Tue–Sun 10:00–19:00.
const ST5 = "st5@demo-salon.example";
const brk = (agent, over = {}) => post(agent, "/api/breaks", { branch_id: "central", local_date: "2026-12-02", local_time: "13:00", minutes: 30, ...over });
const book = (agent, over = {}) => post(agent, "/api/appointments", {
  branch_id: "central", stylist_id: "ST1", customer_id: "C1", service_id: "haircut", local_date: "2026-12-03", local_time: "11:00", ...over,
});

test("BRK: a stylist adds a break inside the shift -> 201 with the day's minutes, flag and affected bookings", async () => {
  const { agent } = await signIn(EMAIL.ST1);
  const r = await brk(agent);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.deepEqual(Object.keys(r.body).sort(), ["affected_bookings", "id", "minutes_today", "over_limit"]);
  assert.equal(r.body.minutes_today, 30); assert.equal(r.body.over_limit, false); assert.equal(r.body.affected_bookings, 0);
  const row = (await pool.query("SELECT staff_id, branch_id, created_by, withdrawn_at FROM staff_breaks WHERE id=$1", [r.body.id])).rows[0];
  assert.deepEqual(row, { staff_id: "ST1", branch_id: "central", created_by: "m-ST1", withdrawn_at: null });
});

test("BRK: 15-minute grid and minutes 15..120 in steps of 15, else 400", async () => {
  const { agent } = await signIn(EMAIL.ST1);
  for (const over of [{ local_time: "13:10" }, { minutes: 20 }, { minutes: 0 }, { minutes: 135 }, { minutes: 30.5 }, { minutes: "30" },
    { local_date: "2-12-2026" }, { extra: 1 }]) {
    const r = await brk(agent, { local_date: "2026-12-09", ...over });
    assert.equal(r.status, 400, JSON.stringify(over)); assert.equal(r.body.error, "VALIDATION_FAILED");
  }
});

test("BRK: outside the shift, absent, in the past, overlapping own break", async () => {
  const { agent } = await signIn(EMAIL.ST1);
  const err = async (over) => (await brk(agent, over)).body.error;
  assert.equal(await err({ local_date: "2026-12-09", local_time: "18:45", minutes: 30 }), "STAFF_NOT_ON_SHIFT_AT_BRANCH");   // ends 19:15
  assert.equal(await err({ local_date: "2026-12-09", local_time: "09:30" }), "STAFF_NOT_ON_SHIFT_AT_BRANCH");
  assert.equal(await err({ local_date: "2026-12-07" }), "STAFF_NOT_ON_SHIFT_AT_BRANCH");                                     // Monday: no shift
  await pool.query("INSERT INTO staff_absences (org_id, staff_id, start_date, end_date, reason) VALUES ('demo','ST1','2026-12-10','2026-12-10','training')");
  assert.equal(await err({ local_date: "2026-12-10" }), "STAFF_ABSENT");
  assert.equal(await err({ local_date: "2026-11-29", local_time: "17:00" }), "START_IN_PAST");
  const o = await brk(agent, { local_time: "13:15" });                                                                       // 13:00–13:30 exists
  assert.equal(o.status, 409); assert.equal(o.body.error, "BREAK_OVERLAP");
  assert.equal((await brk(agent, { local_time: "13:30", minutes: 15 })).status, 201);                                        // back-to-back is fine
});

test("BRK: stylists only (O, BM, R 403); not my branch 403; another salon's branch 404", async () => {
  for (const email of [EMAIL.O1, EMAIL.BMC, EMAIL.RC]) assert.equal((await brk((await signIn(email)).agent, { local_date: "2026-12-09" })).status, 403, email);
  const { agent } = await signIn(EMAIL.ST1);
  assert.equal((await brk(agent, { branch_id: "north", local_date: "2026-12-09" })).status, 403);
  assert.equal((await brk(agent, { branch_id: "xmain", local_date: "2026-12-09" })).status, 404);
});

test("BRK: withdraw own break only, and only before it ends", async () => {
  const { agent: st1 } = await signIn(EMAIL.ST1);
  const id = (await brk(st1, { local_date: "2026-12-09", local_time: "15:00" })).body.id;
  assert.equal((await post((await signIn(EMAIL.ST2)).agent, `/api/breaks/${id}/withdraw`)).status, 403);     // another stylist
  assert.equal((await post((await signIn(EMAIL.BMC)).agent, `/api/breaks/${id}/withdraw`)).status, 403);     // desk
  assert.equal((await post(st1, "/api/breaks/nope/withdraw")).status, 404);
  const ok = await post(st1, `/api/breaks/${id}/withdraw`);
  assert.equal(ok.status, 200); assert.deepEqual(ok.body, { ok: true });
  const again = await post(st1, `/api/breaks/${id}/withdraw`);
  assert.equal(again.status, 422); assert.equal(again.body.error, "INVALID_STATE_TRANSITION");
  // a break that already ended (today 12:00–12:30, before the 18:00 clock) can't be withdrawn
  await pool.query(`INSERT INTO staff_breaks (id, org_id, staff_id, branch_id, start_at, end_at, created_by)
    VALUES ('K-PAST','demo','ST1','central','2026-11-29T12:00+05:30','2026-11-29T12:30+05:30','m-ST1')`);
  const past = await post(st1, "/api/breaks/K-PAST/withdraw");
  assert.equal(past.status, 422); assert.equal(past.body.error, "INVALID_STATE_TRANSITION");
  // the withdrawn break frees the time again
  assert.equal((await brk(st1, { local_date: "2026-12-09", local_time: "15:00" })).status, 201);
});

test("BRK: no booking during a break (STAFF_ON_BREAK); back-to-back at both edges is fine", async () => {
  await brk((await signIn(EMAIL.ST1)).agent, { local_date: "2026-12-03", local_time: "14:00", minutes: 30 });   // 14:00–14:30
  const { agent: o } = await signIn(EMAIL.O1);
  const r = await book(o, { local_time: "13:45" });                                                              // 13:45–14:30
  assert.equal(r.status, 409); assert.equal(r.body.error, "STAFF_ON_BREAK");
  assert.equal(r.body.message, "The stylist is on a break at that time.");
  assert.equal((await book(o, { local_time: "14:15", customer_id: "C2" })).body.error, "STAFF_ON_BREAK");
  assert.equal((await book(o, { local_time: "13:15" })).status, 201);                                            // ends 14:00
  assert.equal((await book(o, { local_time: "14:30", customer_id: "C2" })).status, 201);                         // starts 14:30
});

test("BRK: slot search never offers a time inside a break", async () => {
  await brk((await signIn(EMAIL.ST1)).agent, { local_date: "2026-12-04", local_time: "12:00", minutes: 60 });   // 12:00–13:00
  const slots = (await (await signIn(EMAIL.RC)).agent.get("/api/slots?service_id=haircut&branch_id=central&stylist_id=ST1&date=2026-12-04")).body;
  assert.ok(slots.length > 0);
  for (const s of slots) assert.ok(s.end <= "2026-12-04T12:00" || s.start >= "2026-12-04T13:00", JSON.stringify(s));
});

test("BRK: a booking can't be moved into a break; the original stays unchanged", async () => {
  const { agent: o } = await signIn(EMAIL.O1);
  const id = (await book(o, { local_date: "2026-12-04", local_time: "15:00", customer_id: "C3" })).body.id;
  const before = (await pool.query("SELECT * FROM appointments WHERE id=$1", [id])).rows[0];
  const r = await post(o, `/api/appointments/${id}/reschedule`, { stylist_id: "ST1", local_date: "2026-12-04", local_time: "12:15", reason: "customer" });
  assert.equal(r.status, 409); assert.equal(r.body.error, "STAFF_ON_BREAK");
  assert.deepEqual((await pool.query("SELECT * FROM appointments WHERE id=$1", [id])).rows[0], before);
});

test("BRK: bootstrap shows active breaks — stylist own only, owner all, BM / R their branches, R-Empty none", async () => {
  await brk((await signIn(EMAIL.ST2)).agent, { branch_id: "north", local_date: "2026-12-02", local_time: "11:00", minutes: 15 });  // Wed: ST2 at North
  const breaks = async (email) => (await (await signIn(email)).agent.get("/api/bootstrap")).body.breaks;
  const st1 = await breaks(EMAIL.ST1);
  assert.ok(st1.length > 0 && st1.every((b) => b.stylist === "ST1"));
  const first = st1.find((b) => b.date === "2026-12-02" && b.start === "13:00");
  assert.deepEqual(Object.keys(first).sort(), ["branch", "date", "id", "minutes", "start", "stylist"]);
  assert.equal(first.branch, "central"); assert.equal(first.minutes, 30);
  assert.ok((await breaks(EMAIL.ST2)).every((b) => b.stylist === "ST2"));
  const bmn = await breaks(EMAIL.BMN);
  assert.ok(bmn.length > 0 && bmn.every((b) => b.branch === "north"));
  const bmc = await breaks(EMAIL.BMC);
  assert.ok(bmc.length > 0 && bmc.every((b) => b.branch === "central"));
  assert.ok((await breaks(EMAIL.RC)).every((b) => b.branch === "central"));
  assert.deepEqual(await breaks(EMAIL.RE), []);
  const all = await breaks(EMAIL.O1);
  assert.ok(all.some((b) => b.branch === "north") && all.some((b) => b.branch === "central"));
  // withdrawn breaks are not shown
  const withdrawn = (await pool.query("SELECT id FROM staff_breaks WHERE withdrawn_at IS NOT NULL")).rows.map((r) => r.id);
  assert.ok(withdrawn.length > 0 && !all.some((b) => withdrawn.includes(b.id)));
  assert.deepEqual(await breaks(EMAIL.XO), []);
});

test("BRK: over 90 minutes in a day is allowed but flagged; exactly 90 is not", async () => {
  const { agent } = await signIn(ST5);
  const w = (over) => brk(agent, { branch_id: "west", local_date: "2026-12-05", ...over });
  const a = await w({ local_time: "11:00", minutes: 60 });
  assert.deepEqual([a.status, a.body.minutes_today, a.body.over_limit], [201, 60, false]);
  const b = await w({ local_time: "13:00", minutes: 30 });
  assert.deepEqual([b.status, b.body.minutes_today, b.body.over_limit], [201, 90, false]);
  const c = await w({ local_time: "16:00", minutes: 15 });
  assert.deepEqual([c.status, c.body.minutes_today, c.body.over_limit], [201, 105, true]);
});

test("BRK: bookings already in the break time are counted and left unchanged", async () => {
  const { agent: o } = await signIn(EMAIL.O1);
  const id = (await book(o, { branch_id: "west", stylist_id: "ST5", local_date: "2026-12-06", local_time: "11:00" })).body.id;   // 11:00–11:45
  const r = await brk((await signIn(ST5)).agent, { branch_id: "west", local_date: "2026-12-06", local_time: "11:15", minutes: 30 });
  assert.equal(r.status, 201); assert.equal(r.body.affected_bookings, 1);
  assert.equal((await pool.query("SELECT status FROM appointments WHERE id=$1", [id])).rows[0].status, "booked");
});

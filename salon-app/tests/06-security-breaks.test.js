// Security session: STY-1 (a stylist completes their own started booking) and BRK-1 (stylist breaks).
// IDOR across stylists, branches and salons; 404/403 order; access_denied_log; audit actor; validation; races.
// See project-docs/security-review.md, section "Round 2". Demo clock: Sunday 29 Nov 2026, 18:00 IST.
import { freshDb, pool, signIn, post, request, EMAIL } from "./helpers.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const ST3 = "st3@demo-salon.example", ST5 = "st5@demo-salon.example", XST = "stylist@other-salon.example";
const IST = (hhmm) => `2026-11-29T${hhmm}:00+05:30`;

before(async () => {
  await freshDb();
  // Bookings in progress at the demo clock (inserted directly; the rules are tested elsewhere)
  const ins = (id, org, branch, staff, cust, svc, from, to, by) => pool.query(
    `INSERT INTO appointments (id, org_id, branch_id, staff_id, customer_id, service_id, start_at, end_at, block_end_at, status, source, created_by, price_at_booking)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$8,'booked','front_desk',$9,500)`, [id, org, branch, staff, cust, svc, from, to, by]);
  await ins("SEC-A1", "demo", "central", "ST1", "C3", "haircut", IST("17:00"), IST("18:30"), "m-O1");
  await ins("SEC-A3", "demo", "south", "ST3", "C1", "haircut", IST("17:30"), IST("18:30"), "m-O1");
  // A stylist of the OTHER salon (same demo password as the seed), with a booking in progress at its branch
  await pool.query(`INSERT INTO users (id, email, password_hash, display_name) SELECT 'u-XST', $1, password_hash, 'XST' FROM users WHERE id='u-O1'`, [XST]);
  await pool.query(`INSERT INTO memberships (id, org_id, user_id, role) VALUES ('m-XST','other','u-XST','stylist')`);
  await pool.query(`INSERT INTO branch_access (org_id, membership_id, branch_id) VALUES ('other','m-XST','xmain')`);
  await pool.query(`INSERT INTO staff (id, org_id, membership_id, display_name) VALUES ('XST','other','m-XST','XST')`);
  await ins("SEC-XA1", "other", "xmain", "XST", "X-C1", "x-haircut", IST("17:00"), IST("18:30"), "m-X-Owner");
});
after(() => pool.end());

const denied = async (code) => (await pool.query("SELECT count(*)::int n FROM access_denied_log WHERE code=$1", [code])).rows[0].n;
const status = async (id) => (await pool.query("SELECT status FROM appointments WHERE id=$1", [id])).rows[0].status;
const as = async (email) => (await signIn(email)).agent;

// ---------------- STY-1 ----------------

test("STY-SEC-1: desk can't complete before the end; the stylist completes their own started booking; actor is the stylist", async () => {
  const desk = await post(await as(EMAIL.RC), "/api/appointments/SEC-A1/complete");
  assert.equal(desk.status, 422); assert.equal(desk.body.error, "TOO_EARLY_TO_COMPLETE");
  const r = await post(await as(EMAIL.ST1), "/api/appointments/SEC-A1/complete");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await status("SEC-A1"), "completed");
  const ev = (await pool.query("SELECT to_status, actor_membership_id, note FROM appointment_events WHERE appointment_id='SEC-A1' ORDER BY seq DESC LIMIT 1")).rows[0];
  assert.deepEqual(ev, { to_status: "completed", actor_membership_id: "m-ST1", note: "completed by stylist" });
});

test("STY-SEC-2: another stylist's booking -> 403 (same branch) and logged; state is checked only after ownership", async () => {
  const st1 = await as(EMAIL.ST1);
  const d0 = await denied(403);
  assert.equal((await post(st1, "/api/appointments/A16/complete")).status, 403);      // ST2's, booked, started
  assert.equal((await post(st1, "/api/appointments/A12/complete")).status, 403);      // ST2's, already completed: 403, not 409
  assert.equal(await denied(403), d0 + 2);
  assert.equal(await status("A16"), "booked");
});

test("STY-SEC-3: other branch -> 403, other salon -> 404, unknown -> 404, all logged, nothing changes", async () => {
  const st2 = await as(EMAIL.ST2);
  const [d3, d4] = [await denied(403), await denied(404)];
  assert.equal((await post(st2, "/api/appointments/SEC-A3/complete")).status, 403);   // South, ST2 has no access
  assert.equal((await post(st2, "/api/appointments/SEC-XA1/complete")).status, 404);  // other salon
  assert.equal((await post(st2, "/api/appointments/NO-SUCH/complete")).status, 404);
  const xst = await as(XST);
  assert.equal((await post(xst, "/api/appointments/SEC-A3/complete")).status, 404);   // Demo booking seen from the other salon
  assert.equal(await denied(403), d3 + 1);
  assert.equal(await denied(404), d4 + 3);
  assert.equal(await status("SEC-A3"), "booked");
  assert.equal(await status("SEC-XA1"), "booked");
});

test("STY-SEC-4: stylists still can't cancel, no-show or move — not even their own started booking", async () => {
  const st3 = await as(ST3);
  assert.equal((await post(st3, "/api/appointments/SEC-A3/cancel", { reason: "customer" })).status, 403);
  assert.equal((await post(st3, "/api/appointments/SEC-A3/no-show")).status, 403);
  assert.equal((await post(st3, "/api/appointments/SEC-A3/reschedule", { stylist_id: "ST3", local_date: "2026-12-02", local_time: "12:00", reason: "customer" })).status, 403);
  assert.equal((await st3.get("/api/appointments/SEC-A3/history")).status, 403);
  assert.equal(await status("SEC-A3"), "booked");
});

test("STY-SEC-5: two parallel Completes of the same booking -> exactly one 200, one history event", async () => {
  const st3 = await as(ST3);
  const res = await Promise.all([post(st3, "/api/appointments/SEC-A3/complete"), post(st3, "/api/appointments/SEC-A3/complete")]);
  const codes = res.map((r) => r.status).sort();
  assert.deepEqual(codes, [200, 409], codes.join(","));
  const n = (await pool.query("SELECT count(*)::int n FROM appointment_events WHERE appointment_id='SEC-A3' AND to_status='completed'")).rows[0].n;
  assert.equal(n, 1);
});

test("STY-SEC-6: stylist Complete body is ignored safely and errors carry no internals", async () => {
  const r = await post(await as(EMAIL.ST1), "/api/appointments/B01/complete", { status: "completed", staff_id: "ST2" });
  assert.equal(r.status, 422); assert.equal(r.body.error, "TOO_EARLY_TO_COMPLETE");
  assert.doesNotMatch(r.text, /select|constraint|stack|\.js/i);
});

// ---------------- BRK-1 ----------------

const brk = (agent, over = {}) => post(agent, "/api/breaks", { branch_id: "central", local_date: "2026-12-02", local_time: "13:00", minutes: 30, ...over });

test("BRK-SEC-1: only stylists create breaks — desk roles and other salon's owner 403; other salon's branch 404; not my branch 403", async () => {
  const d3 = await denied(403);
  for (const email of [EMAIL.O1, EMAIL.BMC, EMAIL.RC, EMAIL.XO]) assert.equal((await brk(await as(email))).status, 403, email);
  assert.equal(await denied(403), d3 + 4);
  const st1 = await as(EMAIL.ST1);
  assert.equal((await brk(st1, { branch_id: "xmain" })).status, 404);
  assert.equal((await brk(st1, { branch_id: "north" })).status, 403);
  assert.equal((await brk(await as(XST), { branch_id: "central" })).status, 404);
  assert.equal((await pool.query("SELECT count(*)::int n FROM staff_breaks")).rows[0].n, 0);
});

test("BRK-SEC-2: a stylist can't create a break for someone else; strict, bounded input; no 500s", async () => {
  const st1 = await as(EMAIL.ST1);
  const bad = [
    { staff_id: "ST2" }, { stylist_id: "ST2" }, { org_id: "other" }, { minutes: -15 }, { minutes: 1e9 }, { minutes: null },
    { local_date: "2026-02-30" }, { local_date: "2026-12-02T00:00" }, { local_time: "24:00" }, { local_time: "13:00:00" },
    { branch_id: "c".repeat(65) }, { branch_id: ["central"] }, { local_time: "13:05" },
  ];
  for (const over of bad) {
    const r = await brk(st1, over);
    assert.ok(r.status === 400 || r.status === 422, `${JSON.stringify(over)} -> ${r.status}`);
    assert.doesNotMatch(r.text, /stack|\.js|select|constraint/i);
  }
  assert.equal((await pool.query("SELECT count(*)::int n FROM staff_breaks")).rows[0].n, 0);
});

test("BRK-SEC-3: 10 parallel overlapping breaks -> exactly one 201, the rest 409 BREAK_OVERLAP (no constraint names)", async () => {
  const st1 = await as(EMAIL.ST1);
  const res = await Promise.all(Array.from({ length: 10 }, (_, i) => brk(st1, { local_time: i % 2 ? "13:15" : "13:00" })));
  assert.equal(res.filter((r) => r.status === 201).length, 1, res.map((r) => r.status).join(","));
  for (const r of res.filter((x) => x.status !== 201)) {
    assert.equal(r.status, 409); assert.equal(r.body.error, "BREAK_OVERLAP");
    assert.doesNotMatch(r.text, /no_break_overlap|23P01|exclusion/i);
  }
  assert.equal((await pool.query("SELECT count(*)::int n FROM staff_breaks WHERE staff_id='ST1' AND withdrawn_at IS NULL")).rows[0].n, 1);
});

test("BRK-SEC-4: withdraw — other stylist 403, desk 403, other salon 404, unknown 404; owner of the break 200; logged", async () => {
  const id = (await pool.query("SELECT id FROM staff_breaks WHERE staff_id='ST1' AND withdrawn_at IS NULL")).rows[0].id;
  const [d3, d4] = [await denied(403), await denied(404)];
  assert.equal((await post(await as(EMAIL.ST2), `/api/breaks/${id}/withdraw`)).status, 403);
  assert.equal((await post(await as(EMAIL.BMC), `/api/breaks/${id}/withdraw`)).status, 403);
  assert.equal((await post(await as(EMAIL.O1), `/api/breaks/${id}/withdraw`)).status, 403);
  assert.equal((await post(await as(XST), `/api/breaks/${id}/withdraw`)).status, 404);
  assert.equal((await post(await as(EMAIL.ST1), "/api/breaks/NO-SUCH/withdraw")).status, 404);
  assert.equal(await denied(403), d3 + 3);
  assert.equal(await denied(404), d4 + 2);
  assert.equal((await pool.query("SELECT withdrawn_at FROM staff_breaks WHERE id=$1", [id])).rows[0].withdrawn_at, null);
  assert.equal((await post(await as(EMAIL.ST1), `/api/breaks/${id}/withdraw`)).status, 200);
});

test("BRK-SEC-5: who sees which breaks in bootstrap — no other stylist's, no other branch's, no other salon's", async () => {
  await brk(await as(EMAIL.ST1), { local_time: "15:00" });                                                    // Central
  await brk(await as(EMAIL.ST2), { branch_id: "north", local_time: "11:00", minutes: 15 });                   // North (Wed)
  const breaks = async (email) => (await (await as(email)).get("/api/bootstrap")).body.breaks;
  assert.ok((await breaks(EMAIL.ST1)).every((b) => b.stylist === "ST1"));
  assert.ok((await breaks(EMAIL.ST2)).every((b) => b.stylist === "ST2"));
  assert.deepEqual(await breaks(ST5), []);
  assert.deepEqual(await breaks(EMAIL.RE), []);
  assert.deepEqual(await breaks(EMAIL.XO), []);
  assert.deepEqual(await breaks(XST), []);
  assert.ok((await breaks(EMAIL.BMN)).every((b) => b.branch === "north"));
  assert.ok((await breaks(EMAIL.RC)).every((b) => b.branch === "central"));
  for (const b of await breaks(EMAIL.O1)) assert.deepEqual(Object.keys(b).sort(), ["branch", "date", "id", "minutes", "start", "stylist"]);
});

test("BRK-SEC-6: stylists can't use slot search to see other stylists' free/busy times", async () => {
  assert.equal((await (await as(EMAIL.ST1)).get("/api/slots?service_id=haircut&branch_id=central&date=2026-12-02")).status, 403);
  assert.equal((await request().get("/api/slots?service_id=haircut")).status, 401);
});

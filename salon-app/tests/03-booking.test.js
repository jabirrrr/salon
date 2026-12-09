// Milestones 3–5 (today's scope) — booking rules (AC-01), concurrency (AC-02), states (AC-04, AC-05),
// Needs action data (AC-06), one customer per phone (AC-09), weekly summary (AC-07), branch-manager rules (R-1).
import { freshDb, pool, signIn, post, EMAIL } from "./helpers.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

before(freshDb);
after(() => pool.end());

// Demo clock: Sunday 29 Nov 2026, 18:00 IST.
const book = (agent, over = {}) => post(agent, "/api/appointments", {
  branch_id: "central", stylist_id: "ST1", customer_id: "C1", service_id: "haircut", local_date: "2026-12-02", local_time: "11:00", ...over,
});

test("AC-01: each rule refuses with its exact name and saves nothing", async () => {
  const { agent } = await signIn(EMAIL.O1);
  const count = async () => (await pool.query("SELECT count(*)::int n FROM appointments")).rows[0].n;
  const n0 = await count();
  const cases = [
    [{ local_date: "2026-11-29", local_time: "17:45" }, "START_IN_PAST"],
    [{ local_time: "11:10" }, "VALIDATION_FAILED"],                                        // 15-minute grid
    [{ local_date: "2026-12-01" }, "BRANCH_CLOSED"],                                        // Diwali (test label)
    [{ branch_id: "south", stylist_id: "ST3", service_id: "colour", local_date: "2026-12-02", local_time: "19:30" }, "OUTSIDE_BRANCH_HOURS"],
    [{ local_date: "2026-12-04" }, "STAFF_ABSENT"],                                         // added below
    [{ stylist_id: "ST2", local_date: "2026-12-02" }, "STAFF_NOT_ON_SHIFT_AT_BRANCH"],      // ST2 is at North on Wednesdays
  ];
  await pool.query("INSERT INTO staff_absences (org_id, staff_id, start_date, end_date, reason) VALUES ('demo','ST1','2026-12-04','2026-12-04','training')");
  for (const [over, name] of cases) {
    const r = await book(agent, over);
    assert.equal(r.body.error, name, JSON.stringify(over));
  }
  assert.equal(await count(), n0);
});

test("Booking works, ends exactly at closing are fine, and a clash is refused", async () => {
  const { agent } = await signIn(EMAIL.RC);
  assert.equal((await book(agent)).status, 201);
  const clash = await book(agent, { customer_id: "C2", local_time: "11:30" });
  assert.equal(clash.status, 409); assert.equal(clash.body.error, "STAFF_CONFLICT");
  const { agent: o } = await signIn(EMAIL.O1);
  assert.equal((await book(o, { branch_id: "south", stylist_id: "ST3", service_id: "colour", local_time: "19:00", customer_id: "C2" })).status, 201);
});

test("OQ-19: one customer cannot be in two chairs (CUSTOMER_CONFLICT)", async () => {
  const { agent } = await signIn(EMAIL.O1);
  const r = await book(agent, { branch_id: "north", stylist_id: "ST2", local_time: "11:15" });   // Asha is with ST1 at Central 11:00–11:45
  assert.equal(r.body.error, "CUSTOMER_CONFLICT");
});

test("AC-02: 10 parallel requests for one slot -> exactly 1 success", async () => {
  const { agent } = await signIn(EMAIL.BMC);
  const customers = ["C1", "C2", "C3"];
  const results = await Promise.all(Array.from({ length: 10 }, (_, i) =>
    book(agent, { local_date: "2026-12-03", local_time: "15:00", customer_id: customers[i % 3] })));
  assert.equal(results.filter((r) => r.status === 201).length, 1, results.map((r) => r.status).join(","));
  const overlaps = (await pool.query(`SELECT count(*)::int n FROM appointments a JOIN appointments b ON a.staff_id=b.staff_id AND a.id<b.id
     AND a.status IN ('booked','completed') AND b.status IN ('booked','completed') AND tstzrange(a.start_at,a.block_end_at,'[)') && tstzrange(b.start_at,b.block_end_at,'[)')`)).rows[0].n;
  assert.equal(overlaps, 0);
});

test("Stylists and other branches cannot book (403); other salon gets 404", async () => {
  assert.equal((await book((await signIn(EMAIL.ST1)).agent)).status, 403);
  assert.equal((await book((await signIn(EMAIL.BMN)).agent)).status, 403);
  assert.equal((await book((await signIn(EMAIL.XO)).agent)).status, 404);
});

test("AC-04: cancel (late flag), no-show and complete follow the state rules and write history", async () => {
  const { agent } = await signIn(EMAIL.O1);
  const id = (await book(agent, { local_date: "2026-11-30", branch_id: "south", stylist_id: "ST3", local_time: "11:00", customer_id: "C2" })).body.id;
  const c = await post(agent, `/api/appointments/${id}/cancel`, { reason: "customer" });
  assert.equal(c.status, 200); assert.equal(c.body.is_late, true);                       // 17 h before → late (24 h window)
  assert.equal((await post(agent, `/api/appointments/${id}/cancel`, { reason: "customer" })).body.error, "INVALID_STATE_TRANSITION");
  const hist = (await agent.get(`/api/appointments/${id}/history`)).body;
  assert.deepEqual(hist.map((h) => h.to_status), ["booked", "cancelled"]);
  // A16: Sun 29 Nov 17:00–17:45 (booked) — started and ended before 18:00
  assert.equal((await post(agent, "/api/appointments/A16/complete")).body.status, "completed");
  const fut = (await book(agent, { local_date: "2026-12-02", local_time: "14:00", customer_id: "C3" })).body.id;
  assert.equal((await post(agent, `/api/appointments/${fut}/no-show`)).body.error, "TOO_EARLY_FOR_NO_SHOW");
  assert.equal((await post(agent, `/api/appointments/${fut}/complete`)).body.error, "TOO_EARLY_TO_COMPLETE");
  assert.equal((await post(agent, `/api/appointments/${fut}/cancel`, { reason: "salon_initiated" })).body.is_late, false);
});

test("AC-05: reschedule is all-or-nothing; a failed move leaves the original unchanged", async () => {
  const { agent } = await signIn(EMAIL.O1);
  const id = (await book(agent, { local_date: "2026-12-05", local_time: "12:00", customer_id: "C3" })).body.id;
  const ok = await post(agent, `/api/appointments/${id}/reschedule`, { stylist_id: "ST1", local_date: "2026-12-05", local_time: "12:15", reason: "customer" });
  assert.equal(ok.status, 201); assert.equal(ok.body.new.rescheduled_from_id, id);
  const newId = ok.body.new.id;
  const before = (await pool.query("SELECT * FROM appointments WHERE id=$1", [newId])).rows[0];
  const bad = await post(agent, `/api/appointments/${newId}/reschedule`, { stylist_id: "ST1", local_date: "2026-12-01", local_time: "12:00", reason: "customer" });
  assert.equal(bad.body.error, "BRANCH_CLOSED");
  const afterRow = (await pool.query("SELECT * FROM appointments WHERE id=$1", [newId])).rows[0];
  assert.deepEqual(afterRow, before);
  assert.equal((await post(agent, `/api/appointments/${newId}/reschedule`, { stylist_id: "ST4", local_date: "2026-12-05", local_time: "13:00", reason: "salon_initiated" })).body.error, "STAFF_NOT_ASSIGNED_TO_BRANCH");
  assert.equal((await post(agent, "/api/appointments/A15/reschedule", { stylist_id: "ST1", local_date: "2026-12-05", local_time: "16:00", reason: "customer" })).body.error, "INVALID_STATE_TRANSITION");
});

test("AC-09: one customer per phone in a salon (DUPLICATE_PHONE); fake numbers only", async () => {
  const { agent } = await signIn(EMAIL.RC);
  const dup = await post(agent, "/api/customers", { display_name: "Someone", phone: "90000 00003", gender: "men" });
  assert.equal(dup.body.error, "DUPLICATE_PHONE"); assert.equal(dup.body.details.existing_customer_id, "C3");
  assert.equal((await post(agent, "/api/customers", { display_name: "Meena", phone: "+91 90000-00020", gender: "men" })).status, 201);
  assert.equal((await post(agent, "/api/customers", { display_name: "Real?", phone: "98765 43210", gender: "men" })).body.error, "VALIDATION_FAILED");
});

test("AC-06 + R-1: a branch manager adds a closure at their own branch only; affected bookings are counted, none changed", async () => {
  const { agent } = await signIn(EMAIL.BMC);
  const bookedBefore = (await pool.query("SELECT count(*)::int n FROM appointments WHERE status='booked'")).rows[0].n;
  const r = await post(agent, "/api/branches/central/closures", { name: "Staff training (test label)", start_date: "2026-12-02", end_date: "2026-12-02" });
  assert.equal(r.status, 201); assert.ok(r.body.affected_bookings >= 1);
  assert.equal((await pool.query("SELECT count(*)::int n FROM appointments WHERE status='booked'")).rows[0].n, bookedBefore);
  assert.equal((await post(agent, "/api/branches/north/closures", { name: "x", start_date: "2026-12-02", end_date: "2026-12-02" })).status, 403);
});

test("R-1a: a branch manager can record an absence for a shared stylist; other branches' bookings are reported", async () => {
  const { agent: o } = await signIn(EMAIL.O1);
  await book(o, { stylist_id: "ST2", local_date: "2026-12-04", local_time: "12:00", customer_id: "C1" });   // Friday: ST2 at Central
  const { agent } = await signIn(EMAIL.BMN);
  const r = await post(agent, "/api/absences", { stylist_id: "ST2", start_date: "2026-12-04", end_date: "2026-12-04", reason: "sick" });
  assert.equal(r.status, 201);
  assert.ok(r.body.affected_bookings.some((x) => x.branch_id === "central" && x.n >= 1));
});

test("AC-07: weekly summary from the database equals PRD §30.8", async () => {
  const { agent } = await signIn(EMAIL.O1);
  const s = (await agent.get("/api/summary/weekly?week_start=2026-11-23")).body.branches;
  const byId = Object.fromEntries(s.map((b) => [b.branch_id, b]));
  const pick = (b) => [b.still_booked, b.completed, b.cancelled_late, b.cancelled_not_late, b.cancelled_salon, b.no_show, b.rescheduled, b.total, b.desk, b.whatsapp, b.booked_value_not_collected];
  // A16 was marked completed in an earlier test (17:00, ended before 18:00): still_booked 1 -> 0, completed 6 -> 7
  assert.deepEqual(pick(byId.central), [0, 7, 2, 1, 2, 1, 3, 16, 13, 3, 4200]);
  assert.deepEqual(pick(byId.north), [0, 3, 0, 0, 0, 1, 0, 4, 2, 2, 1200]);
  assert.deepEqual(pick(byId.south), [0, 1, 0, 0, 0, 0, 0, 1, 1, 0, 400]);
  assert.equal((await (await signIn(EMAIL.RC)).agent.get("/api/summary/weekly?week_start=2026-11-23")).status, 403);
});

test("AC-10: 'revenue' appears in no API field", async () => {
  const { agent } = await signIn(EMAIL.O1);
  const text = JSON.stringify((await agent.get("/api/bootstrap")).body) + JSON.stringify((await agent.get("/api/summary/weekly?week_start=2026-11-23")).body);
  assert.ok(!/revenue/i.test(text));
});

test("Slot search (PRD §9.5): up to 20 free starts, each passes the booking rules; free/busy only", async () => {
  const { agent } = await signIn(EMAIL.RC);
  const r = await agent.get("/api/slots?service_id=haircut&branch_id=central&date=2026-12-05");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.length > 0 && r.body.length <= 20, String(r.body.length));
  for (const s of r.body) {
    assert.deepEqual(Object.keys(s).sort(), ["address", "branch", "end", "map_url", "start", "stylist"]);
    assert.equal(s.branch.id, "central");
    assert.ok(!/phone|customer|price/i.test(JSON.stringify(s)));
  }
  const starts = r.body.map((s) => s.start);
  assert.deepEqual([...starts].sort(), starts);                                   // earliest first
  // No slot overlaps a booking the stylist already has (with buffer)
  const clashes = (await pool.query(
    `SELECT count(*)::int n FROM appointments a, jsonb_to_recordset($1::jsonb) AS s(stylist jsonb, start text, "end" text)
      WHERE a.staff_id = s.stylist->>'id' AND a.status IN ('booked','completed')
        AND tstzrange(a.start_at, a.block_end_at, '[)') && tstzrange((s.start || '+05:30')::timestamptz, (s."end" || '+05:30')::timestamptz, '[)')`,
    [JSON.stringify(r.body)])).rows[0].n;
  assert.equal(clashes, 0);
  // The rules really accept every listed slot: the desk books one of them for a new customer -> 201
  const cust = (await post(agent, "/api/customers", { display_name: "Nila", phone: "+91 90000-00021", gender: "men" })).body.id;
  const pick = r.body[r.body.length - 1];
  const booked = await post(agent, "/api/appointments", {
    branch_id: pick.branch.id, stylist_id: pick.stylist.id, customer_id: cust, service_id: "haircut",
    local_date: pick.start.slice(0, 10), local_time: pick.start.slice(11, 16),
  });
  assert.equal(booked.status, 201, JSON.stringify(booked.body));
  const again = (await agent.get("/api/slots?service_id=haircut&branch_id=central&date=2026-12-05")).body;
  assert.ok(!again.some((s) => s.start === pick.start && s.stylist.id === pick.stylist.id));   // now busy, no longer offered
});

test("Slot search: closed day, past day and no branch give an empty list", async () => {
  const { agent } = await signIn(EMAIL.O1);
  assert.deepEqual((await agent.get("/api/slots?service_id=haircut&branch_id=central&date=2026-12-01")).body, []);   // closure
  assert.deepEqual((await agent.get("/api/slots?service_id=haircut&date=2026-11-01")).body, []);                     // past
  assert.deepEqual((await (await signIn(EMAIL.RE)).agent.get("/api/slots?service_id=haircut")).body, []);           // no branches
  // owner without branch_id: only their own salon's branches
  const all = (await agent.get("/api/slots?service_id=haircut&date=2026-12-05")).body;
  assert.ok(all.length > 0 && all.every((s) => ["north", "central", "south", "east", "west"].includes(s.branch.id)));
});

test("Slot search access: stylist 403, other branch 403, other salon 404, bad input 400", async () => {
  assert.equal((await (await signIn(EMAIL.ST1)).agent.get("/api/slots?service_id=haircut")).status, 403);
  const { agent: rc } = await signIn(EMAIL.RC);
  assert.equal((await rc.get("/api/slots?service_id=haircut&branch_id=north")).status, 403);
  assert.equal((await rc.get("/api/slots?service_id=nope")).status, 404);
  assert.equal((await rc.get("/api/slots?service_id=haircut&date=2-12-2026")).status, 400);
  assert.equal((await rc.get("/api/slots")).status, 400);
  const { agent: xo } = await signIn(EMAIL.XO);
  assert.equal((await xo.get("/api/slots?service_id=haircut&branch_id=central")).status, 404);
});

test("Customer lookup (API contracts §2.4): found / not found by exact phone; stylist 403; non-fake 400", async () => {
  const { agent } = await signIn(EMAIL.BMN);
  const found = await post(agent, "/api/customers/lookup", { phone: "90000 00003" });       // any common format
  assert.equal(found.status, 200);
  assert.deepEqual(found.body, { found: true, customer: { id: "C3", display_name: "Karthik", phone: "+919000000003" } });
  assert.deepEqual((await post(agent, "/api/customers/lookup", { phone: "+91-90000-00099" })).body, { found: false });
  assert.equal((await post(agent, "/api/customers/lookup", { phone: "98765 43210" })).status, 400);       // not a fake number
  assert.equal((await post(agent, "/api/customers/lookup", { phone: "123" })).status, 400);
  assert.equal((await post((await signIn(EMAIL.ST1)).agent, "/api/customers/lookup", { phone: "90000 00003" })).status, 403);
  assert.deepEqual((await post((await signIn(EMAIL.XO)).agent, "/api/customers/lookup", { phone: "90000 00003" })).body, { found: false }); // other salon
});

test("A customer added at a branch stays on that branch's screens (migration 002), and only there", async () => {
  const ids = async (email) => (await (await signIn(email)).agent.get("/api/bootstrap")).body.customers.map((c) => c.id);
  const st1Before = (await ids(EMAIL.ST1)).sort();
  const { agent: bmc } = await signIn(EMAIL.BMC);
  const made = await post(bmc, "/api/customers", { display_name: "Devi", phone: "90000 00022", gender: "men", branch_id: "central" });
  assert.equal(made.status, 201, JSON.stringify(made.body));
  const id = made.body.id;
  assert.ok((await ids(EMAIL.BMC)).includes(id));
  assert.ok((await ids(EMAIL.RC)).includes(id));
  assert.ok(!(await ids(EMAIL.BMN)).includes(id));
  assert.ok(!(await ids(EMAIL.RE)).includes(id));
  assert.deepEqual((await ids(EMAIL.ST1)).sort(), st1Before);                                    // stylist unchanged
  const { agent: bmn } = await signIn(EMAIL.BMN);
  assert.deepEqual((await post(bmn, "/api/customers/lookup", { phone: "90000 00022" })).body,
    { found: true, customer: { id, display_name: "Devi", phone: "+919000000022" } });            // still findable by phone
  // branch access check: another branch 403, another salon's branch 404 — nothing saved
  assert.equal((await post(bmc, "/api/customers", { display_name: "X", phone: "90000 00023", gender: "men", branch_id: "north" })).status, 403);
  assert.equal((await post(bmc, "/api/customers", { display_name: "X", phone: "90000 00023", gender: "men", branch_id: "xmain" })).status, 404);
  assert.equal((await pool.query("SELECT count(*)::int n FROM customers WHERE phone_e164='+919000000023'")).rows[0].n, 0);
  // no branch_id: a single-branch caller's branch is stored; the owner (all branches) stores none
  const rc = await post((await signIn(EMAIL.RC)).agent, "/api/customers", { display_name: "Gita", phone: "90000 00023", gender: "men" });
  assert.equal(rc.status, 201);
  assert.equal((await pool.query("SELECT created_branch_id FROM customers WHERE id=$1", [rc.body.id])).rows[0].created_branch_id, "central");
  const ow = await post((await signIn(EMAIL.O1)).agent, "/api/customers", { display_name: "Hari", phone: "90000 00024", gender: "men" });
  assert.equal((await pool.query("SELECT created_branch_id FROM customers WHERE id=$1", [ow.body.id])).rows[0].created_branch_id, null);
});

// Last in this file: it adds a completed booking in the reference week (AC-07 above must not see it).
test("STY-1: a stylist completes their OWN booking once it has started; not before; never someone else's", async () => {
  // ST1 at Central, Sun 29 Nov 17:30-18:15: started, not ended at the demo clock (18:00)
  await pool.query(`INSERT INTO appointments (id, org_id, branch_id, staff_id, customer_id, service_id, start_at, end_at, block_end_at,
      status, source, created_by, price_at_booking) VALUES ('T-STY', 'demo', 'central', 'ST1', 'C1', 'haircut',
      '2026-11-29T17:30+05:30', '2026-11-29T18:15+05:30', '2026-11-29T18:15+05:30', 'booked', 'front_desk', 'm-R-Central', 400)`);
  const { agent: o } = await signIn(EMAIL.O1);
  assert.equal((await post(o, "/api/appointments/T-STY/complete")).body.error, "TOO_EARLY_TO_COMPLETE");   // desk: only after the end
  const { agent: st2 } = await signIn(EMAIL.ST2);
  assert.equal((await post(st2, "/api/appointments/T-STY/complete")).status, 403);                          // another stylist's
  const { agent: st1 } = await signIn(EMAIL.ST1);
  const early = await post(st1, "/api/appointments/B01/complete");                                          // own, starts 1 Dec
  assert.equal(early.status, 422); assert.equal(early.body.error, "TOO_EARLY_TO_COMPLETE");
  for (const [action, body] of [["cancel", { reason: "customer" }], ["no-show", {}],
    ["reschedule", { stylist_id: "ST1", local_date: "2026-12-02", local_time: "16:00", reason: "customer" }]])
    assert.equal((await post(st1, `/api/appointments/B01/${action}`, body)).status, 403, action);           // still desk-only
  const ok = await post(st1, "/api/appointments/T-STY/complete");
  assert.equal(ok.status, 200); assert.equal(ok.body.status, "completed");
  const ev = (await pool.query("SELECT actor_membership_id, note FROM appointment_events WHERE appointment_id='T-STY' AND to_status='completed'")).rows[0];
  assert.deepEqual(ev, { actor_membership_id: "m-ST1", note: "completed by stylist" });
});

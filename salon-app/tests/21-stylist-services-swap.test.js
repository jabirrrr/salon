// SWAP-1: which services a stylist does, and swapping the stylist of a booking (same time, same branch).
// Seed: Fri 4 Dec 2026 = ST1 and ST2 both on shift at Central 10:00–19:00. Services: haircut (45 min), colour (120 min).
import { freshDb, pool, signIn, post, put, EMAIL } from "./helpers.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

before(async () => { await freshDb(); });
after(async () => { await pool.end(); });

const book = (agent, stylist, customer, service, time) => post(agent, "/api/appointments",
  { branch_id: "central", stylist_id: stylist, customer_id: customer, service_id: service, local_date: "2026-12-04", local_time: time });
const swapTo = (agent, id, stylist, time) => post(agent, `/api/appointments/${id}/reschedule`,
  { stylist_id: stylist, local_date: "2026-12-04", local_time: time, reason: "salon_initiated", note: "Stylist swap test" });

test("SWAP-1: with no list a stylist does every service; the owner can limit ST1 to haircuts (shown in bootstrap)", async () => {
  const owner = (await signIn(EMAIL.O1)).agent;
  const r = await put(owner, "/api/staff/ST1", { service_ids: ["haircut"] });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const boot = (await owner.get("/api/bootstrap")).body;
  assert.deepEqual(boot.staffServices.filter((x) => x.stylist === "ST1"), [{ stylist: "ST1", service: "haircut" }]);
  assert.equal(boot.staffServices.some((x) => x.stylist === "ST2"), false);
});

test("SWAP-1: the free-times search (desk and WhatsApp) skips a stylist who doesn't do the service", async () => {
  const desk = (await signIn(EMAIL.RC)).agent;
  const colour = (await desk.get("/api/slots?service_id=colour&branch_id=central&date=2026-12-04")).body;
  assert.ok(colour.length > 0, "some colour times exist");
  assert.equal(colour.some((s) => s.stylist.id === "ST1"), false, JSON.stringify(colour.map((s) => s.stylist)));
  const cut = (await desk.get("/api/slots?service_id=haircut&branch_id=central&date=2026-12-04")).body;
  assert.ok(cut.some((s) => s.stylist.id === "ST1"), "ST1 still offered for haircuts");
});

test("SWAP-1: a booking for a service the stylist doesn't do is refused with STYLIST_CANNOT_DO_SERVICE (422)", async () => {
  const desk = (await signIn(EMAIL.RC)).agent;
  const r = await book(desk, "ST1", "C1", "colour", "11:00");
  assert.equal(r.status, 422, JSON.stringify(r.body));
  assert.equal(r.body.error, "STYLIST_CANNOT_DO_SERVICE");
});

test("SWAP-1: swapping to a stylist who doesn't do the service is refused; to one who does, it works at the same time", async () => {
  const desk = (await signIn(EMAIL.RC)).agent;
  const colour = await book(desk, "ST2", "C1", "colour", "11:00");
  assert.equal(colour.status, 201, JSON.stringify(colour.body));
  const bad = await swapTo(desk, colour.body.id, "ST1", "11:00");
  assert.equal(bad.status, 422);
  assert.equal(bad.body.error, "STYLIST_CANNOT_DO_SERVICE");
  // nothing changed: the colour booking is still booked with ST2
  assert.equal((await pool.query("SELECT status, staff_id FROM appointments WHERE id=$1", [colour.body.id])).rows[0].staff_id, "ST2");

  const cut = await book(desk, "ST2", "C2", "haircut", "14:00");
  assert.equal(cut.status, 201, JSON.stringify(cut.body));
  const ok = await swapTo(desk, cut.body.id, "ST1", "14:00");
  assert.equal(ok.status, 201, JSON.stringify(ok.body));
  const after = (await pool.query("SELECT staff_id, status, rescheduled_from_id FROM appointments WHERE id=$1", [ok.body.new.id])).rows[0];
  assert.deepEqual(after, { staff_id: "ST1", status: "booked", rescheduled_from_id: cut.body.id });
});

test("SWAP-1: only the owner sets a stylist's services for now (receptionist 403); [] means every service again", async () => {
  const desk = (await signIn(EMAIL.RC)).agent;
  assert.equal((await put(desk, "/api/staff/ST1", { service_ids: [] })).status, 403);
  const owner = (await signIn(EMAIL.O1)).agent;
  assert.equal((await put(owner, "/api/staff/ST1", { service_ids: [] })).status, 200);
  assert.equal((await pool.query("SELECT count(*)::int n FROM staff_services WHERE staff_id='ST1'")).rows[0].n, 0);
  assert.equal((await put(owner, "/api/staff/ST1", { service_ids: ["no-such-service"] })).status, 400);
});

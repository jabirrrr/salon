// Owner edits services (SVC-1) and staff (STF-1). Fake data only. Demo clock: Sunday 29 Nov 2026, 18:00 IST.
// Seed facts used: one owner (O1). ST1 works at Central Tue–Sun 10:00–19:00; B01 is ST1's future Central booking.
// Central is closed 30 Nov – 1 Dec (CL1), so the Needs-action test books its own example on Wed 9 Dec. ST2 works at North (Tue–Thu) and Central (Fri–Sun). ST3: South, every day 11–21.
// "haircut" ("Haircut – Men") is 45 min, 400. The other salon has its own "Haircut" (x-haircut) and branch "xmain".
import { freshDb, pool, signIn, post, put, request, EMAIL, ORIGIN } from "./helpers.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { needsAction } from "../client/src/lib/rules.js";
import { bookViaWhatsapp } from "../src/services/whatsapp-booking.js";
import { editStaff } from "../src/services/admin.js";
import { loadContext } from "../src/services/context.js";

before(freshDb);
after(() => pool.end());

const ST3 = "st3@demo-salon.example";
const O2 = "owner2@demo-salon.example";
const owner = async () => (await signIn(EMAIL.O1)).agent;
const shiftsOf = async (staffId) => (await pool.query(
  "SELECT branch_id, weekday, to_char(start_time,'HH24:MI') s, to_char(end_time,'HH24:MI') e FROM shifts WHERE staff_id=$1 ORDER BY weekday, start_time, branch_id", [staffId])).rows;
const accessOf = async (m) => (await pool.query("SELECT branch_id FROM branch_access WHERE membership_id=$1 ORDER BY branch_id", [m])).rows.map((r) => r.branch_id);
const changes = async () => (await pool.query("SELECT * FROM admin_changes ORDER BY id")).rows;
const denied = async () => (await pool.query("SELECT count(*)::int n FROM access_denied_log")).rows[0].n;
const book = (agent, over = {}) => post(agent, "/api/appointments", {
  branch_id: "central", stylist_id: "ST1", customer_id: "C1", service_id: "haircut", local_date: "2026-12-02", local_time: "11:00", ...over,
});
const ST1_WEEK = [2, 3, 4, 5, 6, 7].map((d) => ({ branch_id: "central", weekday: d, start: "10:00", end: "19:00" }));

test("ADMIN: role matrix — owner ok; BM at another branch, receptionist, stylist 403 (logged); other salon 404; not signed in 401", async () => {
  const o = await owner();
  assert.equal((await post(o, "/api/services", { name: "Kids cut", duration_minutes: 15, buffer_minutes: 0, price: 150 })).status, 201);
  assert.equal((await put(o, "/api/services/haircut", { bookable_on_whatsapp: true })).status, 200);
  assert.equal((await put(o, "/api/staff/ST3", { active: true })).status, 200);
  assert.equal((await o.get("/api/changes?entity=service&id=haircut")).status, 200);
  // BM-2: a branch manager now has owner rights at their own branch (tests/22); at another branch they are refused
  {
    const { agent } = await signIn(EMAIL.BMN);   // North's manager, ST1 works only at Central
    const before = await denied();
    assert.equal((await post(agent, "/api/services", { name: "Nope", duration_minutes: 15, buffer_minutes: 0, price: 1, branch_id: "central" })).status, 403);
    assert.equal((await put(agent, "/api/services/haircut", { price: 1 })).status, 403);   // salon-wide: owner only
    assert.equal((await put(agent, "/api/staff/ST1", { active: false })).status, 403);
    assert.equal((await agent.get("/api/changes?entity=staff&id=ST1")).status, 403);
    assert.equal(await denied(), before + 4);
  }
  for (const email of [EMAIL.RC, EMAIL.ST1]) {
    const { agent } = await signIn(email);
    const before = await denied();
    assert.equal((await post(agent, "/api/services", { name: "Nope", duration_minutes: 15, buffer_minutes: 0, price: 1 })).status, 403, email);
    assert.equal((await put(agent, "/api/services/haircut", { price: 1 })).status, 403, email);
    assert.equal((await put(agent, "/api/staff/ST1", { active: false })).status, 403, email);
    assert.equal((await agent.get("/api/changes?entity=staff&id=ST1")).status, 403, email);
    assert.equal(await denied(), before + 4, email);                                     // every refusal logged
  }
  const x = (await signIn(EMAIL.XO)).agent;
  const before = await denied();
  assert.equal((await put(x, "/api/services/haircut", { price: 1 })).status, 404);
  assert.equal((await put(x, "/api/staff/ST1", { active: false })).status, 404);
  assert.equal((await put(x, "/api/staff/m-O1", { active: false })).status, 404);
  assert.equal(await denied(), before + 3);
  assert.deepEqual((await x.get("/api/changes?entity=service&id=haircut")).body, []); // the other salon sees none of ours
  assert.equal((await request().post("/api/services").set("Origin", ORIGIN).send({ name: "A", duration_minutes: 15, buffer_minutes: 0, price: 1 })).status, 401);
  assert.equal((await request().put("/api/staff/ST1").set("Origin", ORIGIN).send({ active: false })).status, 401);
  assert.equal((await request().put("/api/services/haircut").set("Origin", ORIGIN).send({ price: 1 })).status, 401);
  const h = (await pool.query("SELECT price, active FROM services WHERE id='haircut'")).rows[0];
  assert.deepEqual(h, { price: 400, active: true });                                   // nothing changed by a refusal
  assert.equal((await pool.query("SELECT active FROM memberships WHERE id='m-ST1'")).rows[0].active, true);
});

test("ADMIN: service validation (strict) and duplicate names -> 409 in our error shape", async () => {
  const o = await owner();
  const ok = { name: "Hair spa", duration_minutes: 60, buffer_minutes: 15, price: 900 };
  for (const bad of [{}, { ...ok, name: "" }, { ...ok, name: "x".repeat(61) }, { ...ok, duration_minutes: 4 }, { ...ok, duration_minutes: 601 },
    { ...ok, duration_minutes: 30.5 }, { ...ok, buffer_minutes: -1 }, { ...ok, buffer_minutes: 61 }, { ...ok, price: -1 }, { ...ok, price: 10.123 },
    { ...ok, price: "900" }, { ...ok, active: false }, { ...ok, org_id: "other" }, { name: "Only name" }]) {
    const r = await post(o, "/api/services", bad);
    assert.equal(r.status, 400, JSON.stringify(bad)); assert.equal(r.body.error, "VALIDATION_FAILED");
  }
  for (const bad of [{}, { price: -5 }, { duration_minutes: 0 }, { colour: "red" }, { active: "no" }, { name: "  " }]) {
    const r = await put(o, "/api/services/haircut", bad);
    assert.equal(r.status, 400, JSON.stringify(bad));
  }
  const made = await post(o, "/api/services", ok);
  assert.equal(made.status, 201); assert.deepEqual(Object.keys(made.body), ["id"]);
  for (const dupe of ["Hair spa", "hair SPA", "  Haircut – Men  "]) {
    const r = await post(o, "/api/services", { ...ok, name: dupe });
    assert.equal(r.status, 409, dupe); assert.equal(r.body.error, "SERVICE_NAME_TAKEN");
    assert.ok(!/services_|constraint|unique|duplicate key/i.test(JSON.stringify(r.body)), JSON.stringify(r.body));
  }
  const rename = await put(o, "/api/services/colour", { name: "HAIRCUT – MEN" });
  assert.equal(rename.status, 409); assert.equal(rename.body.error, "SERVICE_NAME_TAKEN");
  assert.equal((await put(o, "/api/services/colour", { name: "Hair colour – Women" })).status, 200);     // its own name is fine
  const x = (await signIn(EMAIL.XO)).agent;                                                       // names are per salon
  assert.equal((await post(x, "/api/services", { ...ok, name: "Hair spa" })).status, 201);
  const svc = (await pool.query("SELECT * FROM services WHERE id=$1", [made.body.id])).rows[0];
  assert.deepEqual([svc.org_id, svc.name, svc.duration_minutes, svc.buffer_minutes, svc.price, svc.bookable_on_whatsapp, svc.active],
    ["demo", "Hair spa", 60, 15, 900, true, true]);
});

test("ADMIN: editing a service never changes existing bookings (they keep their own times and price)", async () => {
  const o = await owner(), rc = (await signIn(EMAIL.RC)).agent;
  const before = (await pool.query("SELECT start_at, end_at, block_end_at, price_at_booking FROM appointments WHERE id='B01'")).rows[0];
  const r = await put(o, "/api/services/haircut", { duration_minutes: 60, buffer_minutes: 15, price: 500, name: "Haircut & style" });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.service, { id: "haircut", name: "Haircut & style", duration_minutes: 60, buffer_minutes: 15, price: 500, bookable_on_whatsapp: true, active: true, audience: "men", branch_id: null,
    category: null, description: null });   // 020: optional category and description
  assert.deepEqual((await pool.query("SELECT start_at, end_at, block_end_at, price_at_booking FROM appointments WHERE id='B01'")).rows[0], before);
  const b01 = (await o.get("/api/bootstrap")).body.appointments.find((a) => a.id === "B01");
  assert.deepEqual([b01.start, b01.end, b01.price], ["11:00", "11:45", 400]);                    // the booking's own end and price
  const fresh = await book(rc, { local_date: "2026-12-03", local_time: "10:00" });
  assert.equal(fresh.status, 201, JSON.stringify(fresh.body));
  const row = (await pool.query("SELECT price_at_booking, end_at - start_at AS len FROM appointments WHERE id=$1", [fresh.body.id])).rows[0];
  assert.equal(row.price_at_booking, 500); assert.equal(row.len.hours, 1);                       // new bookings use the new values
  // the change trail: one row per changed field, old -> new, who and when
  const trail = (await o.get("/api/changes?entity=service&id=haircut")).body;
  const byField = Object.fromEntries(trail.map((t) => [t.field, t]));
  assert.deepEqual([byField.price.old, byField.price.new, byField.price.by], [400, 500, "m-O1"]);
  assert.deepEqual([byField.duration_minutes.old, byField.duration_minutes.new], [45, 60]);
  assert.deepEqual([byField.name.old, byField.name.new], ["Haircut – Men", "Haircut & style"]);
  assert.ok(byField.buffer_minutes && byField.price.at);
  assert.equal(trail.filter((t) => t.field === "bookable_on_whatsapp").length, 0);              // unchanged fields are not logged
  assert.equal((await put(o, "/api/services/haircut", { duration_minutes: 45, buffer_minutes: 0, price: 400, name: "Haircut – Men" })).status, 200);
});

test("ADMIN: a switched-off service is refused for new bookings (desk, slots, WhatsApp); existing bookings keep it", async () => {
  const o = await owner(), rc = (await signIn(EMAIL.RC)).agent;
  const id = (await post(o, "/api/services", { name: "Quick trim", duration_minutes: 30, buffer_minutes: 0, price: 250 })).body.id;
  const kept = await book(rc, { service_id: id, local_date: "2026-12-04", local_time: "10:00" });
  assert.equal(kept.status, 201);
  const events = (await pool.query("SELECT * FROM appointment_events WHERE appointment_id=$1 ORDER BY seq", [kept.body.id])).rows;
  const off = await put(o, "/api/services/" + id, { active: false });
  assert.equal(off.status, 200); assert.equal(off.body.service.active, false);
  const refused = await book(rc, { service_id: id, local_date: "2026-12-04", local_time: "12:00" });
  assert.equal(refused.status, 422); assert.equal(refused.body.error, "SERVICE_INACTIVE");
  const slots = await rc.get(`/api/slots?service_id=${id}&branch_id=central&date=2026-12-05`);
  assert.equal(slots.status, 422); assert.equal(slots.body.error, "SERVICE_INACTIVE");
  await assert.rejects(bookViaWhatsapp("demo", "C1", { branch_id: "south", stylist_id: "ST3", service_id: id, local_date: "2026-12-06", local_time: "12:00" }),
    (e) => e.name === "SERVICE_INACTIVE");
  // the existing booking is untouched: same row, same service, same history; it can still be moved or cancelled
  const still = (await pool.query("SELECT status, service_id, price_at_booking FROM appointments WHERE id=$1", [kept.body.id])).rows[0];
  assert.deepEqual(still, { status: "booked", service_id: id, price_at_booking: 250 });
  assert.deepEqual((await pool.query("SELECT * FROM appointment_events WHERE appointment_id=$1 ORDER BY seq", [kept.body.id])).rows, events);
  const boot = (await o.get("/api/bootstrap")).body;
  assert.equal(boot.services.find((s) => s.id === id).active, false);                              // still listed, marked off
  assert.ok(boot.appointments.some((a) => a.id === kept.body.id && a.service === id));
  const moved = await post(rc, `/api/appointments/${kept.body.id}/reschedule`, { stylist_id: "ST1", local_date: "2026-12-04", local_time: "14:00", reason: "customer" });
  assert.equal(moved.status, 201, JSON.stringify(moved.body));
  assert.equal((await post(rc, `/api/appointments/${moved.body.new.id}/cancel`, { reason: "customer" })).status, 200);
  assert.equal((await pool.query("SELECT count(*)::int n FROM services WHERE id=$1", [id])).rows[0].n, 1);   // never deleted
  assert.equal((await put(o, "/api/services/" + id, { active: true })).status, 200);
  assert.equal((await book(rc, { service_id: id, local_date: "2026-12-04", local_time: "16:00" })).status, 201);
});

test("ADMIN: staff validation — strict body, 15-minute grid, end after start, branches of this salon and of this person", async () => {
  const o = await owner();
  const before = { shifts: await shiftsOf("ST1"), access: await accessOf("m-ST1"), trail: (await changes()).length };
  const bad = [
    {}, { colour: "red" }, { active: "no" }, { branch_ids: [] }, { branch_ids: "central" }, { branch_ids: ["central", "central"] },
    { branch_ids: ["xmain"] }, { branch_ids: ["no-such-branch"] },
    { shifts: [{ branch_id: "central", weekday: 0, start: "10:00", end: "19:00" }] },
    { shifts: [{ branch_id: "central", weekday: 8, start: "10:00", end: "19:00" }] },
    { shifts: [{ branch_id: "central", weekday: 2, start: "10:10", end: "19:00" }] },
    { shifts: [{ branch_id: "central", weekday: 2, start: "10:00", end: "10:00" }] },
    { shifts: [{ branch_id: "central", weekday: 2, start: "19:00", end: "10:00" }] },
    { shifts: [{ branch_id: "central", weekday: 2, start: "9:00", end: "19:00" }] },
    { shifts: [{ branch_id: "central", weekday: 2, start: "24:00", end: "24:15" }] },
    { shifts: [{ branch_id: "north", weekday: 2, start: "10:00", end: "19:00" }] },                    // not one of ST1's branches
    { shifts: [{ branch_id: "xmain", weekday: 2, start: "10:00", end: "19:00" }] },                    // other salon
    { shifts: [{ branch_id: "central", weekday: 2, start: "10:00", end: "14:00" }, { branch_id: "central", weekday: 2, start: "13:00", end: "19:00" }] },
    { shifts: [...ST1_WEEK, { branch_id: "central", weekday: 3, start: "08:00", end: "09:15", extra: 1 }] },
    { branch_ids: ["north"] },                                                                       // shifts left at central
  ];
  const named = (body) => (JSON.stringify(body).includes("xmain") || JSON.stringify(body).includes("no-such-branch")) && body.branch_ids ? "UNKNOWN_BRANCH"
    : body.shifts?.length === 2 ? "SHIFT_OVERLAP" : "VALIDATION_FAILED";
  for (const body of bad) {
    const r = await put(o, "/api/staff/ST1", body);
    assert.equal(r.status, 400, JSON.stringify(body)); assert.equal(r.body.error, named(body), JSON.stringify(body));
  }
  // shifts only for stylists; the owner has every branch
  assert.equal((await put(o, "/api/staff/m-BM-Central", { shifts: [] })).status, 400);
  assert.equal((await put(o, "/api/staff/m-O1", { branch_ids: ["central"] })).status, 400);
  assert.equal((await put(o, "/api/staff/no-such-person", { active: true })).status, 404);
  assert.deepEqual({ shifts: await shiftsOf("ST1"), access: await accessOf("m-ST1"), trail: (await changes()).length }, before);
});

test("ADMIN: shifts are replaced all or nothing; a bad item leaves every shift as it was", async () => {
  const o = await owner();
  const before = await shiftsOf("ST2");
  const r = await put(o, "/api/staff/ST2", { shifts: [
    { branch_id: "north", weekday: 2, start: "09:00", end: "13:00" },
    { branch_id: "central", weekday: 2, start: "14:00", end: "18:00" },
    { branch_id: "central", weekday: 5, start: "10:00", end: "09:00" },                              // bad: end before start
  ] });
  assert.equal(r.status, 400);
  assert.deepEqual(await shiftsOf("ST2"), before);
  // the same check with the database refusing in the middle of the writes (weekday OK for zod, impossible for the table)
  await pool.query("ALTER TABLE shifts ADD CONSTRAINT test_no_sunday CHECK (weekday <> 7) NOT VALID");
  try {
    const mid = await put(o, "/api/staff/ST2", { shifts: [
      { branch_id: "north", weekday: 2, start: "09:00", end: "13:00" }, { branch_id: "central", weekday: 7, start: "10:00", end: "19:00" }] });
    assert.equal(mid.status, 500);
    assert.deepEqual(await shiftsOf("ST2"), before);                                                  // the delete was rolled back too
  } finally { await pool.query("ALTER TABLE shifts DROP CONSTRAINT test_no_sunday"); }
  const good = await put(o, "/api/staff/ST2", { branch_ids: ["central", "north"], shifts: [
    { branch_id: "north", weekday: 2, start: "09:00", end: "13:00" }, { branch_id: "central", weekday: 2, start: "14:00", end: "18:00" }] });
  assert.equal(good.status, 200, JSON.stringify(good.body));
  assert.deepEqual(good.body.staff, { id: "ST2", role: "stylist", active: true, branch_ids: ["central", "north"], shifts: [
    { branch_id: "north", weekday: 2, start: "09:00", end: "13:00" }, { branch_id: "central", weekday: 2, start: "14:00", end: "18:00" }] });
  assert.equal((await shiftsOf("ST2")).length, 2);
  const trail = (await o.get("/api/changes?entity=staff&id=ST2")).body;
  assert.equal(trail.length, 1); assert.equal(trail[0].field, "shifts"); assert.equal(trail[0].by, "m-O1");   // branches unchanged -> not logged
  assert.equal(trail[0].old.length, before.length);
  // put the seed week back
  const seedWeek = [...[2, 3, 4].map((d) => ({ branch_id: "north", weekday: d, start: "10:00", end: "19:00" })),
    ...[5, 6, 7].map((d) => ({ branch_id: "central", weekday: d, start: "10:00", end: "19:00" }))];
  assert.equal((await put(o, "/api/staff/ST2", { shifts: seedWeek })).status, 200);
  assert.deepEqual(await shiftsOf("ST2"), before);
});

test("ADMIN: changing shifts never cancels bookings; affected ones are counted and show in Needs action", async () => {
  const o = await owner(), rc = (await signIn(EMAIL.RC)).agent;
  const one = await book(rc, { local_date: "2026-12-09", local_time: "11:00", customer_id: "C1" });
  const two = await book(rc, { local_date: "2026-12-09", local_time: "12:00", customer_id: "C3" });
  assert.deepEqual([one.status, two.status], [201, 201]);
  const ids = [one.body.id, two.body.id];
  const ours = (list) => list.filter((x) => ids.includes(x.appt.id));
  assert.deepEqual(ours(needsAction((await o.get("/api/bootstrap")).body, ["central"])), []);         // fine before the change
  // Wednesday at Central now starts at 14:00: both fall outside
  const later = ST1_WEEK.map((s) => (s.weekday === 3 ? { ...s, start: "14:00" } : s));
  const r = await put(o, "/api/staff/ST1", { shifts: later });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.affected_bookings, [{ branch_id: "central", n: 2 }]);
  assert.equal(r.body.affected_total, 2);
  const st = (await pool.query("SELECT status FROM appointments WHERE id = ANY($1)", [ids])).rows;
  assert.deepEqual(st, [{ status: "booked" }, { status: "booked" }]);                                  // nothing cancelled
  const na = ours(needsAction((await o.get("/api/bootstrap")).body, ["central"]));
  assert.deepEqual(na.map((x) => [x.appt.id, x.reason]), [[ids[0], "ST1 not on shift"], [ids[1], "ST1 not on shift"]]);
  assert.equal(ours(needsAction((await rc.get("/api/bootstrap")).body, ["central"])).length, 2);      // the desk sees the same
  // back to the seed week: nothing affected any more
  const back = await put(o, "/api/staff/ST1", { shifts: ST1_WEEK });
  assert.deepEqual(back.body.affected_bookings, []); assert.equal(back.body.affected_total, 0);
  assert.deepEqual(ours(needsAction((await o.get("/api/bootstrap")).body, ["central"])), []);
  // moving ST2 off North: their future North bookings (if any) are reported per branch, never cancelled
  const n = await put(o, "/api/staff/ST2", { branch_ids: ["central"], shifts: [5, 6, 7].map((d) => ({ branch_id: "central", weekday: d, start: "10:00", end: "19:00" })) });
  assert.equal(n.status, 200);
  const futureNorth = (await pool.query("SELECT count(*)::int n FROM appointments WHERE staff_id='ST2' AND branch_id='north' AND status='booked' AND start_at >= '2026-11-29T12:30:00Z'")).rows[0].n;
  assert.deepEqual(n.body.affected_bookings.find((x) => x.branch_id === "north")?.n ?? 0, futureNorth);
  assert.deepEqual(await accessOf("m-ST2"), ["central"]);
  const trail = (await o.get("/api/changes?entity=staff&id=ST2")).body.map((t) => t.field);
  assert.ok(trail.includes("branch_ids") && trail.includes("shifts"));
  assert.equal((await put(o, "/api/staff/ST2", { branch_ids: ["central", "north"], shifts: [...[2, 3, 4].map((d) => ({ branch_id: "north", weekday: d, start: "10:00", end: "19:00" })),
    ...[5, 6, 7].map((d) => ({ branch_id: "central", weekday: d, start: "10:00", end: "19:00" }))] })).status, 200);
});

test("ADMIN: switching a person off ends their access at once (session and sign-in); can't switch off yourself", async () => {
  const o = await owner();
  const st3 = (await signIn(ST3)).agent;
  assert.equal((await st3.get("/api/bootstrap")).status, 200);
  const off = await put(o, "/api/staff/ST3", { active: false });
  assert.equal(off.status, 200); assert.equal(off.body.staff.active, false);
  assert.equal((await st3.get("/api/bootstrap")).status, 401);                                          // existing session ends now
  assert.equal((await signIn(ST3)).res.status, 401);                                                    // and no new sign-in
  const users = (await o.get("/api/bootstrap")).body.users;
  assert.equal(users.find((u) => u.id === "ST3").active, false);                                       // still listed, marked off
  assert.equal((await pool.query("SELECT count(*)::int n FROM staff WHERE id='ST3'")).rows[0].n, 1);   // never deleted
  assert.equal((await put(o, "/api/staff/ST3", { active: true })).status, 200);
  assert.equal((await signIn(ST3)).res.status, 200);
  const self = await put(o, "/api/staff/m-O1", { active: false });
  assert.equal(self.status, 422); assert.equal(self.body.error, "CANNOT_SWITCH_OFF_SELF");
  assert.equal((await o.get("/api/bootstrap")).status, 200);
  const trail = (await o.get("/api/changes?entity=staff&id=ST3")).body;
  assert.deepEqual(trail.map((t) => [t.field, t.old, t.new]), [["active", false, true], ["active", true, false]]);
});

test("ADMIN: two owners switching each other off at the same moment: one wins, the salon keeps an active owner", async () => {
  // a second fictional owner, same demo password hash as O1
  await pool.query("INSERT INTO users (id, email, password_hash, display_name) SELECT 'u-O2', $1, password_hash, 'O2' FROM users WHERE id='u-O1'", [O2]);
  await pool.query("INSERT INTO memberships (id, org_id, user_id, role, active) VALUES ('m-O2','demo','u-O2','owner',true)");
  const a = await owner(), b = (await signIn(O2)).agent;
  const [ra, rb] = await Promise.all([put(a, "/api/staff/m-O2", { active: false }), put(b, "/api/staff/m-O1", { active: false })]);
  // the loser is refused: LAST_ACTIVE_OWNER if it was already inside, or 401 if it arrived after it was switched off
  assert.equal([ra, rb].filter((x) => x.status === 200).length, 1, JSON.stringify([ra.body, rb.body]));
  const loser = [ra, rb].find((x) => x.status !== 200);
  assert.ok((loser.status === 422 && loser.body.error === "LAST_ACTIVE_OWNER") || loser.status === 401, JSON.stringify(loser.body));
  const active = (await pool.query("SELECT count(*)::int n FROM memberships WHERE org_id='demo' AND role='owner' AND active")).rows[0].n;
  assert.equal(active, 1);
  await pool.query("UPDATE memberships SET active=true WHERE id IN ('m-O1','m-O2')");
  // the same moment, made exact: O2's request was read while O2 was still active, O1 switches O2 off first
  const ctxO2 = await loadContext("u-O2");
  assert.equal((await put(a, "/api/staff/m-O2", { active: false })).status, 200);
  await assert.rejects(editStaff(ctxO2, { method: "PUT", originalUrl: "/api/staff/m-O1" }, "m-O1", { active: false }),
    (e) => e.status === 422 && e.name === "LAST_ACTIVE_OWNER");
  assert.equal((await pool.query("SELECT active FROM memberships WHERE id='m-O1'")).rows[0].active, true);
  await pool.query("UPDATE memberships SET active=true WHERE id='m-O2'");
});

test("ADMIN: parallel edits do not corrupt data (same-name creates, shift replaces, service edits)", async () => {
  const o = await owner(), o2 = (await signIn(O2)).agent;
  const body = { name: "Fringe cut", duration_minutes: 15, buffer_minutes: 0, price: 100 };
  const creates = await Promise.all([post(o, "/api/services", body), post(o2, "/api/services", { ...body, name: "FRINGE CUT" }), post(o, "/api/services", body)]);
  assert.deepEqual(creates.map((r) => r.status).sort(), [201, 409, 409]);
  assert.equal((await pool.query("SELECT count(*)::int n FROM services WHERE org_id='demo' AND lower(name)='fringe cut'")).rows[0].n, 1);
  // two different full weeks at once: the result is exactly one of them, never a mix
  const weekA = [2, 3, 4].map((d) => ({ branch_id: "south", weekday: d, start: "09:00", end: "17:00" }));
  const weekB = [5, 6, 7, 1].map((d) => ({ branch_id: "south", weekday: d, start: "12:00", end: "20:00" }));
  const rs = await Promise.all([put(o, "/api/staff/ST3", { shifts: weekA }), put(o2, "/api/staff/ST3", { shifts: weekB }), put(o, "/api/staff/ST3", { shifts: weekA })]);
  assert.ok(rs.every((r) => r.status === 200), JSON.stringify(rs.map((r) => r.body)));
  const now = (await shiftsOf("ST3")).map((s) => `${s.weekday} ${s.s}-${s.e}`);
  const asA = weekA.map((s) => `${s.weekday} ${s.start}-${s.end}`).sort(), asB = weekB.map((s) => `${s.weekday} ${s.start}-${s.end}`).sort();
  assert.ok(JSON.stringify([...now].sort()) === JSON.stringify(asA) || JSON.stringify([...now].sort()) === JSON.stringify(asB), now.join(", "));
  // parallel edits of different fields of one service: both land
  const [p1, p2] = await Promise.all([put(o, "/api/services/colour", { price: 1900 }), put(o2, "/api/services/colour", { buffer_minutes: 15 })]);
  assert.deepEqual([p1.status, p2.status], [200, 200]);
  const c = (await pool.query("SELECT price, buffer_minutes FROM services WHERE id='colour'")).rows[0];
  assert.deepEqual(c, { price: 1900, buffer_minutes: 15 });
});

test("ADMIN: bootstrap gives the owner what the screen needs; the change trail holds no secrets", async () => {
  const boot = (await (await owner()).get("/api/bootstrap")).body;
  const svc = boot.services.find((s) => s.id === "colour");
  for (const k of ["id", "name", "minutes", "buffer", "price", "whatsapp", "active"]) assert.ok(k in svc, k);
  const st1 = boot.users.find((u) => u.id === "ST1"), bm = boot.users.find((u) => u.id === "BM-Chrompet");   // display name (BR-NAMES)
  assert.deepEqual([st1.active, st1.branches, st1.editId], [true, ["central"], "ST1"]);
  assert.deepEqual([bm.active, bm.branches, bm.editId], [true, ["central"], "m-BM-Central"]);
  assert.ok(boot.shifts.some((s) => s.stylist === "ST1" && s.branch === "central" && s.day === 2 && s.start === "10:00" && s.end === "19:00"));
  const desk = (await (await signIn(EMAIL.RC)).agent.get("/api/bootstrap")).body;
  assert.ok(desk.users.every((u) => u.editId === undefined));                                          // edit ids for the owner only
  const all = JSON.stringify(await changes());
  assert.ok(all.length > 100);
  for (const secret of ["password", "$2a$", "$2b$", "salon.sid", "demo-salon-2026", "cookie"]) assert.ok(!all.includes(secret), secret);
});

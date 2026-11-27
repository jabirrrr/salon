// BM-2 (2026-11-27): a branch manager has the owner's staff and service rights, for their own branch only.
// Seed: BM-Central (EMAIL.BMC) manages Central only; BM-North (EMAIL.BMN) North only. ST1 works at Central only;
// ST2 at North (Tue–Thu) and Central (Fri–Sun) — a shared stylist; ST3 at South. R-Central = Central's receptionist.
// Demo clock Sun 29 Nov 2026 18:00; Central is closed 30 Nov – 1 Dec. Fri 4 Dec: ST1 and ST2 on shift at Central.
import { freshDb, pool, signIn, post, put, EMAIL } from "./helpers.js";
import { makeDeps } from "../src/services/whatsapp-db.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

before(async () => { await freshDb(); });
after(async () => { await pool.end(); });

const as = async (email) => (await signIn(email)).agent;
const book = (agent, b) => post(agent, "/api/appointments",
  { customer_id: "C1", local_date: "2026-12-04", local_time: "11:00", ...b });
const ST2_SHIFTS = [
  ...[2, 3, 4].map((d) => ({ branch_id: "north", weekday: d, start: "10:00", end: "19:00" })),
  ...[5, 6, 7].map((d) => ({ branch_id: "central", weekday: d, start: "10:00", end: "19:00" })),
];
const trail = async (entity, id) => (await pool.query(
  "SELECT field, actor_membership_id FROM admin_changes WHERE entity=$1 AND entity_id=$2 ORDER BY id", [entity, id])).rows;

// ---------- services ----------
let OWN;   // a Central-only service made by Central's manager
test("BM-2: a manager adds a service for their own branch (defaults to it); only bookable there", async () => {
  const bm = await as(EMAIL.BMC);
  const r = await post(bm, "/api/services", { name: "Kids cut", duration_minutes: 30, buffer_minutes: 0, price: 250 });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  OWN = r.body.id;
  assert.equal((await pool.query("SELECT branch_id FROM services WHERE id=$1", [OWN])).rows[0].branch_id, "central");
  assert.deepEqual((await trail("service", OWN)).map((t) => [t.field, t.actor_membership_id]), [["created", "m-BM-Central"]]);
  const owner = await as(EMAIL.O1);
  const boot = (await owner.get("/api/bootstrap")).body;
  assert.equal(boot.services.find((s) => s.id === OWN).branch, "central");
  assert.equal(boot.services.find((s) => s.id === "haircut").branch, null);
  // Central: fine. North (ST2 on Wednesday): not offered there.
  assert.equal((await book(owner, { branch_id: "central", stylist_id: "ST1", service_id: OWN })).status, 201);
  const north = await book(owner, { branch_id: "north", stylist_id: "ST2", service_id: OWN, local_date: "2026-12-02" });
  assert.equal(north.status, 422); assert.equal(north.body.error, "SERVICE_NOT_AT_BRANCH");
});

test("BM-2: a manager edits their branch's own service, but not salon-wide ones or another branch's (403)", async () => {
  const bm = await as(EMAIL.BMC);
  const ok = await put(bm, `/api/services/${OWN}`, { price: 300, bookable_on_whatsapp: false });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(Number((await pool.query("SELECT price FROM services WHERE id=$1", [OWN])).rows[0].price), 300);
  assert.equal((await put(bm, "/api/services/haircut", { price: 1 })).status, 403);              // salon-wide
  assert.equal((await put(await as(EMAIL.BMN), `/api/services/${OWN}`, { price: 1 })).status, 403);   // Central's, not North's
  assert.equal((await post(bm, "/api/services", { name: "Elsewhere", duration_minutes: 30, buffer_minutes: 0, price: 1, branch_id: "north" })).status, 403);
  assert.equal((await post(await as(EMAIL.RC), "/api/services", { name: "Desk one", duration_minutes: 30, buffer_minutes: 0, price: 1 })).status, 403);
  // the owner may still make a salon-wide one, or one for any branch
  const owner = await as(EMAIL.O1);
  assert.equal((await post(owner, "/api/services", { name: "Spa", duration_minutes: 60, buffer_minutes: 0, price: 900 })).status, 201);
  assert.equal((await post(owner, "/api/services", { name: "North only", duration_minutes: 30, buffer_minutes: 0, price: 1, branch_id: "north" })).status, 201);
  assert.equal((await post(owner, "/api/services", { name: "Nowhere", duration_minutes: 30, buffer_minutes: 0, price: 1, branch_id: "nope" })).status, 400);
});

test("BM-2: a manager switches a salon-wide service off at their branch only; bookings, free times and WhatsApp follow", async () => {
  const bm = await as(EMAIL.BMC);
  const off = await put(bm, "/api/branches/central/services/colour", { offered: false });
  assert.equal(off.status, 200, JSON.stringify(off.body));
  assert.deepEqual((await trail("service", "colour")).at(-1), { field: "offered_at:central", actor_membership_id: "m-BM-Central" });
  const desk = await as(EMAIL.RC);
  const r = await book(desk, { branch_id: "central", stylist_id: "ST1", service_id: "colour", local_time: "14:00" });
  assert.equal(r.status, 422); assert.equal(r.body.error, "SERVICE_NOT_AT_BRANCH");
  assert.deepEqual((await desk.get("/api/slots?service_id=colour&branch_id=central&date=2026-12-04")).body, []);
  // WhatsApp: Central's list has no Hair colour; North's still has it
  const wa = makeDeps({ id: "demo", name: "Demo Salon Co." });
  assert.equal((await wa.listServices("all", "central")).some((s) => s.id === "colour"), false);
  assert.equal((await wa.listServices("all", "north")).some((s) => s.id === "colour"), true);
  assert.equal((await wa.listServices("all", "north")).some((s) => s.id === OWN), false, "Central's own service is not offered at North");
  // other people can't switch Central
  assert.equal((await put(await as(EMAIL.BMN), "/api/branches/central/services/colour", { offered: true })).status, 403);
  assert.equal((await put(desk, "/api/branches/central/services/colour", { offered: true })).status, 403);
  assert.equal((await put(bm, "/api/branches/xmain/services/colour", { offered: true })).status, 404);
  assert.equal((await put(bm, `/api/branches/central/services/${OWN}`, { offered: false })).status, 400);   // own service: use Edit
  // back on: bookable again; the bootstrap lists what is off
  assert.equal((await put(bm, "/api/branches/central/services/colour", { offered: true })).status, 200);
  assert.equal((await book(desk, { branch_id: "central", stylist_id: "ST1", service_id: "colour", local_time: "14:00" })).status, 201);
  await put(bm, "/api/branches/central/services/haircut", { offered: false });
  assert.deepEqual((await bm.get("/api/bootstrap")).body.servicesOff, [{ branch: "central", service: "haircut" }]);
  await put(bm, "/api/branches/central/services/haircut", { offered: true });
});

test("BM-2: moving an existing booking keeps its service even if it's now off at that branch", async () => {
  const owner = await as(EMAIL.O1);
  const b = await book(owner, { branch_id: "central", stylist_id: "ST2", service_id: "haircut", local_time: "17:00", customer_id: "C2" });
  assert.equal(b.status, 201, JSON.stringify(b.body));
  const bm = await as(EMAIL.BMC);
  await put(bm, "/api/branches/central/services/haircut", { offered: false });
  try {
    const moved = await post(bm, `/api/appointments/${b.body.id}/reschedule`,
      { stylist_id: "ST2", local_date: "2026-12-04", local_time: "17:45", reason: "salon_initiated", note: "BM-2 test" });
    assert.equal(moved.status, 201, JSON.stringify(moved.body));
  } finally { await put(bm, "/api/branches/central/services/haircut", { offered: true }); }
});

// ---------- people ----------
test("BM-2: a manager adds stylists and receptionists to their own branch; not managers, not other branches", async () => {
  const bm = await as(EMAIL.BMC);
  const add = (body) => post(bm, "/api/staff", { email: `n.${Math.random()}@demo-salon.example`, branch_ids: ["central"], ...body });
  const st = await add({ name: "ST7", role: "stylist" });
  assert.equal(st.status, 201, JSON.stringify(st.body));
  assert.ok(st.body.temporary_password);
  assert.equal((await add({ name: "Desk 2", role: "receptionist" })).status, 201);
  assert.equal((await add({ name: "BM 2", role: "branch_manager" })).status, 403);
  const other = await add({ name: "ST8", role: "stylist", branch_ids: ["central", "north"] });
  assert.equal(other.status, 403); assert.equal(other.body.error, "OTHER_BRANCH_OWNER_ONLY");
});

test("BM-2: for a stylist who works only at their branch, a manager changes shifts, services and can switch them off", async () => {
  const bm = await as(EMAIL.BMC);
  const shifts = [2, 3, 4, 5, 6].map((d) => ({ branch_id: "central", weekday: d, start: "10:00", end: "18:00" }));
  const r = await put(bm, "/api/staff/ST1", { shifts });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal((await put(bm, "/api/staff/ST1", { service_ids: ["haircut"] })).status, 200);
  assert.equal((await put(bm, "/api/staff/ST1", { service_ids: [] })).status, 200);
  assert.equal((await put(bm, "/api/staff/ST1", { active: false })).status, 200);
  assert.equal((await put(bm, "/api/staff/ST1", { active: true })).status, 200);
  assert.equal((await put(bm, "/api/staff/m-R-Central", { branch_ids: ["central"] })).status, 200);   // their receptionist
  assert.ok((await trail("staff", "ST1")).every((t) => t.actor_membership_id === "m-BM-Central"));
  // the edit button: the manager's bootstrap gives editId for Central's stylists and receptionists only
  const users = (await bm.get("/api/bootstrap")).body.users;
  const editable = users.filter((u) => u.editId).map((u) => u.id).sort();
  assert.ok(["ST1", "ST2", "R-Chrompet"].every((id) => editable.includes(id)), editable.join());
  assert.ok(!editable.includes("ST3") && !editable.includes("BM-Anna Nagar") && !editable.includes("O1"), editable.join());
});

test("BM-2: a shared stylist — the manager changes only their own branch's part; the rest is the owner's", async () => {
  const bm = await as(EMAIL.BMC);
  // Central part changed, North part sent back exactly as it was: allowed
  const mine = ST2_SHIFTS.map((s) => (s.branch_id === "central" ? { ...s, end: "18:00" } : s));
  const ok = await put(bm, "/api/staff/ST2", { shifts: mine });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  // touching North's shifts or North's access, switching off, or services: refused
  const northChanged = mine.map((s) => (s.branch_id === "north" ? { ...s, end: "17:00" } : s));
  const r1 = await put(bm, "/api/staff/ST2", { shifts: northChanged });
  assert.equal(r1.status, 403); assert.equal(r1.body.error, "OTHER_BRANCH_OWNER_ONLY");
  const r2 = await put(bm, "/api/staff/ST2", { branch_ids: ["central"], shifts: mine.filter((s) => s.branch_id === "central") });
  assert.equal(r2.status, 403); assert.equal(r2.body.error, "OTHER_BRANCH_OWNER_ONLY");
  const r3 = await put(bm, "/api/staff/ST2", { active: false });
  assert.equal(r3.status, 403); assert.equal(r3.body.error, "SHARED_STAFF_OWNER_ONLY");
  const r4 = await put(bm, "/api/staff/ST2", { service_ids: ["haircut"] });
  assert.equal(r4.status, 403); assert.equal(r4.body.error, "SHARED_STAFF_OWNER_ONLY");
  // nothing of those refusals was saved
  const north = (await pool.query("SELECT count(*)::int n FROM shifts WHERE staff_id='ST2' AND branch_id='north' AND end_time='19:00'")).rows[0].n;
  assert.equal(north, 3);
  assert.equal((await pool.query("SELECT active FROM memberships WHERE id='m-ST2'")).rows[0].active, true);
  // the owner still can
  assert.equal((await put(await as(EMAIL.O1), "/api/staff/ST2", { shifts: ST2_SHIFTS })).status, 200);
});

test("BM-2: a manager can't edit people outside their branch, other managers or the owner (403)", async () => {
  const bm = await as(EMAIL.BMC);
  for (const id of ["ST3", "m-BM-North", "m-O1"]) assert.equal((await put(bm, `/api/staff/${id}`, { active: true })).status, 403, id);
  assert.equal((await put(await as(EMAIL.BMN), "/api/staff/ST1", { shifts: [] })).status, 403);   // ST1 is Central's
  assert.equal((await put(bm, "/api/staff/X1", { active: true })).status, 404);                     // unknown / other salon
});

// ---------- branch settings and the change trail ----------
test("BM-2: a manager sets their own branch's review link and areas; not another branch's", async () => {
  const bm = await as(EMAIL.BMC);
  assert.equal((await put(bm, "/api/branches/central/review-link", { url: "https://g.page/r/central/review" })).status, 200);
  assert.equal((await put(bm, "/api/branches/central/areas", { areas: ["Chrompet", "Hasthinapuram"] })).status, 200);
  assert.equal((await put(bm, "/api/branches/north/review-link", { url: "https://g.page/r/north/review" })).status, 403);
  assert.equal((await put(bm, "/api/branches/north/areas", { areas: ["Anna Nagar"] })).status, 403);
  assert.equal((await put(bm, "/api/branches/xmain/areas", { areas: ["Anna Nagar"] })).status, 404);
});

test("BM-2: a manager reads the change trail of their branch's people and services only", async () => {
  const bm = await as(EMAIL.BMC);
  assert.equal((await bm.get("/api/changes?entity=staff&id=ST1")).status, 200);
  assert.equal((await bm.get(`/api/changes?entity=service&id=${OWN}`)).status, 200);
  assert.equal((await bm.get("/api/changes?entity=staff&id=ST3")).status, 403);
  assert.equal((await bm.get("/api/changes?entity=service&id=haircut")).status, 403);
});

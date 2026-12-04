// General manager (developer decision 2026-12-04, migration 018): runs their branches (seed GM-South: Tambaram=south,
// Pallavaram=east, Vandalur=west) like the owner does, those only. Also manages branch managers there and switches
// WhatsApp chats for people who work only at their branches. Owner only: General managers, salon-wide services,
// people who also work at another branch, other branches.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const { freshDb, pool, signIn, post, put, EMAIL } = await import("./helpers.js");

before(async () => { await freshDb(); });
after(async () => { await pool.end(); });

const as = async (email) => (await signIn(email)).agent;
const person = (name, role, branch_ids, extra = {}) => ({ name, role, email: `${name.toLowerCase().replace(/[^a-z0-9]/g, "")}@demo-salon.example`, branch_ids, ...extra });

test("sign-in: role gm, only their three branches, everything the desk needs", async () => {
  const gm = await as(EMAIL.GM);
  const me = (await gm.get("/api/auth/me")).body;
  assert.equal(me.role, "general_manager");
  assert.deepEqual([...me.branch_ids].sort(), ["east", "south", "west"]);
  const boot = (await gm.get("/api/bootstrap")).body;
  assert.deepEqual(boot.branches.map((b) => b.id).sort(), ["east", "south", "west"]);
  assert.equal(boot.users.find((u) => u.id === "GM-South").role, "gm");
  assert.equal(boot.users.find((u) => u.id === "GM-South").label, "General manager");
  assert.ok(boot.appointments.every((a) => ["east", "south", "west"].includes(a.branch)));
  assert.equal((await gm.get("/api/chats")).status, 200, "WhatsApp chats: always on for a GM");
  assert.equal((await gm.get("/api/summary/weekly?week_start=2026-11-23")).status, 200);
  assert.equal((await gm.get("/api/whatsapp-demo/1")).status, 200);
  // editIds: branch managers and receptionists/stylists at their branches; not the owner, not other branches
  const ids = Object.fromEntries(boot.users.map((u) => [u.id, u.editId]));
  assert.ok(ids["BM-Pallavaram"] || ids["BM-East"], "may edit their branch manager");
  assert.ok(ids.ST3, "may edit a stylist at Tambaram");
  assert.equal(ids.O1, undefined);
});

test("adds people at their branches, branch managers included; not a GM, not at another branch", async () => {
  const gm = await as(EMAIL.GM), bm = await as(EMAIL.BME), owner = await as(EMAIL.O1);
  const r = await post(gm, "/api/staff", person("BM-Tambaram", "branch_manager", ["south"], { chat_access: true }));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal((await pool.query("SELECT m.chat_access FROM memberships m JOIN users u ON u.id=m.user_id WHERE u.display_name='BM-Tambaram'")).rows[0].chat_access, true);
  assert.equal((await post(gm, "/api/staff", person("ST-New", "stylist", ["west"]))).status, 201);
  assert.equal((await post(gm, "/api/staff", person("GM-Two", "general_manager", ["south"]))).status, 403, "only the owner makes a GM");
  assert.equal((await post(gm, "/api/staff", person("R-North", "receptionist", ["north"]))).status, 403);
  assert.equal((await post(bm, "/api/staff", person("BM-Extra", "branch_manager", ["east"]))).status, 403, "a branch manager still can't");
  const made = await post(owner, "/api/staff", person("GM-North", "general_manager", ["north", "central"]));
  assert.equal(made.status, 201, JSON.stringify(made.body));
  const row = (await pool.query("SELECT m.role, m.chat_access FROM memberships m JOIN users u ON u.id=m.user_id WHERE u.display_name='GM-North'")).rows[0];
  assert.deepEqual(row, { role: "general_manager", chat_access: true });
  const first = await signIn("gmnorth@demo-salon.example", made.body.temporary_password);
  assert.equal(first.res.status, 200, "signs in with the temporary password (then must choose their own)");
});

test("edits branch managers at their branches; not the owner, another GM or other branches", async () => {
  const gm = await as(EMAIL.GM);
  const bmEast = (await pool.query("SELECT id FROM memberships WHERE id='m-BM-East'")).rows[0].id;
  const r = await put(gm, `/api/staff/${bmEast}`, { branch_ids: ["east", "west"] });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal((await put(gm, "/api/staff/m-BM-North", { branch_ids: ["north"] })).status, 403);
  assert.equal((await put(gm, "/api/staff/m-O1", { active: false })).status, 403);
  const gmNorth = (await pool.query("SELECT m.id FROM memberships m JOIN users u ON u.id=m.user_id WHERE u.display_name='GM-North'")).rows[0].id;
  assert.equal((await put(gm, `/api/staff/${gmNorth}`, { branch_ids: ["south"] })).status, 403);
  // someone who also works at a non-GM branch: only the GM's part may change; switching off is the owner's
  const owner = await as(EMAIL.O1);
  assert.equal((await post(owner, "/api/staff", person("R-Shared", "receptionist", ["south", "north"]))).status, 201);
  const shared = (await pool.query("SELECT m.id FROM memberships m JOIN users u ON u.id=m.user_id WHERE u.display_name='R-Shared'")).rows[0].id;
  const off = await put(gm, `/api/staff/${shared}`, { active: false });
  assert.equal(off.status, 403); assert.equal(off.body.error, "SHARED_STAFF_OWNER_ONLY");
  assert.equal((await put(gm, `/api/staff/${shared}`, { branch_ids: ["east"] })).status, 403, "can't take away the other branch");
});

test("WhatsApp switch: people only at their branches; shared people and other branches are the owner's", async () => {
  const gm = await as(EMAIL.GM);
  const r = await put(gm, "/api/staff/m-BM-West/chat-access", { on: false });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal((await pool.query("SELECT chat_access FROM memberships WHERE id='m-BM-West'")).rows[0].chat_access, false);
  assert.equal((await put(gm, "/api/staff/m-R-Central/chat-access", { on: false })).status, 403);
  const shared = (await pool.query("SELECT m.id FROM memberships m JOIN users u ON u.id=m.user_id WHERE u.display_name='R-Shared'")).rows[0].id;
  const s = await put(gm, `/api/staff/${shared}/chat-access`, { on: true });
  assert.equal(s.status, 403); assert.equal(s.body.error, "SHARED_STAFF_OWNER_ONLY");
  assert.equal((await put(await as(EMAIL.BME), "/api/staff/m-BM-West/chat-access", { on: true })).status, 403, "branch managers still can't");
});

test("services, closures and absences at their branches only; salon-wide services stay the owner's", async () => {
  const gm = await as(EMAIL.GM);
  assert.equal((await post(gm, "/api/services", { name: "Kids cut Tambaram", duration_minutes: 20, buffer_minutes: 0, price: 200, branch_id: "south" })).status, 201);
  const wide = await post(gm, "/api/services", { name: "Salon wide", duration_minutes: 20, buffer_minutes: 0, price: 200 });
  assert.equal(wide.status, 400, "with several branches a GM must pick one");
  assert.equal((await post(gm, "/api/services", { name: "Elsewhere", duration_minutes: 20, buffer_minutes: 0, price: 200, branch_id: "north" })).status, 403);
  assert.equal((await put(gm, "/api/services/haircut", { price: 1 })).status, 403, "salon-wide service");
  assert.equal((await put(gm, "/api/branches/south/services/haircut", { offered: false })).status, 200, "may switch it off at their branch");
  assert.equal((await post(gm, "/api/branches/west/closures", { name: "Paint job (test label)", start_date: "2026-12-09", end_date: "2026-12-09" })).status, 201);
  assert.equal((await post(gm, "/api/branches/north/closures", { name: "x", start_date: "2026-12-09", end_date: "2026-12-09" })).status, 403);
  assert.equal((await post(gm, "/api/absences", { stylist_id: "ST3", start_date: "2026-12-10", end_date: "2026-12-10", reason: "training" })).status, 201);
  assert.equal((await post(gm, "/api/absences", { stylist_id: "ST1", start_date: "2026-12-10", end_date: "2026-12-10", reason: "x" })).status, 403);
});

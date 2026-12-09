// Separate men's and women's services (developer decision 2026-11-30). Seed: "Haircut – Men" (haircut), Beard trim,
// "Hair colour – Men", "Haircut – Women", "Hair colour – Women" (colour), Bridal makeup (women), Head massage (everyone).
// The desk can save Men / Women / All on a customer (the same customers.gender WhatsApp saves); it only orders lists.
import { freshDb, pool, signIn, post, put, EMAIL } from "./helpers.js";
import { makeDeps } from "../src/services/whatsapp-db.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

before(async () => { await freshDb(); });
after(async () => { await pool.end(); });

const as = async (email) => (await signIn(email)).agent;
const genderOf = async (id) => (await pool.query("SELECT gender FROM customers WHERE id=$1", [id])).rows[0]?.gender;

test("seed: every demo service says who it's for; men's and women's haircuts are separate services", async () => {
  const rows = (await pool.query("SELECT id, name, audience FROM services WHERE org_id='demo' ORDER BY id")).rows;
  const by = Object.fromEntries(rows.map((r) => [r.id, r]));
  assert.deepEqual([by.haircut.name, by.haircut.audience], ["Haircut – Men", "men"]);
  assert.deepEqual([by["haircut-women"].name, by["haircut-women"].audience], ["Haircut – Women", "women"]);
  assert.equal(by["beard-trim"].audience, "men"); assert.equal(by.bridal.audience, "women"); assert.equal(by["head-massage"].audience, "all");
});

test("WhatsApp lists: men get men's + everyone's (everyone's last), women get women's + everyone's", async () => {
  const d = makeDeps({ id: "demo", name: "Demo Salon Co." });
  const men = (await d.listServices("men")).map((s) => s.name);
  const women = (await d.listServices("women")).map((s) => s.name);
  assert.ok(men.includes("Haircut – Men") && men.includes("Beard trim") && !men.includes("Haircut – Women"), men.join());
  assert.ok(women.includes("Haircut – Women") && !women.includes("Beard trim"), women.join());
  assert.equal(men.at(-1), "Head massage"); assert.equal(women.at(-1), "Head massage");
});

test("desk adds a customer with Man / Woman / Other (required, developer 2026-12-09); a bad value is refused", async () => {
  const rc = await as(EMAIL.RC);
  const a = await post(rc, "/api/customers", { display_name: "Test Man", phone: "+919000000301", branch_id: "central", gender: "men" });
  assert.equal(a.status, 201, JSON.stringify(a.body));
  assert.equal(await genderOf(a.body.id), "men");
  const b = await post(rc, "/api/customers", { display_name: "No choice", phone: "+919000000302", branch_id: "central" });
  assert.deepEqual([b.status, b.body.error], [400, "VALIDATION_FAILED"], "Man / Woman / Other must be chosen");
  const o = await post(rc, "/api/customers", { display_name: "Test Other", phone: "+919000000304", branch_id: "central", gender: "all" });
  assert.equal(o.status, 201, JSON.stringify(o.body));
  assert.equal(await genderOf(o.body.id), "all", "Other is stored as all: every service is shown");
  assert.equal((await post(rc, "/api/customers", { display_name: "Bad", phone: "+919000000303", gender: "kids" })).status, 400);
});

test("desk changes a customer's Men / Women; stylist 403; other salon 404; bad value 400; shows in bootstrap", async () => {
  const owner = await as(EMAIL.O1);
  const r = await put(owner, "/api/customers/C1/gender", { gender: "women" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await genderOf("C1"), "women");
  assert.equal((await owner.get("/api/bootstrap")).body.customers.find((c) => c.id === "C1").gender, "women");
  assert.equal((await put(await as(EMAIL.RC), "/api/customers/C1/gender", { gender: "all" })).status, 200);
  assert.equal(await genderOf("C1"), "all");
  assert.equal((await put(await as(EMAIL.ST1), "/api/customers/C1/gender", { gender: "men" })).status, 403);
  assert.equal((await put(owner, "/api/customers/X-C1/gender", { gender: "men" })).status, 404);
  assert.equal((await put(owner, "/api/customers/C1/gender", { gender: "kids" })).status, 400);
  assert.equal(await genderOf("C1"), "all");
});

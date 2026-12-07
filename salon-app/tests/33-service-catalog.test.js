// Sample service menu and combo packages (migration 020, developer 2026-12-07; TEST DATA from src/db/sample-catalog.js,
// loaded by `npm run seed:catalog`, never by the base seed). Checks: safe to run twice (no duplicates), existing services
// reused and kept, combos linked with "Beard Design or Classic Shave" as a choice, the screens get category /
// description / includes, and the owner edits category and description (with the change trail).
import { freshDb, pool, signIn, put, post, EMAIL } from "./helpers.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const { seedCatalog } = await import("../src/db/seed-catalog.js");
const { SAMPLE_SERVICES, SAMPLE_COMBOS } = await import("../src/db/sample-catalog.js");

before(async () => { await freshDb(); });
after(async () => { await pool.end(); });

const count = async (sql, p = []) => (await pool.query(sql, p)).rows[0].n;
const svc = async (name) => (await pool.query("SELECT * FROM services WHERE org_id='demo' AND lower(name)=lower($1)", [name])).rows[0];

test("the loader adds the sample menu once: a second run adds nothing; nothing existing is changed or deleted", async () => {
  const before = (await pool.query("SELECT id, name, price, duration_minutes, bookable_on_whatsapp, audience FROM services ORDER BY id")).rows;
  const first = await seedCatalog({ quiet: true });
  // Beard Trim and Head Massage already exist in the base seed (as "Beard trim", "Head massage"): reused
  assert.equal(first.reused, 2);
  assert.equal(first.added, SAMPLE_SERVICES.length + SAMPLE_COMBOS.length - 2);
  assert.equal(first.filled, 2, "the two reused services got a category and description");
  const links = await count("SELECT count(*)::int n FROM service_combo_items");
  assert.equal(first.links, links);
  const total = await count("SELECT count(*)::int n FROM services WHERE org_id='demo'");

  const second = await seedCatalog({ quiet: true });
  assert.deepEqual([second.added, second.filled, second.links], [0, 0, 0], "safe to run again");
  assert.equal(await count("SELECT count(*)::int n FROM services WHERE org_id='demo'"), total);
  assert.equal(await count("SELECT count(*)::int n FROM (SELECT lower(name) FROM services WHERE org_id='demo' GROUP BY 1 HAVING count(*) > 1) d"), 0, "no duplicate names");

  // existing rows keep their name, price, time, WhatsApp switch and audience
  for (const b of before) {
    const now = (await pool.query("SELECT id, name, price, duration_minutes, bookable_on_whatsapp, audience FROM services WHERE id=$1", [b.id])).rows[0];
    assert.deepEqual(now, b, b.name);
  }
  assert.equal(await count("SELECT count(*)::int n FROM services WHERE org_id='other'"), 1, "another salon is untouched");
  const beard = await svc("Beard Trim");
  assert.deepEqual([beard.name, Number(beard.price), beard.category], ["Beard trim", 150, "Beard and shave"]);
  // new sample services are not on WhatsApp (its list shows at most 10)
  assert.equal(await count("SELECT count(*)::int n FROM services WHERE org_id='demo' AND category IS NOT NULL AND bookable_on_whatsapp AND id NOT IN ($1,$2)", [beard.id, (await svc("Head massage")).id]), 0);
});

test("combos: one booking at the combo price, linked to their services in order; 'Beard Design or Classic Shave' is a choice", async () => {
  const fresh = await svc("Fresh Cut Combo");
  assert.deepEqual([fresh.category, fresh.duration_minutes, Number(fresh.price), fresh.audience], ["Combos", 90, 749, "men"]);
  const items = async (name) => (await pool.query(
    `SELECT s.name, i.choice_group FROM service_combo_items i JOIN services s ON s.id = i.item_id
      WHERE i.combo_id = (SELECT id FROM services WHERE org_id='demo' AND name=$1) ORDER BY i.position`, [name])).rows.map((r) => `${r.choice_group}:${r.name}`);
  assert.deepEqual(await items("Fresh Cut Combo"), ["1:Classic Haircut", "2:Beard trim", "3:Head Oil Massage", "4:Hair Wash and Styling"]);
  assert.deepEqual(await items("Wedding Groom Essential"),
    ["1:Classic Haircut", "2:Beard Design", "2:Classic Shave", "3:Full Arms De Tan", "4:Repair Hair Spa", "5:Gold Facial"]);
  const wge = await svc("Wedding Groom Essential");
  assert.match(wge.description, /Beard Design or Classic Shave/);
  assert.equal(await count("SELECT count(*)::int n FROM services WHERE org_id='demo' AND category='Combos'"), 16);
  // every combo is cheaper than its parts (first choice of each "or")
  for (const c of SAMPLE_COMBOS) {
    const parts = c.items.map((x) => SAMPLE_SERVICES.find((s) => s.name === (Array.isArray(x) ? x[0] : x)).price).reduce((a, b) => a + b, 0);
    assert.ok(c.price < parts, c.name);
  }
});

test("the screens get category, description and what a combo includes; a combo books like any service", async () => {
  const owner = (await signIn(EMAIL.O1)).agent;
  const boot = (await owner.get("/api/bootstrap")).body;
  const by = (name) => boot.services.find((s) => s.name === name);
  assert.deepEqual([by("Gold Facial").category, by("Gold Facial").description], ["Face care", "Full gold facial with massage and mask."]);
  assert.equal(by("Haircut – Men").category, null, "base services without a category stay as they were");
  assert.equal(by("Gold Facial").includes, undefined);
  const wge = by("Wedding Groom Essential");
  assert.deepEqual(wge.includes.map((x) => [boot.services.find((s) => s.id === x.id).name, x.group]),
    [["Classic Haircut", 1], ["Beard Design", 2], ["Classic Shave", 2], ["Full Arms De Tan", 3], ["Repair Hair Spa", 4], ["Gold Facial", 5]]);
  // a combo is booked at the desk like any service (one stylist, its total time): Wednesday 2 Dec 11:00 at Tambaram
  // (open every day) with ST3
  const r = await post(owner, "/api/appointments", { branch_id: "south", stylist_id: "ST3", customer_id: "C1",
    service_id: by("Fresh Cut Combo").id, local_date: "2026-12-02", local_time: "11:00" });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const a = (await pool.query("SELECT price_at_booking::float p, extract(epoch FROM end_at - start_at)/60 AS m FROM appointments WHERE id=$1", [r.body.id])).rows[0];
  assert.deepEqual([a.p, Number(a.m)], [749, 90]);
});

test("the owner sets and clears a category and description (change trail); too long is refused; a stylist sees no prices", async () => {
  const owner = (await signIn(EMAIL.O1)).agent;
  const id = (await svc("Haircut – Men")).id;
  let r = await put(owner, `/api/services/${id}`, { category: "  Haircuts ", description: "Our everyday men's cut." });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual([r.body.service.category, r.body.service.description], ["Haircuts", "Our everyday men's cut."]);
  const trail = (await pool.query("SELECT field FROM admin_changes WHERE entity='service' AND entity_id=$1 ORDER BY id", [id])).rows.map((x) => x.field);
  assert.deepEqual(trail.slice(-2), ["category", "description"]);
  r = await put(owner, `/api/services/${id}`, { category: "", description: null });
  assert.deepEqual([r.body.service.category, r.body.service.description], [null, null], "cleared");
  assert.equal((await put(owner, `/api/services/${id}`, { category: "x".repeat(41) })).status, 400);
  assert.equal((await put(owner, `/api/services/${id}`, { description: "x".repeat(301) })).status, 400);
  const made = await post(owner, "/api/services", { name: "Sample Threading", duration_minutes: 15, buffer_minutes: 0, price: 100,
    audience: "women", category: "Face care", description: "Eyebrow threading." });
  assert.equal(made.status, 201, JSON.stringify(made.body));
  assert.equal((await svc("Sample Threading")).category, "Face care");
  const st = (await (await signIn(EMAIL.ST1)).agent.get("/api/bootstrap")).body;
  assert.equal(st.services.find((s) => s.name === "Fresh Cut Combo").price, undefined);
});

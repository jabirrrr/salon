// Nearest branch by map (developer decision 2026-12-01, migration 016). A WhatsApp location pin, or a typed place
// that isn't a branch name (Google Geocoding, faked here: no network), gives the branches within their own km range,
// nearest first, by straight-line distance. Seed points (locality centres): Anna Nagar 13.085,80.2101; Chrompet
// 12.9516,80.1462; Tambaram 12.9249,80.1; Pallavaram 12.9675,80.1491; Vandalur 12.8913,80.081; all 5 km.
import { createHmac } from "node:crypto";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const SECRET = "test-app-secret-MMMM2525", PNID = "109876543210025";
const GITA = "+919000000210", HARI = "+919000000211";
process.env.META_VERIFY_TOKEN = "test-verify-token-MMMM"; process.env.META_APP_SECRET = SECRET;
process.env.META_ACCESS_TOKEN = "test-access-token-MMMM"; process.env.META_PHONE_NUMBER_ID = PNID;
process.env.WHATSAPP_ALLOWED_SENDERS = [GITA, HARI].join(", ");
delete process.env.WHATSAPP_OPEN_TO_ALL; delete process.env.WHATSAPP_PROVIDER;

const { freshDb, pool, request, signIn, put, EMAIL } = await import("./helpers.js");
const { fakeOutbox } = await import("../src/services/whatsapp-sender.js");
const { km, byDistance, setGeocoderForTests } = await import("../src/services/geo.js");

before(async () => {
  await freshDb();
  await pool.query("UPDATE orgs SET whatsapp_phone_number_id=$1 WHERE id='demo'", [PNID]);
});
after(async () => { setGeocoderForTests(null); await pool.end(); });

let n = 0;
const payload = (from, msg) => ({
  object: "whatsapp_business_account",
  entry: [{ id: "1", changes: [{ field: "messages", value: {
    messaging_product: "whatsapp", metadata: { display_phone_number: "15550000000", phone_number_id: PNID },
    messages: [{ from: from.slice(1), id: `wamid.M25-${++n}`, timestamp: "1", ...msg }] } }] }],
});
async function send(from, msg) {
  fakeOutbox.clear();
  const raw = JSON.stringify(payload(from, msg));
  const res = await request().post("/api/whatsapp/webhook").set("Content-Type", "application/json")
    .set("X-Hub-Signature-256", "sha256=" + createHmac("sha256", SECRET).update(raw).digest("hex")).send(raw);
  assert.equal(res.status, 200);
  return fakeOutbox.all().filter((m) => m.to === from).map((m) => m.body)[0] ?? "";
}
const say = (from, text) => send(from, { type: "text", text: { body: text } });
const pin = (from, lat, lng) => send(from, { type: "location", location: { latitude: lat, longitude: lng } });
/** A new customer up to the area question: name, then "Show all". */
async function toArea(who, name) {
  await say(who, "Hi"); await say(who, name);
  assert.match(await say(who, "3"), /^Which area are you in\? Send your location/);
}

test("distance: straight line in km; branches without a map point are left out; each branch's own range", () => {
  assert.equal(km({ lat: 12.9249, lng: 80.1 }, { lat: 12.9249, lng: 80.1 }), 0);
  const d = km({ lat: 12.9249, lng: 80.1 }, { lat: 13.085, lng: 80.2101 });
  assert.ok(d > 20 && d < 22, String(d));                                          // Tambaram -> Anna Nagar ≈ 21 km
  const r = byDistance({ lat: 12.93, lng: 80.11 }, [
    { id: "a", name: "A", lat: 12.9249, lng: 80.1, range_km: "5" }, { id: "b", name: "B", lat: null, lng: null },
    { id: "c", name: "C", lat: 13.085, lng: 80.2101, range_km: 30 }]);
  assert.deepEqual(r.all.map((b) => b.id), ["a", "c"]);
  assert.deepEqual(r.inRange.map((b) => b.id), ["a", "c"], "C serves 30 km");
});

test("location pin near Tambaram: the one branch in range, with its distance, then its services; the point is not stored", async () => {
  await toArea(GITA, "Gita K");
  const r = await pin(GITA, 12.9229, 80.1275);                                      // East Tambaram side
  assert.match(r, /^These branches are near your location\. Which one would you like\?\n1 Tambaram · [\d.]+ km\n2 (Chrompet|Pallavaram) · [\d.]+ km/);
  const pick = await say(GITA, "1");
  assert.match(pick, /^Your branch: Tambaram/);
  const stored = (await pool.query("SELECT body FROM whatsapp_messages WHERE direction='in' AND body LIKE '%Location%'")).rows.map((x) => x.body);
  assert.deepEqual(stored, ["📍 Location shared"], "staff see that a location was shared, never the point");
  const ctx = JSON.stringify((await pool.query("SELECT context FROM whatsapp_sessions WHERE sender_e164=$1", [GITA])).rows[0].context);
  assert.doesNotMatch(ctx, /12\.92|80\.12/, "the customer's point is not kept in the chat state");
});

test("location pin with exactly one branch in range → straight to its services", async () => {
  await toArea(HARI, "Hari P");
  const r = await pin(HARI, 13.09, 80.21);                                          // Anna Nagar
  assert.match(r, /^Your nearest branch is Anna Nagar \(1 Example Street, Anna Nagar\), [\d.]+ km from your location\.\nWhich service would you like\?/);
});

test("location far from every branch → says so and lists all branches nearest first, with km", async () => {
  await say(HARI, "hi"); assert.match(await say(HARI, "1"), /^Which area are you in\?/);
  const r = await pin(HARI, 12.6, 79.9);                                            // ~40 km south-west
  assert.match(r, /^None of our branches is close to your location\. Here they are, nearest first:\n1 Vandalur · [\d.]+ km\n/);
  assert.equal(r.split("\n").filter((l) => /^\d /.test(l)).length, 5);
});

test("typed place that isn't a branch name → Google finds it → nearest branch; Google can't → the branch list", async () => {
  const asked = [];
  setGeocoderForTests((q) => { asked.push(q); return q.includes("MIT") ? { lat: 12.9487, lng: 80.1395 } : null; });   // near Chrompet
  try {
    await say(HARI, "hi"); await say(HARI, "1");
    const r = await say(HARI, "MIT Gate, near the bus stop");
    assert.match(r, /near that place|from that place/);
    assert.match(r, /Chrompet/);
    await say(HARI, "hi"); await say(HARI, "1");
    assert.match(await say(HARI, "tambaram"), /^Your branch: Tambaram/, "a branch name never goes to Google");
    assert.ok(!asked.includes("tambaram"));
    await say(HARI, "hi"); await say(HARI, "1");
    assert.match(await say(HARI, "Nowhere Street 99"), /^Sorry, I couldn't find that place\. Please choose a branch:\n1 Anna Nagar \(1 Example Street, Anna Nagar\)\n/);
  } finally { setGeocoderForTests(null); }
});

test("a branch with no map point is only found by its name or the list; with no points at all, a pin gets the branch list", async () => {
  await pool.query("UPDATE branches SET lat=NULL, lng=NULL WHERE org_id='demo'");
  try {
    await say(GITA, "hi"); await say(GITA, "1");
    assert.match(await pin(GITA, 12.9229, 80.1275), /^Please choose a branch:\n1 Anna Nagar \(/);
  } finally {
    await pool.query(`UPDATE branches b SET lat=v.lat, lng=v.lng FROM (VALUES ('north',13.085,80.2101),('central',12.9516,80.1462),
      ('south',12.9249,80.1),('east',12.9675,80.1491),('west',12.8913,80.081)) v(id,lat,lng) WHERE b.id=v.id`);
  }
});

test("map point and range: owner any branch, a manager their own (change trail); bad values 400; other branch 403; receptionist 403", async () => {
  const owner = (await signIn(EMAIL.O1)).agent;
  const ok = await put(owner, "/api/branches/south/map", { lat: 12.92494, lng: 80.10001, range_km: 6.5 });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  const row = (await pool.query("SELECT lat, lng, range_km FROM branches WHERE id='south'")).rows[0];
  assert.deepEqual([row.lat, row.lng, Number(row.range_km)], [12.92494, 80.10001, 6.5]);
  assert.equal((await owner.get("/api/bootstrap")).body.branches.find((b) => b.id === "south").rangeKm, 6.5);
  const trail = (await pool.query("SELECT field FROM admin_changes WHERE entity='branch' AND entity_id='south' AND field='map'")).rows;
  assert.equal(trail.length, 1);
  for (const bad of [{ lat: 95, lng: 80, range_km: 5 }, { lat: 12.9, lng: 80.1, range_km: 0.2 }, { lat: 12.9, lng: 80.1, range_km: 2.3 },
    { lat: 0, lng: 0, range_km: 5 }, { lat: "12.9", lng: 80.1, range_km: 5 }, { lat: 12.9, lng: 80.1 }])
    assert.equal((await put(owner, "/api/branches/south/map", bad)).status, 400, JSON.stringify(bad));
  const bm = (await signIn(EMAIL.BMC)).agent;                                       // Chrompet's manager
  assert.equal((await put(bm, "/api/branches/central/map", { lat: 12.9516, lng: 80.1462, range_km: 4 })).status, 200);
  assert.equal((await put(bm, "/api/branches/south/map", { lat: 12.9, lng: 80.1, range_km: 4 })).status, 403);
  assert.equal((await put((await signIn(EMAIL.RC)).agent, "/api/branches/central/map", { lat: 12.9, lng: 80.1, range_km: 4 })).status, 403);
  assert.equal((await put((await signIn(EMAIL.XO)).agent, "/api/branches/central/map", { lat: 12.9, lng: 80.1, range_km: 4 })).status, 404);
});

// WhatsApp booking flow v2 (developer decision 2026-11-27, migration 011): name -> gender (asked once, saved) ->
// area (matched to the branches' areas, never stored) -> nearest branch -> service (filtered by audience, with its
// price) -> preferred stylist (A2, 2026-12-04; "1 Any stylist" here) -> next free times at that branch -> summary ->
// 1 Confirm / 2 Other times / 3 Not now.
// No network: the fake sender records messages (NODE_ENV=test). Every name, number and secret here is made up.
import { createHmac } from "node:crypto";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const SECRET = "test-app-secret-GGGG7777", PNID = "109876543210019";
const MEERA = "+919000000190", ARJUN = "+919000000191", NILA = "+919000000192", VIKRAM = "+919000000193", TARA = "+919000000194", RIYA = "+919000000195";
process.env.META_VERIFY_TOKEN = "test-verify-token-GGGG"; process.env.META_APP_SECRET = SECRET;
process.env.META_ACCESS_TOKEN = "test-access-token-GGGG"; process.env.META_PHONE_NUMBER_ID = PNID;
process.env.WHATSAPP_ALLOWED_SENDERS = [MEERA, ARJUN, NILA, VIKRAM, TARA, RIYA].join(", ");
delete process.env.WHATSAPP_OPEN_TO_ALL; delete process.env.WHATSAPP_PROVIDER;

const { freshDb, pool, request, signIn, put, post: apiPost, EMAIL } = await import("./helpers.js");
const { fakeOutbox } = await import("../src/services/whatsapp-sender.js");
const { matchBranches, normArea } = await import("../src/services/whatsapp-chat.js");

before(async () => {
  await freshDb();
  await pool.query("UPDATE orgs SET whatsapp_phone_number_id=$1 WHERE id='demo'", [PNID]);
});
after(async () => { await pool.end(); });

let n = 0;
const payload = (from, text) => ({
  object: "whatsapp_business_account",
  entry: [{ id: "1", changes: [{ field: "messages", value: {
    messaging_product: "whatsapp", metadata: { display_phone_number: "15550000000", phone_number_id: PNID },
    messages: [{ from: from.slice(1), id: `wamid.V2-${++n}`, timestamp: "1", type: "text", text: { body: text } }] } }] }],
});
async function say(from, text) {
  fakeOutbox.clear();
  const raw = JSON.stringify(payload(from, text));
  const res = await request().post("/api/whatsapp/webhook").set("Content-Type", "application/json")
    .set("X-Hub-Signature-256", "sha256=" + createHmac("sha256", SECRET).update(raw).digest("hex")).send(raw);
  assert.equal(res.status, 200);
  const out = fakeOutbox.all().filter((m) => m.to === from).map((m) => m.body);
  assert.equal(out.length, 1, "one reply per message");
  return out[0];
}
const lineNo = (text, word) => text.split("\n").find((x) => x.includes(word))?.split(" ")[0] ?? null;
const choices = (text) => text.split("\n").filter((l) => /^\d+ /.test(l));
const customer = async (phone) => (await pool.query("SELECT * FROM customers WHERE org_id='demo' AND phone_e164=$1", [phone])).rows[0];
const bookingsOf = async (cid) => (await pool.query("SELECT * FROM appointments WHERE customer_id=$1 AND status='booked'", [cid])).rows;
/** Known customer with a saved gender: menu -> Book -> area -> the service list. */
async function servicesFor(who, area) {
  await say(who, "hi");
  assert.match(await say(who, "1"), /^Which area are you in\?/);
  return say(who, area);
}

// ---------- area matching (pure) ----------
test("area matching: case, spaces, dots and hyphens ignored; one typo for 4–6 letters, two for 7+; exact wins", () => {
  const B = [
    { id: "central", areas: ["T. Nagar", "Mylapore"] }, { id: "south", areas: ["Tambaram", "Chrompet"] },
    { id: "east", areas: ["Adyar", "Velachery"] }, { id: "west", areas: ["K.K. Nagar", "Porur"] },
  ];
  const ids = (q) => matchBranches(q, B).map((b) => b.id);
  assert.equal(normArea(" K.K. - Nagar "), "kknagar");
  assert.deepEqual(ids("tambaram"), ["south"]);
  assert.deepEqual(ids("TAMBARAM "), ["south"]);
  assert.deepEqual(ids("t nagar"), ["central"]);
  assert.deepEqual(ids("TNagar"), ["central"]);
  assert.deepEqual(ids("kk-nagar"), ["west"]);
  assert.deepEqual(ids("Tambram"), ["south"]);          // 8 letters, 1 missing
  assert.deepEqual(ids("Tanbaramm"), ["south"]);        // 2 typos on 8 letters
  assert.deepEqual(ids("Adyr"), ["east"]);              // 5 letters, 1 missing
  assert.deepEqual(ids("Adr"), []);                     // 2 off on 5 letters: too far
  assert.deepEqual(ids("Prur"), ["west"]);              // Porur (5): 1 off
  assert.deepEqual(ids("Purr"), []);                    // Porur: 2 off
  assert.deepEqual(ids("Mars Colony"), []);
  assert.deepEqual(ids(""), []);
  assert.deepEqual(matchBranches("Adyar", [...B, { id: "north", areas: ["adyar"] }]).map((b) => b.id), ["east", "north"]);
});

// ---------- the whole new flow ----------
test("new customer: name → gender → area → nearest branch → service → stylist → times → summary → Confirm → booked at that branch", async () => {
  assert.match(await say(MEERA, "Hello"), /What's your name\?/);
  assert.equal(await say(MEERA, "Meera Iyer"), "Thanks, Meera Iyer! Which services should I show you?\n1 Men\n2 Women\n3 Show all");
  assert.equal(await say(MEERA, "2"), "Which area are you in? Send your location (📎 → Location), choose your branch, or type your area or address (for example Selaiyur or Pammal).\n" +
    "1 Anna Nagar\n2 Chrompet\n3 Pallavaram\n4 Tambaram\n5 Vandalur");
  assert.equal((await customer(MEERA)).gender, "women");
  const services = await say(MEERA, "selaiyur");
  assert.match(services, /^Your nearest branch is Tambaram \(3 Demo Lane, Tambaram\)\.\nWhich service would you like\?\n/);
  assert.equal(await say(MEERA, lineNo(services, "Haircut – Women")), "Do you have a preferred stylist? Choose one, or type their name.\n1 Any stylist\n2 ST3");
  const times = await say(MEERA, "1");
  assert.match(times, /^Here are the next free times for Haircut – Women at Tambaram:\n/);
  const list = choices(times);
  assert.ok(list.length >= 5 && list.length <= 10, `between 5 and 10 times (${list.length})`);
  for (const l of list) assert.match(l, /^\d+ \w{3} \d{1,2} \w{3} · \d{1,2}:\d\d [AP]M · ST3$/);
  assert.ok(new Set(list.map((l) => l.split(" · ")[0].replace(/^\d+ /, ""))).size >= 2, "the list spans more than one day (no day step)");
  const summary = await say(MEERA, "2");
  const pickedDay = list[1].replace(/^2 /, "").split(" · ");
  assert.equal(summary, `Haircut – Women (45 min · ₹600) at Tambaram, 3 Demo Lane, Tambaram — ${pickedDay[0]}, ${pickedDay[1]} with ST3. Shall I book it?\n1 Confirm\n2 Other times\n3 Not now`);
  const c = await customer(MEERA);
  assert.equal((await bookingsOf(c.id)).length, 0, "nothing booked before Confirm");
  assert.match(await say(MEERA, "1"), /^You're booked! ✅ Haircut – Women \(45 min · ₹600\), .+ at Tambaram with ST3\.\n📍 3 Demo Lane, Tambaram .+\nNeed to change it\? Tap Request a change, or call Tambaram on \+919000000103\.\n1 Book another\n2 My bookings\n3 Request a change$/);
  const mine = await bookingsOf(c.id);
  assert.equal(mine.length, 1);
  assert.equal(mine[0].branch_id, "south"); assert.equal(mine[0].staff_id, "ST3"); assert.equal(mine[0].source, "whatsapp"); assert.equal(mine[0].service_id, "haircut-women");
});

test("area question: the branches come as a WhatsApp list; tapping one goes straight to its services (no typing)", async () => {
  await say(RIYA, "Hi"); await say(RIYA, "Riya P");
  fakeOutbox.clear();
  await say(RIYA, "2");                                                        // women -> the area question
  const sent = fakeOutbox.all().filter((m) => m.to === RIYA).at(-1);
  assert.equal(sent.interactive?.type, "list", "sent with a Choose list button");
  assert.deepEqual(sent.interactive.action.sections[0].rows.map((r) => [r.id, r.title]),
    [["1", "Anna Nagar"], ["2", "Chrompet"], ["3", "Pallavaram"], ["4", "Tambaram"], ["5", "Vandalur"]]);
  assert.match(sent.interactive.body.text, /or type your area/);
  const services = await say(RIYA, "4");                                       // a tap sends the row id, like typing 4
  assert.match(services, /^Your branch: Tambaram \(3 Demo Lane, Tambaram\)\.\nWhich service would you like\?/);
});

test("gender is asked once only: the next booking goes straight to the area", async () => {
  assert.match(await say(MEERA, "1"), /^Which area are you in\?/);              // "1 Book another" after the confirmation
  assert.match(await say(MEERA, "book"), /^Which area are you in\?/);
  assert.equal((await customer(MEERA)).gender, "women");
});

test("area with a typo still finds the branch; the typed area is kept only as the chat message (30 days), nowhere else", async () => {
  const services = await say(MEERA, "Anakaputur");
  assert.match(services, /^Your nearest branch is Pallavaram \(4 Model Street, Pallavaram\)\./);
  // not in the session or the customer; since 015 (takeover) only as the customer's own message in their chat
  for (const [sql, what] of [
    ["SELECT count(*)::int n FROM whatsapp_sessions WHERE context::text ILIKE '%anakaputur%'", "session"],
    ["SELECT count(*)::int n FROM customers c WHERE row_to_json(c)::text ILIKE '%anakaputu%'", "customer"],
    ["SELECT count(*)::int n FROM whatsapp_messages WHERE body ILIKE '%anakaputur%' AND NOT (direction='in' AND chat_id IS NOT NULL)", "message log outside the chat"],
  ]) assert.equal((await pool.query(sql)).rows[0].n, 0, `area text found in the ${what}`);
  const cols = (await pool.query("SELECT table_name, column_name FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('customers','whatsapp_sessions') AND column_name ILIKE '%area%'")).rows;
  assert.deepEqual(cols, [], "no area column on customers or sessions");
});

test("unknown area → told so, then every active branch of the salon with its area hints; the chosen branch's times only", async () => {
  await say(ARJUN, "Hi"); await say(ARJUN, "Arjun Rao");
  assert.match(await say(ARJUN, "1"), /^Which area are you in\?/);              // men
  const r = await say(ARJUN, "Mars Colony");
  assert.equal(r, "Sorry, I couldn't find a branch for that area. Please choose a branch:\n" +
    "1 Anna Nagar (Anna Nagar, Kilpauk, Mogappair, Aminjikarai, Perambur)\n2 Chrompet (Chrompet, Chromepet, Hasthinapuram, Radha Nagar, Nemilichery)\n" +
    "3 Pallavaram (Pallavaram, Pammal, Anakaputhur, Pozhichalur, Zamin Pallavaram)\n4 Tambaram (Tambaram, East Tambaram, West Tambaram, Selaiyur, Camp Road)\n" +
    "5 Vandalur (Vandalur, Perungalathur, Urapakkam, Mannivakkam, Kolapakkam)");
  assert.doesNotMatch(r, /X-Main/, "never another salon's branch");
  assert.match(await say(ARJUN, "9"), /^Please reply with the number of a branch:\n1 Anna Nagar/);
  const services = await say(ARJUN, "5");
  assert.match(services, /^Your branch: Vandalur \(5 Mock Road, Vandalur\)\.\nWhich service/);
  assert.match(await say(ARJUN, lineNo(services, "Haircut")), /^Do you have a preferred stylist\?.*\n1 Any stylist\n2 ST5$/);
  const times = await say(ARJUN, "1");
  assert.match(times, /at Vandalur:/);
  for (const l of choices(times)) assert.match(l, / · ST5$/);
  const { context } = (await pool.query("SELECT context FROM whatsapp_sessions WHERE sender_e164=$1", [ARJUN])).rows[0];
  assert.ok(context.slots.every((s) => s.branch_id === "west"));
});

test("an area two branches serve → those two to choose from", async () => {
  const owner = (await signIn(EMAIL.O1)).agent;
  assert.equal((await put(owner, "/api/branches/east/areas", { areas: ["Pallavaram", "Pammal", "Anakaputhur", "Pozhichalur", "Zamin Pallavaram", "Tambaram"] })).status, 200);
  try {
    await say(ARJUN, "hi"); await say(ARJUN, "1");
    const r = await say(ARJUN, "tambaram");
    assert.equal(r, "These branches serve that area. Which one would you like?\n1 Pallavaram (4 Model Street, Pallavaram)\n2 Tambaram (3 Demo Lane, Tambaram)");
    assert.match(await say(ARJUN, "2"), /^Your branch: Tambaram/);
  } finally {
    await put(owner, "/api/branches/east/areas", { areas: ["Pallavaram", "Pammal", "Anakaputhur", "Pozhichalur", "Zamin Pallavaram"] });
  }
});

test("audience: women see women's + everyone's services, men see men's + everyone's, 'Show all' sees all", async () => {
  await pool.query("UPDATE services SET bookable_on_whatsapp=true WHERE id='bridal'");                    // audience 'women' (seed)
  try {
    const women = await servicesFor(MEERA, "Tambaram");
    assert.match(women, /Bridal makeup/); assert.match(women, /Haircut – Women/); assert.doesNotMatch(women, /Beard trim|Haircut – Men/);
    const men = await servicesFor(ARJUN, "Tambaram");
    assert.match(men, /Beard trim/); assert.match(men, /Haircut – Men/); assert.doesNotMatch(men, /Bridal|Haircut – Women/);
    await say(NILA, "Hi"); await say(NILA, "Nila Das");
    assert.match(await say(NILA, "3"), /Which area/);
    const all = await say(NILA, "Tambaram");
    assert.match(all, /Beard trim/); assert.match(all, /Bridal makeup/); assert.match(all, /Haircut/);
    assert.equal((await customer(NILA)).gender, "all");
  } finally {
    await pool.query("UPDATE services SET bookable_on_whatsapp=false WHERE id='bridal'");
  }
});

test("summary: 2 Other times → a fresh list; 3 Not now (or the word cancel) → menu, nothing booked", async () => {
  await say(VIKRAM, "Hi"); await say(VIKRAM, "Vikram S"); await say(VIKRAM, "1");
  const services = await say(VIKRAM, "Selaiyur");
  assert.match(await say(VIKRAM, lineNo(services, "Hair colour – Men")), /preferred stylist/);   // Vikram chose Men
  const first = await say(VIKRAM, "1");                                       // Any stylist
  assert.match(first, /free times for Hair colour – Men at Tambaram/);
  assert.match(await say(VIKRAM, "1"), /^Hair colour – Men \(60 min · ₹900\) at Tambaram, 3 Demo Lane, Tambaram — .+ Shall I book it\?/);
  const again = await say(VIKRAM, "2");
  assert.match(again, /^Here are the next free times for Hair colour – Men at Tambaram:/);
  assert.deepEqual(choices(again), choices(first), "nothing changed in between, so the same times");
  assert.match(await say(VIKRAM, "3"), /^Hair colour – Men \(60 min · ₹900\) at Tambaram/);
  assert.equal(await say(VIKRAM, "3"), "OK, nothing is booked. What would you like to do?\n1 Book\n2 My bookings\n3 Help\n(Reply with a number)");
  const c = await customer(VIKRAM);
  assert.equal((await bookingsOf(c.id)).length, 0);
  // the word "cancel" on the summary cancels this booking-in-progress (not the "call the branch" reply)
  await say(VIKRAM, "1"); await say(VIKRAM, "Selaiyur"); await say(VIKRAM, "1"); await say(VIKRAM, "1");
  assert.match(await say(VIKRAM, "1"), /Shall I book it\?/);
  assert.match(await say(VIKRAM, "Cancel"), /^OK, nothing is booked\./);
  assert.equal((await bookingsOf(c.id)).length, 0);
  // and a reply that is none of the three asks again
  await say(VIKRAM, "1"); await say(VIKRAM, "Selaiyur"); await say(VIKRAM, "1"); await say(VIKRAM, "1"); await say(VIKRAM, "1");
  assert.match(await say(VIKRAM, "maybe"), /^Please reply 1 to book it, 2 for other times or 3 for not now\.\n1 Confirm\n2 Other times\n3 Not now$/);
});

test("the time list skips times that overlap the customer's own booking at another branch", async () => {
  await say(TARA, "Hi"); await say(TARA, "Tara M");
  assert.match(await say(TARA, "3"), /Which area/);
  const c = await customer(TARA);
  // Tara already sits with ST3 at South on Wed 2 Dec 11:00–11:45 (IST)
  await pool.query(
    `INSERT INTO appointments (org_id, branch_id, staff_id, customer_id, service_id, start_at, end_at, block_end_at, status, source, created_by, price_at_booking)
     VALUES ('demo','south','ST3',$1,'haircut','2026-12-02T05:30:00Z','2026-12-02T06:15:00Z','2026-12-02T06:15:00Z','booked','front_desk','m-O1',400)`, [c.id]);
  const services = await say(TARA, "radha nagar");
  assert.match(services, /^Your nearest branch is Chrompet/);
  assert.match(await say(TARA, lineNo(services, "Haircut")), /preferred stylist/);
  const wed = choices(await say(TARA, "1")).filter((l) => l.includes("Wed 2 Dec")).map((l) => l.replace(/^\d+ /, ""));
  // Chrompet (id central) is closed Mon–Tue and has no time left on Sunday evening, so Wednesday comes first: ST1 from 10:00
  assert.ok(wed.includes("Wed 2 Dec · 10:00 AM · ST1"), wed.join(" | "));
  assert.ok(!wed.includes("Wed 2 Dec · 10:45 AM · ST1") && !wed.includes("Wed 2 Dec · 11:30 AM · ST1"), "10:45 and 11:30 overlap her 11:00 booking");
  assert.ok(wed.includes("Wed 2 Dec · 12:15 PM · ST1"), wed.join(" | "));
});

// ---------- owner settings ----------
test("PUT /api/branches/:id/areas: owner only (403 others), 404 other salon, 400 bad input, change trail, shown in bootstrap", async () => {
  const owner = (await signIn(EMAIL.O1)).agent;
  const bm = (await signIn(EMAIL.BMN)).agent;   // BM-2: North's manager can't change Central (Central's own may)
  assert.equal((await put(bm, "/api/branches/central/areas", { areas: ["Egmore"] })).status, 403);
  assert.equal((await put(owner, "/api/branches/xmain/areas", { areas: ["Egmore"] })).status, 404);
  assert.equal((await put(owner, "/api/branches/nope/areas", { areas: ["Egmore"] })).status, 404);
  assert.equal((await put(owner, "/api/branches/central/areas", { areas: ["x"] })).status, 400);
  assert.equal((await put(owner, "/api/branches/central/areas", { areas: ["<script>"] })).status, 400);
  assert.equal((await put(owner, "/api/branches/central/areas", { areas: "Egmore" })).status, 400);
  const ok = await put(owner, "/api/branches/central/areas", { areas: ["Chrompet", "Hasthinapuram", "Radha Nagar", "Egmore", " egmore "] });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.deepEqual(ok.body.areas, ["Chrompet", "Hasthinapuram", "Radha Nagar", "Egmore"], "trimmed, a repeat dropped");
  const trail = (await pool.query("SELECT field, old_value, new_value FROM admin_changes WHERE entity='branch' AND entity_id='central' ORDER BY id")).rows.at(-1);
  assert.equal(trail.field, "areas"); assert.deepEqual(trail.new_value, ok.body.areas);
  const boot = (await owner.get("/api/bootstrap")).body;
  assert.deepEqual(boot.branches.find((b) => b.id === "central").areas, ok.body.areas);
  assert.deepEqual(boot.branches.find((b) => b.id === "south").areas, ["Tambaram", "East Tambaram", "West Tambaram", "Selaiyur", "Camp Road"]);
  assert.equal(boot.customers.find((c) => c.phone === MEERA).gender, "women");
  assert.equal(boot.customers.find((c) => c.id === "C2").gender, null);
  assert.equal(boot.services.find((s) => s.id === "bridal").audience, "women");
  // the chat uses the new list at once
  await say(NILA, "hi"); await say(NILA, "1");
  assert.match(await say(NILA, "Egmor"), /^Your nearest branch is Chrompet/);
});

test("service audience: owner sets it on create and edit (change trail); bad value 400; manager 403", async () => {
  const owner = (await signIn(EMAIL.O1)).agent;
  const bm = (await signIn(EMAIL.BMC)).agent;
  const created = await apiPost(owner, "/api/services", { name: "Threading", duration_minutes: 15, buffer_minutes: 0, price: 100, audience: "women" });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const id = created.body.id;
  assert.equal((await pool.query("SELECT audience FROM services WHERE id=$1", [id])).rows[0].audience, "women");
  assert.equal((await apiPost(owner, "/api/services", { name: "Other", duration_minutes: 15, buffer_minutes: 0, price: 1, audience: "kids" })).status, 400);
  const plain = await apiPost(owner, "/api/services", { name: "Scalp care", duration_minutes: 15, buffer_minutes: 0, price: 150 });
  assert.equal((await pool.query("SELECT audience FROM services WHERE id=$1", [plain.body.id])).rows[0].audience, "all", "default: everyone");
  const edit = await put(owner, `/api/services/${id}`, { audience: "all" });
  assert.equal(edit.status, 200); assert.equal(edit.body.service.audience, "all");
  const t = (await pool.query("SELECT field, old_value, new_value FROM admin_changes WHERE entity='service' AND entity_id=$1 ORDER BY id", [id])).rows.at(-1);
  assert.deepEqual([t.field, t.old_value, t.new_value], ["audience", "women", "all"]);
  assert.equal((await put(owner, `/api/services/${id}`, { audience: "kids" })).status, 400);
  assert.equal((await put(bm, `/api/services/${id}`, { audience: "men" })).status, 403);
});

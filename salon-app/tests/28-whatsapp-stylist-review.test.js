// Part A (developer 2026-12-04): WhatsApp prices (A1), preferred stylist (A2), stylist rating then the branch's Google
// review link for everyone (A3), and more than 10 branches (A4). Through the Meta door; no network (fake sender).
// Every name, number and link here is made up (+91 90000 00xxx).
import { createHmac } from "node:crypto";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const SECRET = "test-app-secret-PPPP2828", PNID = "109876543210028";
const ASHA = "+919000000001", MANI = "+919000000240", LEELA = "+919000000241", OMAR = "+919000000242";
process.env.META_VERIFY_TOKEN = "test-verify-token-PPPP"; process.env.META_APP_SECRET = SECRET;
process.env.META_ACCESS_TOKEN = "test-access-token-PPPP"; process.env.META_PHONE_NUMBER_ID = PNID;
process.env.WHATSAPP_ALLOWED_SENDERS = [ASHA, MANI, LEELA, OMAR].join(", ");
delete process.env.WHATSAPP_OPEN_TO_ALL; delete process.env.WHATSAPP_PROVIDER; delete process.env.KAPSO_PHONE_NUMBER_ID;

const { freshDb, pool, request, signIn, ORIGIN, EMAIL, useFakePlaces } = await import("./helpers.js");
useFakePlaces();                                   // "Selaiyur" -> Google (faked) -> Tambaram
const { fakeOutbox } = await import("../src/services/whatsapp-sender.js");
const { rupees, matchStylists, serviceLine } = await import("../src/services/whatsapp-chat.js");
const { km } = await import("../src/services/geo.js");

let owner;
before(async () => {
  await freshDb();
  await pool.query("UPDATE orgs SET whatsapp_phone_number_id=$1 WHERE id='demo'", [PNID]);
  owner = (await signIn(EMAIL.O1)).agent;
});
after(async () => { await pool.end(); });

let n = 0;
const payload = (from, text) => ({
  object: "whatsapp_business_account",
  entry: [{ id: "1", changes: [{ field: "messages", value: {
    messaging_product: "whatsapp", metadata: { display_phone_number: "15550000000", phone_number_id: PNID },
    messages: [{ from: from.slice(1), id: `wamid.P28-${++n}`, timestamp: "1", type: "text", text: { body: text } }] } }] }],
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
const session = async (who) => (await pool.query("SELECT state, context FROM whatsapp_sessions WHERE sender_e164=$1", [who])).rows[0];
const P = { chrompet: { lat: 12.9516, lng: 80.1462 }, tambaram: { lat: 12.9249, lng: 80.1 }, annaNagar: { lat: 13.085, lng: 80.2101 }, pallavaram: { lat: 12.9675, lng: 80.1491 } };
const kmText = (a, b) => { const d = km(a, b); return d >= 10 ? String(Math.round(d)) : String(d); };
/** Known customer: menu -> Book -> (gender: Show all) -> area -> service -> the stylist question. */
async function stylistsFor(who, area, service) {
  await say(who, "hi");
  let r = await say(who, "1");
  if (/Which services should I show you/.test(r)) r = await say(who, "3");
  assert.match(r, /^Which area are you in\?/);
  const services = await say(who, area);
  assert.match(services, /Which service would you like\?/);
  return say(who, lineNo(services, service));
}

// ---------- pure helpers ----------
test("A1 rupees(): ₹, Indian digit grouping, no decimals for whole rupees; the service line", () => {
  assert.equal(rupees("400.00"), "₹400");
  assert.equal(rupees(1800), "₹1,800");
  assert.equal(rupees("150000.00"), "₹1,50,000");
  assert.equal(rupees(12345678), "₹1,23,45,678");
  assert.equal(rupees("1234.5"), "₹1,234.50");
  assert.equal(rupees(0), "₹0");
  assert.equal(rupees(null), ""); assert.equal(rupees("abc"), "");
  assert.equal(serviceLine({ name: "Haircut – Men", minutes: 45, price: "300.00" }), "Haircut – Men (45 min · ₹300)");
  assert.equal(serviceLine({ name: "Shave", minutes: 15 }), "Shave (15 min)", "no price known: left out");
});

test("A2 matchStylists(): spaces, dots, hyphens and case ignored; one word of the name; small typos; ST1 is not ST2", () => {
  const S = [{ id: "a", name: "ST1" }, { id: "b", name: "ST2" }, { id: "c", name: "Priya Raman" }, { id: "d", name: "Priya S" }, { id: "e", name: "Karthikeyan" }];
  const ids = (q) => matchStylists(q, S).map((x) => x.id);
  assert.deepEqual(ids("st 2"), ["b"]); assert.deepEqual(ids("ST-2"), ["b"]); assert.deepEqual(ids("st1."), ["a"]);
  assert.deepEqual(ids("st3"), [], "3 letters: no typo allowed");
  assert.deepEqual(ids("Priya Raman"), ["c"]);
  assert.deepEqual(ids("priya"), ["c", "d"], "a first name two stylists share: both");
  assert.deepEqual(ids("Raman"), ["c"]);
  assert.deepEqual(ids("Karthikeyen"), ["e"], "1 typo on 11 letters");
  assert.deepEqual(ids("x"), []); assert.deepEqual(ids(""), []);
});

// ---------- A1 prices in the chat ----------
test("A1: every service line shows its price; also the re-list, the summary and the confirmation", async () => {
  await say(MANI, "Hi"); await say(MANI, "Mani K");
  assert.match(await say(MANI, "1"), /^Which area are you in\?/);                 // men
  const services = await say(MANI, "Selaiyur");
  const lines = "1 Beard trim (20 min · ₹150)\n2 Hair colour – Men (60 min · ₹900)\n3 Haircut – Men (45 min · ₹400)\n4 Head massage (30 min · ₹300)";
  assert.equal(choices(services).join("\n"), lines);
  assert.equal(await say(MANI, "nine"), `Please reply with the number of a service:\n${lines}`);
  assert.equal(await say(MANI, "3"), "Do you have a preferred stylist? Choose one, or type their name.\n1 Any stylist\n2 ST3");
  assert.match(await say(MANI, "any"), /^Here are the next free times for Haircut – Men at Tambaram:\n1 Sun 29 Nov · 6:30 PM · ST3\n/);
  assert.equal(await say(MANI, "1"), "Haircut – Men (45 min · ₹400) at Tambaram, 3 Demo Lane, Tambaram — Sun 29 Nov, 6:30 PM with ST3. Shall I book it?\n1 Confirm\n2 Other times\n3 Not now");
  assert.match(await say(MANI, "1"), /^You're booked! ✅ Haircut – Men \(45 min · ₹400\), Sun 29 Nov, 6:30 PM at Tambaram with ST3\./);
});

// ---------- A2 preferred stylist ----------
test("A2: the branch's stylists who do the service, the last visit's stylist first; a tapped stylist → only their times; Other times keeps them", async () => {
  const q = await stylistsFor(ASHA, "Radha Nagar", "Haircut – Men");           // Chrompet; Asha's last visit: ST2 (seed A12)
  assert.equal(q, "Do you have a preferred stylist? Choose one, or type their name.\n1 Any stylist\n2 ST2 (your last visit)\n3 ST1");
  const times = await say(ASHA, "3");
  assert.match(times, /^Here are the next free times for Haircut – Men with ST1 at Chrompet:\n/);
  assert.ok(choices(times).length >= 3, times);
  for (const l of choices(times)) assert.match(l, / · ST1$/);
  assert.match(await say(ASHA, "1"), /with ST1\. Shall I book it\?/);
  assert.match(await say(ASHA, "2"), /^Here are the next free times for Haircut – Men with ST1 at Chrompet:/, "Other times: still ST1");
  assert.match(await say(ASHA, "1"), /Shall I book it\?/);
  assert.match(await say(ASHA, "3"), /^OK, nothing is booked\./, "Not now");
  // Any stylist: the flow as before (both of Chrompet's stylists may appear)
  await stylistsFor(ASHA, "Radha Nagar", "Haircut – Men");
  assert.match(await say(ASHA, "1"), /^Here are the next free times for Haircut – Men at Chrompet:/);
});

test("A2: a typed name of a stylist at another branch → where they work, how far, their first free time; booked there", async () => {
  await stylistsFor(ASHA, "Radha Nagar", "Haircut – Men");
  const r = await say(ASHA, "st 3");
  assert.match(r, new RegExp(`^ST3 works at Tambaram \\(${kmText(P.chrompet, P.tambaram).replace(".", "\\.")} km\\), not at Chrompet, and is free there from Sun 29 Nov, \\d{1,2}:\\d\\d PM\\.\\n` +
    "1 See times at Tambaram\\n2 Any stylist at Chrompet\\n3 Choose another stylist$"));
  const t = await say(ASHA, "1");
  assert.match(t, /^Here are the next free times for Haircut – Men with ST3 at Tambaram:\n/);
  for (const l of choices(t)) assert.match(l, / · ST3$/);
  assert.equal((await session(ASHA)).context.branch.id, "south", "the booking now goes to Tambaram");
  assert.match(await say(ASHA, "1"), /^Haircut – Men \(45 min · ₹400\) at Tambaram, 3 Demo Lane, Tambaram — .+ with ST3\. Shall I book it\?/);
  assert.match(await say(ASHA, "1"), /^You're booked! ✅ .+ at Tambaram with ST3\./);
  assert.equal((await pool.query("SELECT branch_id FROM whatsapp_chats WHERE sender_e164=$1", [ASHA])).rows[0].branch_id, "south", "Tambaram's staff see the chat");
  // 2 Any stylist at Chrompet / 3 Choose another stylist
  await stylistsFor(ASHA, "Radha Nagar", "Haircut – Men"); await say(ASHA, "ST3");
  assert.match(await say(ASHA, "2"), /^Here are the next free times for Haircut – Men at Chrompet:/);
  await stylistsFor(ASHA, "Radha Nagar", "Haircut – Men"); await say(ASHA, "ST3");
  assert.match(await say(ASHA, "3"), /^Do you have a preferred stylist\?.*\n1 Any stylist\n2 ST2 \(your last visit\)\n3 ST1$/);
  assert.match(await say(ASHA, "maybe"), /^Sorry, I couldn't find a stylist with that name\. Do you have a preferred stylist\?/);
});

test("A2: unknown name → asked again; a name two stylists share → which one; the chosen one at another branch", async () => {
  await stylistsFor(MANI, "Selaiyur", "Haircut – Men");
  assert.equal(await say(MANI, "Zed"), "Sorry, I couldn't find a stylist with that name. Do you have a preferred stylist? Choose one, or type their name.\n1 Any stylist\n2 ST3");
  await pool.query("UPDATE staff SET display_name = CASE id WHEN 'ST4' THEN 'Priya Raman' ELSE 'Priya S' END WHERE id IN ('ST4','ST5')");
  try {
    assert.equal(await say(MANI, "priya"), "Which one do you mean?\n1 Any stylist\n2 Priya Raman\n3 Priya S");
    const r = await say(MANI, "2");
    assert.match(r, new RegExp(`^Priya Raman works at Pallavaram \\(${kmText(P.tambaram, P.pallavaram).replace(".", "\\.")} km\\), not at Tambaram, and is free there from Mon 30 Nov, 9:00 AM\\.\\n1 See times at Pallavaram\\n`));
    assert.equal(await say(MANI, "7"), "Please reply with a number:\n1 See times at Pallavaram\n2 Any stylist at Tambaram\n3 Choose another stylist");
  } finally {
    await pool.query("UPDATE staff SET display_name = id WHERE id IN ('ST4','ST5')");
  }
});

test("A2: works here but no free times here → the nearest other branch where they are free; free nowhere → Any stylist", async () => {
  await pool.query(`INSERT INTO branch_closures (id, org_id, branch_id, name, start_date, end_date, created_by)
                    VALUES ('CL-T28','demo','central','Test closure','2026-11-29','2026-12-31','m-O1')`);
  try {
    assert.match(await stylistsFor(MANI, "Radha Nagar", "Haircut – Men"), /\n1 Any stylist\n2 ST1\n3 ST2$/);
    assert.equal(await say(MANI, "3"), `ST2 has no free times at Chrompet in the coming days, but is free at Anna Nagar (${kmText(P.chrompet, P.annaNagar)} km) from Tue 1 Dec, 10:00 AM.\n` +
      "1 See times at Anna Nagar\n2 Any stylist at Chrompet\n3 Choose another stylist");
    assert.match(await say(MANI, "1"), /^Here are the next free times for Haircut – Men with ST2 at Anna Nagar:\n1 Tue 1 Dec · 10:00 AM · ST2\n/);
    await stylistsFor(MANI, "Radha Nagar", "Haircut – Men"); await say(MANI, "3");
    assert.match(await say(MANI, "2"), /^Sorry, Chrompet has no free times for Haircut – Men in the coming days\./, "Any stylist at Chrompet");
    await stylistsFor(MANI, "Radha Nagar", "Haircut – Men");
    assert.equal(await say(MANI, "2"), "Sorry, ST1 has no free times for Haircut – Men in the coming days.\n1 Any stylist at Chrompet\n2 Choose another stylist");
    assert.match(await say(MANI, "2"), /^Do you have a preferred stylist\?/);
  } finally {
    await pool.query("DELETE FROM branch_closures WHERE id='CL-T28'");
  }
});

test("A2: a stylist whose services list leaves this service out is not listed, and a typed name says so", async () => {
  await pool.query("INSERT INTO staff_services (org_id, staff_id, service_id) VALUES ('demo','ST3','beard-trim')");
  try {
    await stylistsFor(MANI, "Radha Nagar", "Haircut – Men");
    assert.equal(await say(MANI, "ST3"), "Sorry, ST3 doesn't do Haircut – Men at any of our branches.\n1 Any stylist at Chrompet\n2 Choose another stylist");
    // Tambaram: nobody there does it, so no stylist question
    assert.match(await stylistsFor(MANI, "Selaiyur", "Haircut – Men"), /^Sorry, Tambaram has no free times for Haircut – Men/);
  } finally {
    await pool.query("DELETE FROM staff_services WHERE org_id='demo' AND staff_id='ST3'");
  }
});

// ---------- A3 stylist rating, then the Google link ----------
const LINK = "https://g.page/r/TEST-ONLY-chrompet/review";
const closingWith = (link) => `Thanks, Leela! See you next time. 💇${link ? `\nIf you have a minute, please review us on Google: ${link}` : ""}`;
/** A booked Chrompet visit with ST2 for Leela, early morning `daysAgo` days before the demo clock (over by now). */
async function pastVisit(daysAgo) {
  const c = (await pool.query(
    `INSERT INTO customers (org_id, display_name, phone_e164, created_via) VALUES ('demo','Leela',$1,'whatsapp')
     ON CONFLICT (org_id, phone_e164) DO UPDATE SET display_name = EXCLUDED.display_name RETURNING id`, [LEELA])).rows[0].id;
  const start = new Date(Date.UTC(2026, 10, 29 - daysAgo, 0, 30)), end = new Date(start.getTime() + 45 * 60000);
  return (await pool.query(
    `INSERT INTO appointments (org_id, branch_id, staff_id, customer_id, service_id, start_at, end_at, block_end_at, status, source, created_by, price_at_booking)
     VALUES ('demo','central','ST2',$1,'haircut',$2,$3,$3,'booked','front_desk','m-O1',400) RETURNING id`, [c, start, end])).rows[0].id;
}
const complete = (id) => owner.post(`/api/appointments/${id}/complete`).set("Origin", ORIGIN).send({});
const visit = async (id) => (await pool.query("SELECT rating, rating_comment, staff_id FROM appointments WHERE id=$1", [id])).rows[0];

test("A3: visit completed → thank-you + 'How would you rate ST2?' → stars → comment → the Google link", async () => {
  await pool.query("UPDATE branches SET google_review_url=$1 WHERE id='central'", [LINK]);
  const id = await pastVisit(3);
  fakeOutbox.clear();
  assert.equal((await complete(id)).status, 200);
  const sent = fakeOutbox.all().filter((m) => m.to === LEELA);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].body, "Thanks for visiting Chrompet, Leela! We hope you loved your Haircut – Men with ST2. 💇\nHow would you rate ST2?\n" +
    "1 ★★★★★ Excellent\n2 ★★★★ Good\n3 ★★★ OK\n4 ★★ Poor\n5 ★ Bad\n6 Skip");
  assert.equal(sent[0].interactive.type, "list");
  assert.equal((await session(LEELA)).state, "feedback");
  assert.equal(await say(LEELA, "2"), "Thank you! Anything you'd like to add? (optional)\n1 No, that's all");
  assert.equal(await say(LEELA, "Loved the fade, thanks!"), closingWith(LINK));
  assert.deepEqual(Object.values(await visit(id)), [4, "Loved the fade, thanks!", "ST2"], "the rating belongs to the stylist's visit");
  assert.equal((await session(LEELA)).state, "menu");
});

test("A3: no review gating — 5 stars, 1 star, Skip, typed stars and words all end with the same message and link", async () => {
  const closings = [];
  for (const [answer, stars, daysAgo] of [["1", 5, 5], ["5", 1, 6], ["6", null, 7], ["Skip", null, 8], ["★★★", 3, 9], ["excellent", 5, 10]]) {
    const id = await pastVisit(daysAgo);
    assert.equal((await complete(id)).status, 200);
    let r = await say(LEELA, answer);
    if (stars !== null) { assert.match(r, /^Thank you! Anything you'd like to add\?/, answer); r = await say(LEELA, "1"); }
    closings.push(r);
    const v = await visit(id);
    assert.equal(v.rating, stars, answer); assert.equal(v.rating_comment, null, answer);
  }
  assert.deepEqual([...new Set(closings)], [closingWith(LINK)]);
});

test("A3: something else in the middle is answered normally (the question lapses); no link → no Google line; hours later still counts", async () => {
  const id = await pastVisit(11);
  await complete(id);
  assert.match(await say(LEELA, "What time do you open tomorrow?"), /^Hi Leela! 👋 What would you like to do\?/);
  assert.match(await say(LEELA, "1"), /^Which services should I show you\?/, "1 is now Book, not 5 stars");
  assert.equal((await visit(id)).rating, null);
  assert.match(await say(LEELA, "9"), /^Please reply with 1, 2 or 3/);
  await pool.query("UPDATE branches SET google_review_url=NULL WHERE id='central'");
  const id2 = await pastVisit(12);
  await complete(id2);
  assert.match(await say(LEELA, "4"), /Anything you'd like to add/);
  assert.equal(await say(LEELA, "no"), closingWith(null));
  assert.equal((await visit(id2)).rating, 2);
  const id3 = await pastVisit(13);
  await complete(id3);
  await pool.query("UPDATE whatsapp_sessions SET updated_at = now() - interval '5 hours' WHERE sender_e164=$1", [LEELA]);
  assert.match(await say(LEELA, "1"), /Anything you'd like to add/, "the 30-minute restart does not apply to the rating");
  assert.equal((await visit(id3)).rating, 5);
});

// ---------- A4 more than 10 branches ----------
test("A4: more than 10 branches → 9 at a time and '10 More branches'; a typed area still works on any page", async () => {
  for (let i = 1; i <= 8; i++)
    await pool.query("INSERT INTO branches (id, org_id, name, area, address, phone) VALUES ($1,'demo',$2,'Chennai',$3,$4)",
      [`tb${i}`, `Test Branch 0${i}`, `${i} Test Road`, `+9190000001${50 + i}`]);
  try {
    await say(OMAR, "Hi"); await say(OMAR, "Omar F");
    fakeOutbox.clear();
    const first = await say(OMAR, "1");                                         // men -> the area question
    assert.equal(first, "Which area are you in? Send your location (📎 → Location), choose your branch, or type your area or address (for example Selaiyur or Pammal).\n" +
      "1 Anna Nagar\n2 Chrompet\n3 Pallavaram\n4 Tambaram\n5 Test Branch 01\n6 Test Branch 02\n7 Test Branch 03\n8 Test Branch 04\n9 Test Branch 05\n10 More branches");
    assert.equal(await say(OMAR, "10"), "More branches. Choose yours, or type your area or send your location:\n1 Test Branch 06\n2 Test Branch 07\n3 Test Branch 08\n4 Vandalur");
    assert.match(await say(OMAR, "4"), /^Your branch: Vandalur \(5 Mock Road, Vandalur\)\.\nWhich service/);
    await say(OMAR, "hi"); await say(OMAR, "1"); await say(OMAR, "more");
    assert.match(await say(OMAR, "Selaiyur"), /^Your nearest branch is Tambaram/, "typing a place on page 2");
    await say(OMAR, "hi"); await say(OMAR, "1");
    assert.match(await say(OMAR, "9"), /^Your branch: Test Branch 05/);
  } finally {
    await pool.query("UPDATE branches SET archived_at = now() WHERE org_id='demo' AND id LIKE 'tb_'");   // Omar's chat still points at one
  }
});

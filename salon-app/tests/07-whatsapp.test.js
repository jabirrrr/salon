// The WhatsApp door (decision WA-1): webhook, signature, idempotency, allow-list, chat flow, booking rules, isolation.
// No network: the sender is the fake that records messages (NODE_ENV=test). All numbers and secrets here are made up.
import { createHmac } from "node:crypto";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

// settings must exist BEFORE the app is loaded (helpers.js sets NODE_ENV=test and the demo clock)
const VERIFY = "test-verify-token-AAAA1111", SECRET = "test-app-secret-BBBB2222", ACCESS = "test-access-token-CCCC3333";
const PNID = "109876543210001", OTHER_PNID = "109876543210002";
const ASHA = "+919000000001";                 // existing demo customer (fictional)
const NEW1 = "+919000000150", NEW2 = "+919000000151", NEW3 = "+919000000152", NEW4 = "+919000000153";
const STRANGER = "+919000000199";             // never on the list
const ALLOWED = [ASHA, NEW1, NEW2, NEW3, NEW4];
process.env.META_VERIFY_TOKEN = VERIFY; process.env.META_APP_SECRET = SECRET; process.env.META_ACCESS_TOKEN = ACCESS;
process.env.META_PHONE_NUMBER_ID = PNID; process.env.WHATSAPP_ALLOWED_SENDERS = ALLOWED.join(", ");

const { freshDb, pool, request, useFakePlaces } = await import("./helpers.js");
const { fakeOutbox, fakeFailNext } = await import("../src/services/whatsapp-sender.js");
const { resetLimiter } = await import("../src/routes/whatsapp.js");
const { bookViaWhatsapp } = await import("../src/services/whatsapp-booking.js");

// capture every log line of the whole file (to prove no secret or number is logged)
const logs = [];
const realConsole = { log: console.log, warn: console.warn, error: console.error };
for (const k of Object.keys(realConsole)) console[k] = (...a) => logs.push(a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" "));
const allResponses = [];

before(async () => {
  useFakePlaces();                                 // "Pammal" -> Google (faked) -> Pallavaram
  await freshDb();
  await pool.query("UPDATE orgs SET whatsapp_phone_number_id=$1 WHERE id='demo'", [PNID]);
  await pool.query("UPDATE orgs SET whatsapp_phone_number_id=$1 WHERE id='other'", [OTHER_PNID]);
});
after(async () => { Object.assign(console, realConsole); await pool.end(); });

// ---------- helpers ----------
let n = 0;
const payload = (from, text, { id = `wamid.TEST${++n}`, pnid = PNID, extra = {} } = {}) => ({
  object: "whatsapp_business_account", ...extra,
  entry: [{ id: "1", changes: [{ field: "messages", value: {
    messaging_product: "whatsapp", metadata: { display_phone_number: "15550000000", phone_number_id: pnid },
    messages: [{ from: from.slice(1), id, timestamp: "1", type: "text", text: { body: text } }] } }] }],
});
const sign = (raw, secret = SECRET) => "sha256=" + createHmac("sha256", secret).update(raw).digest("hex");
async function post(body, { secret, sig, type = "application/json" } = {}) {
  const raw = typeof body === "string" ? body : JSON.stringify(body);
  const req = request().post("/api/whatsapp/webhook").set("Content-Type", type);       // note: NO Origin header, as Meta sends none
  if (sig !== null) req.set("X-Hub-Signature-256", sig ?? sign(raw, secret));
  const res = await req.send(raw);
  allResponses.push(res.text ?? "");
  return res;
}
/** Send as `from` and return the texts the fake sender produced for it. */
async function say(from, text, opts) {
  fakeOutbox.clear();
  const res = await post(payload(from, text, opts));
  assert.equal(res.status, 200, `webhook answered ${res.status}`);
  return fakeOutbox.all().filter((m) => m.to === from).map((m) => m.body);
}
const count = async (sql, args = []) => Number((await pool.query(sql, args)).rows[0].n);
const rows = () => count("SELECT (SELECT count(*) FROM whatsapp_messages) + (SELECT count(*) FROM whatsapp_sessions) + (SELECT count(*) FROM customers) + (SELECT count(*) FROM appointments) AS n").then(Number);
const lineNo = (text, word) => { const l = text.split("\n").find((x) => x.includes(word)); return l ? l.split(" ")[0] : null; };
const session = async (who) => (await pool.query("SELECT state, context FROM whatsapp_sessions WHERE sender_e164=$1", [who])).rows[0];
/** Flow v2: menu -> Book -> (gender, first time only: "Other") -> area -> service -> Any stylist (A2) -> the time list at that branch. */
async function timesFor(who, service = "Haircut – Men", area = "Tambaram") {
  await say(who, "hi");
  let r = (await say(who, "1"))[0];
  if (/show you the right services/.test(r)) r = (await say(who, "3"))[0];
  assert.match(r, /Which area are you in\?/);
  const services = (await say(who, area))[0];
  assert.match(services, /Which service would you like\?/);
  assert.match((await say(who, lineNo(services, service)))[0], /^Do you have a preferred stylist\?/);
  return (await say(who, "1"))[0];                                          // 1 Any stylist
}

// ---------- 1. Meta's set-up check ----------
test("GET verify: right token → plain-text challenge; wrong token / wrong mode → 403", async () => {
  const q = (o) => request().get("/api/whatsapp/webhook").query(o);
  const ok = await q({ "hub.mode": "subscribe", "hub.verify_token": VERIFY, "hub.challenge": "1158201444" });
  assert.equal(ok.status, 200); assert.match(ok.headers["content-type"], /text\/plain/); assert.equal(ok.text, "1158201444");
  assert.equal((await q({ "hub.mode": "subscribe", "hub.verify_token": "nope", "hub.challenge": "x" })).status, 403);
  assert.equal((await q({ "hub.mode": "unsubscribe", "hub.verify_token": VERIFY, "hub.challenge": "x" })).status, 403);
  assert.equal((await q({ "hub.mode": "subscribe", "hub.challenge": "x" })).status, 403);
  assert.equal((await q({ "hub.mode": "subscribe", "hub.verify_token": [VERIFY, VERIFY], "hub.challenge": "x" })).status, 403);
});

test("Settings missing → 503 and the door stays shut (names only in the log)", async () => {
  const keep = process.env.META_APP_SECRET; delete process.env.META_APP_SECRET;
  try {
    assert.equal((await request().get("/api/whatsapp/webhook").query({ "hub.mode": "subscribe", "hub.verify_token": VERIFY, "hub.challenge": "x" })).status, 503);
    assert.equal((await post(payload(NEW1, "Hi"), { sig: "sha256=" + "0".repeat(64) })).status, 503);
  } finally { process.env.META_APP_SECRET = keep; }
  assert.ok(logs.some((l) => l.includes("META_APP_SECRET")), "the log names the missing setting");
});

// ---------- 2. signature ----------
test("POST with a bad, missing, wrong-secret or tampered signature → 401, nothing processed or stored", async () => {
  const before = await rows();
  fakeOutbox.clear();
  const body = payload(NEW1, "Hi");
  const raw = JSON.stringify(body);
  const cases = [
    await post(body, { sig: null }),                                         // missing
    await post(body, { sig: "sha256=" + "a".repeat(64) }),                   // wrong value
    await post(body, { sig: "sha256=abc" }),                                 // wrong length
    await post(body, { sig: "md5=" + "a".repeat(32) }),                      // wrong scheme
    await post(body, { secret: "some-other-secret" }),                       // signed with another secret
    await request().post("/api/whatsapp/webhook").set("Content-Type", "application/json")
      .set("X-Hub-Signature-256", sign(raw)).send(raw.replace("Hi", "Hello")), // body changed after signing
    await post(raw, { type: "text/plain" }),                                  // not JSON content type
  ];
  for (const r of cases) assert.equal(r.status, 401, r.text);
  assert.equal(fakeOutbox.all().length, 0, "no reply");
  assert.equal(await rows(), before, "no row of any kind written");
  resetLimiter();
});

test("Repeated bad signatures are rate-limited (429), and the log line has no message body", async () => {
  resetLimiter(); logs.length = 0;
  const statuses = [];
  for (let i = 0; i < 25; i++) statuses.push((await post(payload(NEW1, "SECRETBODYTEXT"), { sig: "sha256=" + "b".repeat(64) })).status);
  assert.equal(statuses[0], 401); assert.equal(statuses.at(-1), 429);
  assert.ok(logs.some((l) => l.includes("wrong signature")));
  assert.ok(!logs.join("\n").includes("SECRETBODYTEXT"));
  resetLimiter();
});

test("Good signature but not JSON → 400; status updates are ignored → 200, nothing stored", async () => {
  assert.equal((await post("not json {")).status, 400);
  const before = await rows();
  const status = { object: "whatsapp_business_account", entry: [{ id: "1", changes: [{ field: "messages", value: {
    messaging_product: "whatsapp", metadata: { phone_number_id: PNID }, statuses: [{ id: "wamid.S1", status: "delivered", recipient_id: NEW1.slice(1) }] } }] }] };
  assert.equal((await post(status)).status, 200);
  assert.equal(await rows(), before);
});

// ---------- 3. allow-list (APP-15) ----------
test("Sender not on the list (or an empty list): no reply, nothing stored, log has no number", async () => {
  logs.length = 0;
  const before = await rows();
  assert.deepEqual(await say(STRANGER, "Hi"), []);
  assert.equal(await rows(), before, "no message row, no session, no customer");
  assert.ok(logs.some((l) => l.includes("sender not allowed")));
  assert.ok(!logs.join("\n").includes(STRANGER.slice(1)));

  const keep = process.env.WHATSAPP_ALLOWED_SENDERS;
  try {
    for (const empty of ["", "   ", undefined, "not-a-number,,"]) {
      if (empty === undefined) delete process.env.WHATSAPP_ALLOWED_SENDERS; else process.env.WHATSAPP_ALLOWED_SENDERS = empty;
      assert.deepEqual(await say(NEW1, "Hi"), [], `list ${JSON.stringify(empty)}`);
    }
    assert.equal(await rows(), before);
  } finally { process.env.WHATSAPP_ALLOWED_SENDERS = keep; }
});

// ---------- 4. new customer, idempotency ----------
test("Unknown allowed sender → asked for a name → ONE customer (whatsapp) → straight into booking; same Meta id twice = one reply", async () => {
  assert.equal(await count("SELECT count(*) n FROM customers WHERE phone_e164=$1", [NEW1]), 0);
  const first = await say(NEW1, "Hello there", { id: "wamid.DUP1" });
  assert.equal(first.length, 1); assert.match(first[0], /What's your name/);
  assert.deepEqual(await say(NEW1, "Hello there", { id: "wamid.DUP1" }), [], "duplicate Meta id: nothing sent");
  assert.equal(await count("SELECT count(*) n FROM whatsapp_messages WHERE wamid='wamid.DUP1'"), 1);

  const bad = await say(NEW1, "12345 !!");
  assert.match(bad[0], /just your name/);
  const ok = await say(NEW1, "Priya  Nair");
  assert.match(ok[0], /Thanks, Priya Nair! To show you the right services: are you a man or a woman\?\n1 Man\n2 Woman\n3 Other$/);   // no menu in between
  const c = (await pool.query("SELECT * FROM customers WHERE org_id='demo' AND phone_e164=$1", [NEW1])).rows;
  assert.equal(c.length, 1); assert.equal(c[0].display_name, "Priya Nair"); assert.equal(c[0].created_via, "whatsapp");
  assert.match((await say(NEW1, "hi"))[0], /^Hi Priya Nair/);
  assert.equal(await count("SELECT count(*) n FROM customers WHERE phone_e164=$1", [NEW1]), 1, "still one record");
});

test("Two first messages / name replies at the same instant still create ONE customer", async () => {
  await say(NEW4, "Hi");
  await Promise.all([post(payload(NEW4, "Dev Kumar")), post(payload(NEW4, "Dev Kumar"))]);
  assert.equal(await count("SELECT count(*) n FROM customers WHERE phone_e164=$1", [NEW4]), 1);
});

test("Three invalid names → help, no customer; 30 minutes idle → starts again", async () => {
  await say(NEW3, "Hi");
  await say(NEW3, "###"); await say(NEW3, "1234");
  const third = await say(NEW3, "@@@");
  assert.match(third[0], /I can book an appointment/);
  assert.equal(await count("SELECT count(*) n FROM customers WHERE phone_e164=$1", [NEW3]), 0);
  // idle: Asha is mid-booking, 31 minutes pass → the next message starts at the greeting
  await say(ASHA, "book");
  await pool.query("UPDATE whatsapp_sessions SET updated_at = now() - interval '31 minutes' WHERE sender_e164=$1", [ASHA]);
  assert.match((await say(ASHA, "1"))[0], /^Hi Asha/);
});

test("A failed send does not break the webhook (still 200) and the message is not replayed", async () => {
  fakeFailNext();
  const res = await post(payload(ASHA, "hi", { id: "wamid.FAILSEND" }));
  assert.equal(res.status, 200);
  assert.deepEqual(await say(ASHA, "hi", { id: "wamid.FAILSEND" }), []);
});

// ---------- 5. booking flow ----------
test("Regular customer books: gender once → area → nearest branch → services (WhatsApp-bookable only) → times → summary → one WhatsApp booking → My bookings → call the branch", async () => {
  const seeded = (await pool.query("SELECT id FROM appointments WHERE customer_id='C1' AND source='whatsapp' AND status='booked'")).rows.map((r) => r.id);
  assert.match((await say(ASHA, "Hi"))[0], /^Hi Asha/);
  assert.match((await say(ASHA, "1"))[0], /^To show you the right services: are you a man or a woman\?\n1 Man\n2 Woman\n3 Other$/);   // no gender saved yet
  assert.match((await say(ASHA, "3"))[0], /^Which area are you in\? Send your location \(📎 → Location\), choose your branch, or type your area or address \(for example Selaiyur or Pammal\)\.\n1 Anna Nagar\n/);
  assert.equal((await pool.query("SELECT gender FROM customers WHERE id='C1'")).rows[0].gender, "all");
  const services = (await say(ASHA, "Tambaram"))[0];
  assert.match(services, /^Your branch: Tambaram \(3 Demo Lane, Tambaram\)\.\nWhich service would you like\?/);   // a branch name
  assert.match(services, /Haircut/); assert.match(services, /Hair colour/); assert.doesNotMatch(services, /Bridal/);
  assert.match(services, /\n\d+ Haircut – Men \(45 min · ₹400\)\n/, "A1: the price on every service line");
  // Tambaram's one stylist (Asha's last visit was with ST2 at Chrompet, so nobody is marked here)
  assert.match((await say(ASHA, lineNo(services, "Haircut – Men")))[0], /^Do you have a preferred stylist\? .+\n1 Any stylist\n2 ST3$/);
  const slots = (await say(ASHA, "1"))[0];
  assert.match(slots, /^Here are the next free times for Haircut – Men at Tambaram:/);
  const offered = slots.split("\n").filter((l) => /^\d+ /.test(l));
  assert.ok(offered.length >= 1 && offered.length <= 10);
  for (const l of offered) assert.match(l, /^\d+ \w{3} \d{1,2} \w{3} · \d{1,2}:\d\d [AP]M · ST3$/, "times at South only, with South's stylist");
  assert.equal(offered[0], "1 Sun 29 Nov · 6:30 PM · ST3", "30 minutes' notice from 18:00");
  assert.equal(offered[1], "2 Sun 29 Nov · 7:15 PM · ST3");
  // the 2nd time: 18:30 stays free for the 30-minute boundary check of the WhatsApp rules test below
  const summary = (await say(ASHA, "2"))[0];
  assert.equal(summary, "Haircut – Men (45 min · ₹400) at Tambaram, 3 Demo Lane, Tambaram — Sun 29 Nov, 7:15 PM with ST3. Shall I book it?\n1 Confirm\n2 Other times\n3 Not now");
  assert.equal((await pool.query("SELECT count(*)::int n FROM appointments WHERE customer_id='C1' AND source='whatsapp' AND status='booked'")).rows[0].n, seeded.length, "nothing booked before Confirm");
  const confirm = (await say(ASHA, "1"))[0];
  assert.match(confirm, /You're booked! ✅ Haircut – Men \(45 min · ₹400\), Sun 29 Nov, 7:15 PM at Tambaram with ST3/, "12-hour, as in the summary"); assert.match(confirm, /call Tambaram on \+919000000103/);
  const a = (await pool.query("SELECT * FROM appointments WHERE customer_id='C1' AND source='whatsapp' AND status='booked' AND id <> ALL($1)", [seeded])).rows;
  assert.equal(a.length, 1); assert.equal(a[0].created_by, null); assert.equal(a[0].org_id, "demo");
  const ev = (await pool.query("SELECT * FROM appointment_events WHERE appointment_id=$1", [a[0].id])).rows;
  assert.equal(ev.length, 1); assert.equal(ev[0].note, "customer:C1");

  const mine = (await say(ASHA, "2"))[0];
  assert.match(mine, /Your upcoming bookings:\nSun 29 Nov, 7:15 PM · Haircut – Men · Tambaram · ST3/);
  const ownCount = await count("SELECT count(*) n FROM appointments WHERE customer_id='C1' AND org_id='demo' AND status='booked' AND start_at > $1", [new Date("2026-11-29T12:30:00Z")]);
  assert.equal(mine.split("\n").filter((l) => l.includes(" · ")).length, Math.min(ownCount, 5), "exactly my own upcoming bookings");
  // CHG-1: no cancel on WhatsApp; any of these words asks which booking to change, then hands it to that branch's staff
  for (const word of ["cancel my booking", "I want to change it", "Reschedule please"]) {
    const r = (await say(ASHA, word))[0];
    assert.match(r, /^Which booking would you like to change\?\n1 /, word);
  }
  const asked = (await say(ASHA, "1"))[0];
  assert.match(asked, /^Thanks! I've asked the (\w[\w ]*) team to help you change your .+\. Someone will reply here shortly\. You can also call \1 on \+9190000001\d\d\.$/);
  const chat = (await pool.query("SELECT needs_person_at, branch_id FROM whatsapp_chats WHERE sender_e164=$1", [ASHA])).rows[0];
  assert.ok(chat.needs_person_at, "the chat now needs a person"); assert.ok(chat.branch_id, "for the booking's branch");
  await pool.query("UPDATE whatsapp_chats SET needs_person_at=NULL WHERE sender_e164=$1", [ASHA]);   // the later tests chat with the bot again
  assert.equal(await count("SELECT count(*) n FROM appointments WHERE customer_id='C1' AND status='booked' AND source='whatsapp'"), seeded.length + 1, "change/cancel changed nothing");
});

test("Slot already taken → 'just taken' + other times, never a double booking; exactly one booking in a parallel race", async () => {
  // NEW2 and NEW1 (Priya) both get the same first time for the same day
  for (const who of [NEW2]) { await say(who, "Hi"); await say(who, "Sara Khan"); }
  const [l1, l2] = [await timesFor(NEW1, "Haircut – Men", "Pammal"), await timesFor(NEW2, "Haircut – Men", "Pammal")];   // East: keeps South's 18:30 free
  const first = (l) => l.split("\n").find((x) => /^1 /.test(x));
  assert.equal(first(l1), first(l2), "both were shown the same first time");
  for (const who of [NEW1, NEW2]) assert.match((await say(who, "1"))[0], /Shall I book it\?/);
  const { slot } = (await session(NEW1)).context;
  const [r1, r2] = await Promise.all([post(payload(NEW1, "1")), post(payload(NEW2, "1"))].map((p) => p.then((r) => r.status)));
  assert.deepEqual([r1, r2], [200, 200]);
  const taken = (await pool.query(
    `SELECT a.* FROM appointments a WHERE a.source='whatsapp' AND a.status='booked' AND a.branch_id='east'
       AND a.staff_id=$1 AND to_char(a.start_at AT TIME ZONE 'Asia/Kolkata','HH24:MI')=$2 AND to_char(a.start_at AT TIME ZONE 'Asia/Kolkata','YYYY-MM-DD')=$3`,
    [slot.stylist_id, slot.time, slot.date])).rows;
  assert.equal(taken.length, 1, "exactly one booking for that stylist and time");
  const texts = fakeOutbox.all().map((m) => m.body);
  assert.ok(texts.some((x) => /You're booked/.test(x)), "one winner");
  const loser = texts.find((x) => /just taken/.test(x));
  assert.ok(loser, "the loser is told in plain words");
  assert.match(loser, /Here are other free times:/);
  assert.doesNotMatch(loser, /STAFF_CONFLICT/);
  assert.equal(await count("SELECT count(*) n FROM appointments WHERE source='whatsapp' AND status='booked' AND customer_id IN (SELECT id FROM customers WHERE phone_e164 IN ($1,$2))", [NEW1, NEW2]), 1);
});

test("A taken slot made by the desk a second earlier is refused politely with fresh times", async () => {
  const who = ASHA;
  await timesFor(who, "Haircut – Men", "Pammal");                  // East this time (Asha's gender is saved: no question)
  assert.match((await say(who, "1"))[0], /at Pallavaram, 4 Model Street, Pallavaram — .+ Shall I book it\?/);
  const { slot } = (await session(who)).context;
  const start = new Date(`${slot.date}T${slot.time}:00+05:30`);
  await pool.query(
    `INSERT INTO appointments (org_id, branch_id, staff_id, customer_id, service_id, start_at, end_at, block_end_at, status, source, created_by, price_at_booking)
     VALUES ('demo',$1,$2,'C2','haircut',$3,$4,$4,'booked','front_desk','m-O1',400)`, [slot.branch_id, slot.stylist_id, start, new Date(start.getTime() + 45 * 60000)]);
  const before = await count("SELECT count(*) n FROM appointments");
  const reply = (await say(who, "1"))[0];                     // Confirm
  assert.match(reply, /just taken/); assert.match(reply, /Here are other free times:/);
  assert.equal(await count("SELECT count(*) n FROM appointments"), before, "nothing saved");
});

// ---------- 6. WhatsApp-only rules (PRD §9.2 checks 2, 2a, OQ-19) ----------
test("WhatsApp rules: 30 minutes' notice, 14 days, WhatsApp-bookable services only, 3 upcoming — each refused with its name and nothing saved", async () => {
  await pool.query("INSERT INTO customers (id, org_id, display_name, phone_e164, created_via) VALUES ('CW1','demo','Rule Tester','+919000000160','whatsapp')");
  const south = { branch_id: "south", stylist_id: "ST3" };
  const try_ = async (over) => { try { await bookViaWhatsapp("demo", "CW1", { ...south, service_id: "haircut", local_date: "2026-12-06", local_time: "12:00", ...over }); return "ok"; } catch (e) { return e.name; } };
  const total = () => count("SELECT count(*) n FROM appointments");
  const n0 = await total();
  // demo clock: Sun 29 Nov 18:00 IST, notice 30 min
  assert.equal(await try_({ local_date: "2026-11-29", local_time: "18:15" }), "OUTSIDE_BOOKING_WINDOW");
  assert.equal(await try_({ local_date: "2026-11-29", local_time: "17:45" }), "OUTSIDE_BOOKING_WINDOW");
  assert.equal(await try_({ local_date: "2026-12-14" }), "OUTSIDE_BOOKING_WINDOW");               // day 15
  assert.equal(await try_({ service_id: "bridal" }), "SERVICE_NOT_ON_WHATSAPP");
  assert.equal(await try_({ local_time: "12:10" }), "VALIDATION_FAILED");                          // the desk's 15-minute grid still applies
  assert.equal(await try_({ local_date: "2026-12-06", local_time: "21:00" }), "OUTSIDE_BRANCH_HOURS");
  assert.equal(await try_({ branch_id: "xmain", stylist_id: "ST3" }), "404");                    // another salon's branch
  assert.equal(await total(), n0, "nothing saved by any refusal");
  // the boundaries that ARE allowed: exactly 30 minutes ahead, and day 14
  assert.equal(await try_({ local_date: "2026-11-29", local_time: "18:30" }), "ok");
  assert.equal(await try_({ local_date: "2026-12-13", local_time: "12:00" }), "ok");
  assert.equal(await try_({ local_date: "2026-12-07", local_time: "12:00" }), "ok");
  assert.equal(await try_({ local_date: "2026-12-08", local_time: "12:00" }), "WHATSAPP_BOOKING_LIMIT");   // the 4th upcoming
  // the desk rule for a non-WhatsApp service is untouched: this is only the door
});

test("A stale slot list from the chat is re-checked at tap time (nothing bypasses the rules)", async () => {
  const list = await timesFor(NEW2, "Hair colour – Women");
  assert.match(list, /free times for Hair colour – Women at Tambaram/);
  assert.match((await say(NEW2, "1"))[0], /^Hair colour – Women \(120 min · ₹1,800\) at Tambaram/);
  // make the stored summary point to a bridal (non-WhatsApp) service by tampering the saved context: still refused
  await pool.query("UPDATE whatsapp_sessions SET context = jsonb_set(context, '{serviceId}', '\"bridal\"') WHERE sender_e164=$1", [NEW2]);
  const before = await count("SELECT count(*) n FROM appointments");
  const reply = (await say(NEW2, "1"))[0] ?? "";
  assert.equal(await count("SELECT count(*) n FROM appointments"), before);
  assert.doesNotMatch(reply, /You're booked/);
});

// ---------- 7. isolation ----------
test("Other salon: a message for another phone_number_id is ignored; org_id in the body is ignored; my bookings never leak across salons", async () => {
  const before = await rows();
  fakeOutbox.clear();
  // Meta says the message is for the OTHER salon's number, which is not the one configured here → ignored
  assert.equal((await post(payload(ASHA, "Hi", { pnid: OTHER_PNID }))).status, 200);
  assert.equal(fakeOutbox.all().length, 0); assert.equal(await rows(), before);
  // a made-up org_id / to-number in the body changes nothing: still the salon of PNID
  const tampered = payload(ASHA, "hi", { extra: { org_id: "other", to: "+919000000091" } });
  tampered.entry[0].changes[0].value.messages[0].org_id = "other";
  assert.equal((await post(tampered)).status, 200);
  const replies = fakeOutbox.all();
  assert.equal(replies.length, 1); assert.match(replies[0].body, /^Hi Asha/);               // demo's Asha, not the other salon's "X-C1"
  assert.ok(replies.every((m) => m.phoneNumberId === PNID));
  // an appointment of the other salon for the same phone number is never shown
  await pool.query(
    `INSERT INTO appointments (org_id, branch_id, staff_id, customer_id, service_id, start_at, end_at, block_end_at, status, source, created_by, price_at_booking)
     SELECT 'other','xmain', s.id, 'X-C1','x-haircut','2026-12-03T05:00:00Z','2026-12-03T05:45:00Z','2026-12-03T05:45:00Z','booked','front_desk','m-X-Owner',400
       FROM staff s LIMIT 1`).catch(() => {});
  const mine = (await say(ASHA, "my bookings"))[0];
  assert.doesNotMatch(mine, /Thu 3 Dec/);
  assert.equal(await count("SELECT count(*) n FROM whatsapp_messages WHERE org_id <> 'demo'"), 0);
  assert.equal(await count("SELECT count(*) n FROM whatsapp_sessions WHERE org_id <> 'demo'"), 0);
  assert.equal(await count("SELECT count(*) n FROM customers WHERE org_id='other' AND created_via='whatsapp'"), 0);
});

test("A salon with no phone_number_id link answers nobody", async () => {
  await pool.query("UPDATE orgs SET whatsapp_phone_number_id = NULL WHERE id='demo'");
  try { assert.deepEqual(await say(ASHA, "Hi"), []); }
  finally { await pool.query("UPDATE orgs SET whatsapp_phone_number_id=$1 WHERE id='demo'", [PNID]); }
});

// ---------- 8. no secrets anywhere ----------
test("No secret, token or phone number appears in any response body or log line", async () => {
  const everything = logs.join("\n") + "\n" + allResponses.join("\n");
  for (const secret of [VERIFY, SECRET, ACCESS]) assert.ok(!everything.includes(secret), "a secret leaked");
  for (const num of [...ALLOWED, STRANGER]) assert.ok(!everything.includes(num) && !everything.includes(num.slice(1)), "a phone number was logged");
  // 015 (takeover, 2026-12-01): inbound text is now kept for staff, always inside its chat (erased after 30 days, tests/24);
  // a number that may not chat leaves no chat and no text
  assert.equal(await count("SELECT count(*) n FROM whatsapp_messages WHERE direction='in' AND body IS NOT NULL AND chat_id IS NULL"), 0);
  assert.equal(await count("SELECT count(*) n FROM whatsapp_chats WHERE sender_e164=$1", [STRANGER]), 0);
  assert.equal(await count("SELECT count(*) n FROM whatsapp_messages WHERE org_id IS NULL"), 0);
});

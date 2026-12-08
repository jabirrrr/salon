// WhatsApp demo (developer decision 2026-12-02): a pretend phone on the site, answered by the real bot. Owner and branch
// managers only. Nothing is ever sent (the demo numbers never leave the server); demo records carry a Demo tag and
// "Clear demo data" removes only them. The chat follows the same branch rule as real chats.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

process.env.META_VERIFY_TOKEN = "test-verify-token-DDDD"; process.env.META_APP_SECRET = "test-app-secret-DDDD2727";
process.env.META_ACCESS_TOKEN = "test-access-token-DDDD"; process.env.META_PHONE_NUMBER_ID = "109876543210027";
process.env.WHATSAPP_ALLOWED_SENDERS = "+919000000230";
delete process.env.WHATSAPP_OPEN_TO_ALL; delete process.env.WHATSAPP_PROVIDER;

const { freshDb, pool, signIn, post, EMAIL } = await import("./helpers.js");
const { fakeOutbox, sendText } = await import("../src/services/whatsapp-sender.js");

before(async () => {
  await freshDb();
  await pool.query("UPDATE orgs SET whatsapp_phone_number_id='109876543210027' WHERE id='demo'");
});
after(async () => { await pool.end(); });

const as = async (email) => (await signIn(email)).agent;
const count = async (sql) => (await pool.query(sql)).rows[0].n;
async function send(agent, body, n = 1) {
  const res = await post(agent, `/api/whatsapp-demo/${n}/send`, body);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body;
}
const lastBot = (st) => [...st.messages].reverse().find((m) => m.from === "bot");
/** Tap the option whose label matches, else the first one. */
const tap = (agent, st, re, n = 1) => {
  const opts = lastBot(st).choices?.options ?? [];
  const o = opts.find((x) => re && re.test(x.label)) ?? opts[0];
  assert.ok(o, "the bot offered something to tap: " + lastBot(st).text);
  return send(agent, { tap: { id: o.id, label: o.label } }, n);
};

test("only the owner and branch managers; bad input refused", async () => {
  assert.equal((await (await as(EMAIL.RC)).get("/api/whatsapp-demo/1")).status, 403);
  assert.equal((await (await as(EMAIL.ST1)).get("/api/whatsapp-demo/1")).status, 403);
  assert.equal((await post(await as(EMAIL.RC), "/api/whatsapp-demo-clear")).status, 403);
  const owner = await as(EMAIL.O1);
  assert.equal((await owner.get("/api/whatsapp-demo/1")).status, 200);
  assert.equal((await owner.get("/api/whatsapp-demo/4")).status, 400);
  assert.equal((await post(owner, "/api/whatsapp-demo/1/send", { text: "hi", tap: { id: "1", label: "Book" } })).status, 400);
  assert.equal((await post(owner, "/api/whatsapp-demo/1/send", {})).status, 400);
});

test("a whole booking from the demo phone: real bot, nothing sent, Demo tag, only that branch's staff see the chat", async () => {
  const bm = await as(EMAIL.BMC);
  fakeOutbox.clear();
  let st = await send(bm, { text: "Hi" });
  assert.match(lastBot(st).text, /name/i);
  st = await send(bm, { text: "Demo Devi" });
  st = await tap(bm, st, /all|everyone/i);                                   // gender question → show all
  assert.match(lastBot(st).text, /^Which area are you in\?/);
  st = await send(bm, { location: { lat: 12.9516, lng: 80.1462 } });          // Chrompet
  if (!/^Your nearest branch is Chrompet/.test(lastBot(st).text)) st = await tap(bm, st, /Chrompet/);
  for (let i = 0; i < 8 && !st.bookings.length; i++) st = await tap(bm, st, /yes|confirm|book/i);
  assert.equal(st.bookings.length, 1, "booked: " + lastBot(st).text);
  assert.equal(st.bookings[0].branch, "Chrompet");
  assert.equal(st.customer.name, "Demo Devi");
  assert.equal(st.chat.branch, "Chrompet");
  assert.equal(fakeOutbox.all().length, 0, "nothing left the server");
  assert.ok(st.messages.some((m) => m.from === "customer" && m.text === "📍 Location shared"));

  const owner = await as(EMAIL.O1);
  const boot = (await owner.get("/api/bootstrap")).body;
  assert.equal(boot.customers.find((c) => c.name === "Demo Devi").demo, true);
  assert.equal(boot.appointments.find((a) => a.id === st.bookings[0].id).source, "whatsapp");
  assert.equal(boot.customers.filter((c) => c.demo).length, 1, "real customers carry no Demo tag");

  const rc = (await (await as(EMAIL.RC)).get("/api/chats")).body.chats;     // Chrompet desk
  assert.equal(rc.find((c) => c.id === st.chat.id)?.demo, true);
  const north = (await (await as(EMAIL.BMN)).get("/api/chats")).body.chats; // Anna Nagar manager
  assert.equal(north.find((c) => c.id === st.chat.id), undefined, "another branch does not see it");
});

test("staff take over and reply: shown on the demo phone, nothing sent; the bot stays quiet", async () => {
  const rc = await as(EMAIL.RC), owner = await as(EMAIL.O1);
  const id = (await owner.get("/api/whatsapp-demo/1")).body.chat.id;
  fakeOutbox.clear();
  assert.equal((await post(rc, `/api/chats/${id}/take`)).status, 200);
  const r = await post(rc, `/api/chats/${id}/reply`, { text: "Hello from Chrompet desk" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  let st = (await owner.get("/api/whatsapp-demo/1")).body;
  assert.equal(st.chat.status, "person");
  assert.equal(st.messages.at(-1).from, "staff");
  assert.equal(st.messages.at(-1).text, "Hello from Chrompet desk");
  const before = st.messages.length;
  st = await send(owner, { text: "thanks" });
  assert.equal(st.messages.length, before + 1, "only the customer's message: the bot is quiet");
  assert.equal(fakeOutbox.all().length, 0);
});

test("the sender never sends to a demo number", async () => {
  fakeOutbox.clear();
  await sendText("109876543210027", "+919000000902", "hello", "meta");
  assert.equal(fakeOutbox.all().length, 0);
});

test("start over keeps the bookings; clear removes only demo records", async () => {
  const owner = await as(EMAIL.O1);
  let st = (await post(owner, "/api/whatsapp-demo/1/restart")).body;
  assert.equal(st.messages.length, 0); assert.equal(st.chat, null); assert.equal(st.bookings.length, 1);

  const realCustomers = await count("SELECT count(*)::int n FROM customers WHERE phone_e164 NOT LIKE '+9190000009__' OR phone_e164 IS NULL");
  const realAppts = await count("SELECT count(*)::int n FROM appointments a JOIN customers c ON c.id=a.customer_id WHERE c.phone_e164 NOT LIKE '+9190000009__' OR c.phone_e164 IS NULL");
  await send(owner, { text: "Hi" }, 2);
  const res = await post(owner, "/api/whatsapp-demo-clear");
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.deepEqual(res.body.removed, { customers: 1, bookings: 1, chats: 1 });
  assert.equal(await count("SELECT count(*)::int n FROM customers WHERE phone_e164 LIKE '+9190000009__'"), 0);
  assert.equal(await count("SELECT count(*)::int n FROM whatsapp_chats WHERE sender_e164 LIKE '+9190000009__'"), 0);
  assert.equal(await count("SELECT count(*)::int n FROM customers WHERE phone_e164 NOT LIKE '+9190000009__' OR phone_e164 IS NULL"), realCustomers);
  assert.equal(await count("SELECT count(*)::int n FROM appointments a JOIN customers c ON c.id=a.customer_id WHERE c.phone_e164 NOT LIKE '+9190000009__' OR c.phone_e164 IS NULL"), realAppts);
  st = (await owner.get("/api/whatsapp-demo/1")).body;
  assert.equal(st.bookings.length, 0); assert.equal(st.customer.name, null);
});

test("CHG-1: 'Request a change' after booking and from My bookings: the booking's branch gets 'Needs a person'; no cancel", async () => {
  const owner = await as(EMAIL.O1);
  let st = await send(owner, { text: "Hi" }, 3);
  st = await send(owner, { text: "Demo Ravi" }, 3);
  st = await tap(owner, st, /all/i, 3);
  st = await send(owner, { location: { lat: 12.9516, lng: 80.1462 } }, 3);
  if (!/^Your nearest branch is Chrompet/.test(lastBot(st).text)) st = await tap(owner, st, /Chrompet/, 3);
  for (let i = 0; i < 8 && !st.bookings.length; i++) st = await tap(owner, st, /confirm/i, 3);
  assert.equal(st.bookings.length, 1);
  const labels = lastBot(st).choices.options.map((o) => o.label);
  assert.deepEqual(labels, ["Book another", "My bookings", "Request a change"]);
  assert.doesNotMatch(lastBot(st).text, /cancel/i, "no cancel offered");

  st = await tap(owner, st, /^Request a change$/, 3);
  assert.match(lastBot(st).text, /^Thanks! I've asked the Chrompet team to help you change your /);
  assert.equal(st.chat.status, "waiting");
  assert.equal(st.chat.branch, "Chrompet");
  const rc = (await (await as(EMAIL.RC)).get("/api/chats")).body;
  assert.equal(rc.chats.find((c) => c.id === st.chat.id)?.status, "waiting", "Chrompet desk sees it as Needs a person");
  assert.equal(st.bookings[0].state, "booked", "nothing changed by itself");

  // staff answer and hand back; then My bookings -> Request a change (the button that used to show My bookings again)
  const desk = await as(EMAIL.RC);
  await post(desk, `/api/chats/${st.chat.id}/reply`, { text: "Sure, which day suits you?" });
  await post(desk, `/api/chats/${st.chat.id}/release`);
  st = await send(owner, { text: "my bookings" }, 3);
  assert.deepEqual(lastBot(st).choices.options.map((o) => o.label), ["Book", "Request a change"]);
  st = await tap(owner, st, /^Request a change$/, 3);
  assert.match(lastBot(st).text, /^Thanks! I've asked the Chrompet team/);
  assert.equal(st.chat.status, "waiting");
});

test("A3 on the demo phone: the desk completes the visit → the rating question → stars → comment → the Google link; nothing sent", async () => {
  const owner = await as(EMAIL.O1);
  const LINK = "https://g.page/r/TEST-ONLY-demo-chrompet/review";
  await pool.query("UPDATE branches SET google_review_url=$1 WHERE id='central'", [LINK]);
  fakeOutbox.clear();
  let st = await send(owner, { text: "Hi" }, 2);
  st = await send(owner, { text: "Demo Sita" }, 2);
  st = await tap(owner, st, /all/i, 2);
  st = await send(owner, { location: { lat: 12.9516, lng: 80.1462 } }, 2);
  if (!/^Your nearest branch is Chrompet/.test(lastBot(st).text)) st = await tap(owner, st, /Chrompet/, 2);
  assert.match(lastBot(st).text, /Which service would you like\?\n1 \S.* \(\d+ min · ₹[\d,]+\)\n/, "prices on the service list");
  assert.ok(lastBot(st).choices.options.every((o) => !o.label.includes("min") && /^\d+ min · ₹/.test(o.detail)), "every row: service, then minutes and price");
  st = await tap(owner, st, /^Haircut – Men/, 2);
  assert.deepEqual(lastBot(st).choices.options.map((o) => o.label), ["Any stylist", "ST1", "ST2"], "Chrompet's stylists");
  st = await tap(owner, st, /^ST1$/, 2);
  assert.match(lastBot(st).text, /^Here are the next free times for Haircut – Men with ST1 at Chrompet:/);
  for (let i = 0; i < 4 && !st.bookings.length; i++) st = await tap(owner, st, /confirm/i, 2);
  assert.equal(st.bookings.length, 1, lastBot(st).text);
  const id = st.bookings[0].id;
  // the visit is over (moved to an early morning before the demo clock), then the desk marks it completed (Day view)
  await pool.query("UPDATE appointments SET start_at='2026-11-28T00:30:00Z', end_at='2026-11-28T01:15:00Z', block_end_at='2026-11-28T01:15:00Z' WHERE id=$1", [id]);
  const done = await post(owner, `/api/appointments/${id}/complete`);
  assert.equal(done.status, 200, JSON.stringify(done.body));
  st = (await owner.get("/api/whatsapp-demo/2")).body;
  assert.match(lastBot(st).text, /^Thanks for visiting Chrompet, Demo Sita! We hope you loved your Haircut – Men with ST1\. 💇\nHow would you rate ST1\?/);
  assert.deepEqual(lastBot(st).choices.options.map((o) => o.label), ["★★★★★ Excellent", "★★★★ Good", "★★★ OK", "★★ Poor", "★ Bad", "Skip"]);
  st = await tap(owner, st, /Good$/, 2);
  assert.match(lastBot(st).text, /^Thank you! Anything you'd like to add\?/);
  st = await tap(owner, st, /^No, that's all$/, 2);
  assert.equal(lastBot(st).text, `Thanks, Demo Sita! See you next time. 💇\nIf you have a minute, please review us on Google: ${LINK}`);
  assert.equal((await pool.query("SELECT rating FROM appointments WHERE id=$1", [id])).rows[0].rating, 4);
  assert.equal(fakeOutbox.all().length, 0, "nothing left the server");
});

test("Finish the visit (demo only): the next booking is done now and the rating question shows on the demo phone", async () => {
  const owner = await as(EMAIL.O1);
  await post(owner, "/api/whatsapp-demo-clear");
  assert.equal((await post(owner, "/api/whatsapp-demo/3/finish-visit")).status, 400, "nothing booked yet");
  let st = await send(owner, { text: "Hi" }, 3);
  st = await send(owner, { text: "Demo Lata" }, 3);
  st = await tap(owner, st, /all/i, 3);
  st = await send(owner, { location: { lat: 12.9516, lng: 80.1462 } }, 3);
  if (!/^Your nearest branch is Chrompet/.test(lastBot(st).text)) st = await tap(owner, st, /Chrompet/, 3);
  for (let i = 0; i < 8 && !st.bookings.length; i++) st = await tap(owner, st, /^(Haircut|Any stylist|Confirm)/i, 3);
  assert.equal(st.bookings.length, 1);
  assert.equal((await post(await as(EMAIL.RC), "/api/whatsapp-demo/3/finish-visit")).status, 403, "desk staff can't use the demo");
  const r = await post(owner, "/api/whatsapp-demo/3/finish-visit");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  st = r.body;
  assert.equal(st.bookings[0].state, "completed");
  assert.match(lastBot(st).text, /^Thanks for visiting Chrompet, Demo Lata!.*\nHow would you rate ST\d\?/s);
  assert.deepEqual(lastBot(st).choices.options.map((o) => o.label).at(-1), "Skip");
  const ev = (await pool.query("SELECT note FROM appointment_events WHERE appointment_id=$1 ORDER BY seq DESC LIMIT 1", [st.bookings[0].id])).rows[0];
  assert.equal(ev.note, "WhatsApp demo: visit finished");
  st = await tap(owner, st, /★★★★★/, 3);
  assert.match(lastBot(st).text, /^Thank you! Anything you'd like to add\?/);
  assert.equal(fakeOutbox.all().length, 0, "nothing left the server");
});

test("a payment link sent to a demo customer: a 'Pay ₹…' button on the demo phone that opens the link; nothing sent", async () => {
  const keys = { RAZORPAY_KEY_ID: "rzp_test_FAKEKEY0027", RAZORPAY_KEY_SECRET: "fake-key-secret-DDDD", RAZORPAY_WEBHOOK_SECRET: "fake-webhook-secret-DDDD" };
  Object.assign(process.env, keys);
  try {
    const owner = await as(EMAIL.O1);
    let st = (await owner.get("/api/whatsapp-demo/3")).body;
    const id = st.bookings[0].id;                                   // the visit finished in the test above
    assert.equal(st.bookings[0].state, "completed");
    fakeOutbox.clear();
    const made = await post(owner, `/api/appointments/${id}/payment/link`, { amount: 400 });
    assert.equal(made.status, 200, JSON.stringify(made.body));
    const sent = await post(owner, `/api/appointments/${id}/payment/send`);
    assert.equal(sent.status, 200, JSON.stringify(sent.body));
    st = (await owner.get("/api/whatsapp-demo/3")).body;
    const m = st.messages.at(-1);
    assert.equal(m.from, "staff");
    assert.deepEqual([m.choices.kind, m.choices.label], ["link", "Pay ₹400"]);
    assert.equal(m.choices.url, made.body.link.url);
    assert.match(m.choices.body, /^Hi Demo Lata, thank you for visiting Chrompet! Your bill for .+ is ₹400\./);
    assert.doesNotMatch(m.choices.body, /https:/, "the link is behind the button");
    assert.equal(fakeOutbox.all().length, 0, "nothing left the server");
  } finally { for (const k of Object.keys(keys)) delete process.env[k]; }
});

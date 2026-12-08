// Payments after the visit (019, decision PAY-1, developer 2026-12-07): a Razorpay Payment Link (faked here: no
// network), sent on WhatsApp or opened at the desk, or the desk marks cash / card machine / UPI. Undo: owner or a
// manager, with a reason. Razorpay's webhook is trusted only with a valid signature, each event once.
// Demo clock: Sunday 29 Nov 2026, 18:00 IST. Every name, number and key here is made up.
import { createHmac } from "node:crypto";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const META_SECRET = "test-app-secret-PPPP3232", PNID = "109876543210032", WEBHOOK_SECRET = "whsec-test-PPPP3232";
const PHONE = "+919000000320";
process.env.META_VERIFY_TOKEN = "test-verify-token-PPPP"; process.env.META_APP_SECRET = META_SECRET;
process.env.META_ACCESS_TOKEN = "test-access-token-PPPP"; process.env.META_PHONE_NUMBER_ID = PNID;
delete process.env.WHATSAPP_OPEN_TO_ALL; delete process.env.WHATSAPP_PROVIDER; process.env.WHATSAPP_ALLOWED_SENDERS = "";
const KEYS = { RAZORPAY_KEY_ID: "rzp_test_FAKEKEY0032", RAZORPAY_KEY_SECRET: "fake-key-secret-PPPP", RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET };
Object.assign(process.env, KEYS); delete process.env.PAYMENTS_LIVE;

const { freshDb, pool, request, signIn, post, EMAIL } = await import("./helpers.js");
const { fakeRazorpay } = await import("../src/services/razorpay.js");
const { fakeOutbox } = await import("../src/services/whatsapp-sender.js");

// bookings of the made-up customer "Pay Test" (times on Sun 29 Nov, IST)
const BOOKINGS = [
  ["P1", "central", "ST1", "13:00", "completed"], ["P2", "central", "ST1", "17:30", "booked"],    // P2: started, not ended
  ["P3", "central", "ST1", "19:00", "booked"], ["P4", "central", "ST1", "14:00", "cancelled"],
  ["P5", "north", "ST2", "09:00", "completed"], ["P6", "central", "ST1", "15:00", "completed"],
  ["P7", "central", "ST1", "16:00", "completed"], ["P8", "central", "ST1", "11:00", "completed"],
  ["P9", "central", "ST1", "08:00", "completed"],
];
before(async () => {
  await freshDb();
  await pool.query("UPDATE orgs SET whatsapp_phone_number_id=$1 WHERE id='demo'", [PNID]);
  await pool.query("INSERT INTO customers (id, org_id, display_name, phone_e164, created_via) VALUES ('C-PAY','demo','Pay Test',$1,'desk')", [PHONE]);
  for (const [id, branch, staff, time, status] of BOOKINGS) {
    const [h, m] = time.split(":").map(Number);
    const e = h * 60 + m + 45, hhmm = `${String(Math.floor(e / 60)).padStart(2, "0")}:${String(e % 60).padStart(2, "0")}`;
    const start = `2026-11-29T${time}:00+05:30`, end = `2026-11-29T${hhmm}:00+05:30`;
    await pool.query(
      `INSERT INTO appointments (id, org_id, branch_id, staff_id, customer_id, service_id, start_at, end_at, block_end_at, status, source, created_by, price_at_booking)
       VALUES ($1,'demo',$2,$3,'C-PAY','haircut',$4,$5,$5,$6,'front_desk','m-R-Central',400)`, [id, branch, staff, start, end, status]);
  }
});
after(async () => { await pool.end(); });

const as = async (who) => (await signIn(EMAIL[who])).agent;
const pay = (agent, id) => agent.get(`/api/appointments/${id}/payment`);
const act = (agent, id, what, body = {}) => post(agent, `/api/appointments/${id}/payment/${what}`, body);
const rows = async (id) => (await pool.query("SELECT method, status, amount::float AS amount, provider_link_id, provider_method FROM payments WHERE appointment_id=$1 ORDER BY id", [id])).rows;
const linkId = async (id) => (await pool.query("SELECT provider_link_id FROM payments WHERE appointment_id=$1 AND status='pending'", [id])).rows[0]?.provider_link_id;
function hook(event, linkIdValue, eventId, { signature, method = "card" } = {}) {
  const raw = JSON.stringify({ entity: "event", event, payload: {
    payment_link: { entity: { id: linkIdValue, status: event.split(".")[1] } },
    payment: { entity: { id: `pay_hook_${eventId}`, method, status: "captured" } } } });
  const sig = signature ?? createHmac("sha256", WEBHOOK_SECRET).update(raw).digest("hex");
  return request().post("/api/payments/razorpay-webhook").set("Content-Type", "application/json")
    .set("X-Razorpay-Signature", sig).set("x-razorpay-event-id", eventId).send(raw);
}

test("a payment link: only the amount and the service go to Razorpay (no name or phone); the same amount reuses the link; a new amount replaces it", async () => {
  const rc = await as("RC");
  const first = await pay(rc, "P1");
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.deepEqual([first.body.due, first.body.price, first.body.paid, first.body.link, first.body.online], [true, 400, null, null, "ready"]);
  assert.equal(first.body.testMode, true, "a test key: the big-QR screen says Test mode");
  fakeRazorpay.clear();
  const made = await act(rc, "P1", "link");
  assert.equal(made.status, 200, JSON.stringify(made.body));
  assert.match(made.body.link.url, /^https:\/\/rzp\.io\/i\/fake\d+$/);
  const [call] = fakeRazorpay.calls();
  assert.equal(call.path, "/payment_links");
  assert.equal(call.body.amount, 40000, "paise");
  assert.equal(call.body.currency, "INR");
  assert.deepEqual(call.body.notify, { sms: false, email: false });
  assert.equal(call.body.reminder_enable, false);
  assert.equal(call.body.description, "Haircut – Men at Chrompet");
  assert.ok(!("customer" in call.body));
  assert.doesNotMatch(JSON.stringify(call.body), /Pay Test|9000000320/, "nothing personal is sent");
  assert.ok(call.body.reference_id.length <= 40);
  assert.ok(call.body.expire_by > Date.now() / 1000 + 15 * 60, "at least 15 minutes ahead (real clock)");

  const again = await act(rc, "P1", "link");
  assert.equal(again.body.link.url, made.body.link.url, "same amount: the open link is reused");
  assert.equal(fakeRazorpay.calls().length, 1, "Razorpay was not asked again (test mode allows only 30 links)");

  const oldId = await linkId("P1");
  const changed = await act(rc, "P1", "link", { amount: 450 });
  assert.equal(changed.status, 200);
  assert.notEqual(changed.body.link.url, made.body.link.url);
  assert.equal(changed.body.link.amount, 450);
  assert.equal(fakeRazorpay.link(oldId).status, "cancelled", "the old link can't be paid any more");
  assert.deepEqual((await rows("P1")).map((r) => r.status), ["cancelled", "pending"]);
});

test("paid on Razorpay's page: the panel's check records it once; the booking shows paid; nothing more can be taken", async () => {
  const rc = await as("RC");
  fakeRazorpay.pay(await linkId("P1"), "upi");
  const r = await pay(rc, "P1");
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.paid.amount, r.body.paid.method, r.body.paid.via, r.body.link], [450, "online", "upi", null]);
  const boot = (await rc.get("/api/bootstrap")).body;
  assert.deepEqual({ ...boot.appointments.find((a) => a.id === "P1").paid, at: undefined }, { amount: 450, method: "online", at: undefined });
  assert.equal((await act(rc, "P1", "mark", { method: "cash" })).body.error, "ALREADY_PAID");
  assert.equal((await act(rc, "P1", "link")).status, 409);
  const owner = await as("O1");
  const undo = await act(owner, "P1", "undo", { reason: "testing an online undo" });
  assert.deepEqual([undo.status, undo.body.error], [409, "CANNOT_UNDO_ONLINE"]);
  const st1Boot = (await (await as("ST1")).get("/api/bootstrap")).body;
  assert.equal(st1Boot.appointments.find((a) => a.id === "P1")?.paid, undefined, "stylists never see money");
});

test("Razorpay's webhook: a bad signature is refused; a valid one marks paid; the same event twice counts once; unknown links are ignored", async () => {
  const bm = await as("BMC");
  assert.equal((await act(bm, "P6", "link")).status, 200);
  const id = await linkId("P6");
  assert.equal((await hook("payment_link.paid", id, "evt_bad", { signature: "0".repeat(64) })).status, 400);
  assert.deepEqual((await rows("P6")).map((r) => r.status), ["pending"], "nothing changed");
  assert.equal((await hook("payment_link.paid", id, "evt_1")).status, 200);
  assert.equal((await hook("payment_link.paid", id, "evt_1")).status, 200);
  const after = await rows("P6");
  assert.deepEqual(after.map((r) => [r.status, r.provider_method]), [["paid", "card"]]);
  assert.equal((await pool.query("SELECT count(*)::int n FROM payment_webhook_events WHERE event_id='evt_1'")).rows[0].n, 1);
  assert.equal((await hook("payment_link.paid", "plink_not_ours", "evt_2")).status, 200, "e.g. a link made on the laptop");
  assert.equal((await pay(bm, "P6")).body.paid.method, "online");
});

test("the desk marks cash: the open link is cancelled; undo is for the owner or a manager, with a reason; then it can be marked again", async () => {
  const rc = await as("RC");
  assert.equal((await act(rc, "P7", "link")).status, 200);
  const id = await linkId("P7");
  const cash = await act(rc, "P7", "mark", { method: "cash" });
  assert.equal(cash.status, 200, JSON.stringify(cash.body));
  assert.deepEqual([cash.body.paid.method, cash.body.paid.amount, cash.body.paid.canUndo], ["cash", 400, false]);
  assert.equal(fakeRazorpay.link(id).status, "cancelled", "the customer can't pay twice");
  assert.equal((await act(rc, "P7", "undo", { reason: "wrong booking" })).status, 403, "a receptionist can't undo");
  const bm = await as("BMC");
  assert.equal((await pay(bm, "P7")).body.paid.canUndo, true);
  assert.equal((await act(bm, "P7", "undo", {})).status, 400, "a reason is required");
  assert.equal((await act(bm, "P7", "undo", { reason: "x" })).status, 400);
  const undone = await act(bm, "P7", "undo", { reason: "marked the wrong booking" });
  assert.equal(undone.status, 200);
  assert.equal(undone.body.paid, null);
  assert.equal(undone.body.undone[0].reason, "marked the wrong booking");
  const upi = await act(rc, "P7", "mark", { method: "upi", amount: 380 });
  assert.deepEqual([upi.status, upi.body.paid.method, upi.body.paid.amount], [200, "upi", 380]);
  assert.deepEqual((await rows("P7")).map((r) => r.status), ["cancelled", "undone", "paid"]);
});

test("the customer paid the open link just before the desk marks cash: the online payment is kept, the mark refused", async () => {
  const rc = await as("RC");
  assert.equal((await act(rc, "P8", "link")).status, 200);
  fakeRazorpay.pay(await linkId("P8"), "netbanking");
  const r = await act(rc, "P8", "mark", { method: "cash" });
  assert.deepEqual([r.status, r.body.error], [409, "ALREADY_PAID"]);
  assert.deepEqual((await rows("P8")).map((x) => [x.method, x.status, x.provider_method]), [["online", "paid", "netbanking"]]);
});

test("who and when: stylist 403, another branch 403, another salon 404; not started, cancelled 409; bad amounts and methods 400", async () => {
  assert.equal((await pay(await as("ST1"), "P1")).status, 403);
  assert.equal((await pay(await as("BMN"), "P1")).status, 403, "Anna Nagar's manager, a Chrompet booking");
  assert.equal((await pay(await as("GM"), "P1")).status, 403, "GM-South doesn't run Chrompet");
  assert.equal((await pay(await as("XO"), "P1")).status, 404);
  const rc = await as("RC");
  assert.equal((await pay(rc, "P5")).status, 403, "the Chrompet desk, an Anna Nagar booking");
  assert.equal((await pay(rc, "P3")).body.due, false);
  assert.deepEqual([(await act(rc, "P3", "link")).status, (await act(rc, "P3", "mark", { method: "cash" })).body.error], [409, "PAYMENT_NOT_DUE"]);
  assert.equal((await act(rc, "P4", "mark", { method: "cash" })).body.error, "PAYMENT_NOT_DUE", "cancelled");
  assert.equal((await pay(rc, "P2")).body.due, true, "started, still booked");
  for (const bad of [{ method: "cash", amount: 0 }, { method: "cash", amount: 100001 }, { method: "bitcoin" }, { method: "cash", amount: "400" }, { method: "cash", extra: 1 }])
    assert.equal((await act(rc, "P2", "mark", bad)).status, 400, JSON.stringify(bad));
  assert.equal((await act(rc, "P2", "link", { amount: 0.5 })).status, 400);
});

test("WhatsApp: only to a customer on the allowed list, inside the 24-hour window; then the receipt when paid", async () => {
  const rc = await as("RC");
  assert.equal((await act(rc, "P2", "link")).status, 200);
  let r = await act(rc, "P2", "send");
  assert.deepEqual([r.status, r.body.error], [422, "CHAT_NOT_ALLOWED"], "not on the allowed list");
  process.env.WHATSAPP_ALLOWED_SENDERS = PHONE;
  assert.equal((await pay(rc, "P2")).body.whatsapp, "window_closed");
  r = await act(rc, "P2", "send");
  assert.deepEqual([r.status, r.body.error], [422, "CHAT_WINDOW_CLOSED"], "the customer hasn't written in the last 24 hours");
  // the customer writes Hi (Meta webhook, signed)
  const raw = JSON.stringify({ object: "whatsapp_business_account", entry: [{ id: "1", changes: [{ field: "messages", value: {
    messaging_product: "whatsapp", metadata: { display_phone_number: "15550000000", phone_number_id: PNID },
    messages: [{ from: PHONE.slice(1), id: "wamid.P32-1", timestamp: "1", type: "text", text: { body: "Hi" } }] } }] }] });
  const inbound = await request().post("/api/whatsapp/webhook").set("Content-Type", "application/json")
    .set("X-Hub-Signature-256", "sha256=" + createHmac("sha256", META_SECRET).update(raw).digest("hex")).send(raw);
  assert.equal(inbound.status, 200);
  fakeOutbox.clear();
  r = await act(rc, "P2", "send");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.link.sentAt);
  const out = fakeOutbox.all().filter((m) => m.to === PHONE);
  assert.equal(out.length, 1);
  assert.match(out[0].body, /Your bill for Haircut – Men is ₹400\.\n.*\nPay ₹400\nhttps:\/\/rzp\.io\/i\/fake\d+$/);
  // WhatsApp gets one "Pay ₹400" button that opens the link (cta_url), not the bare link
  assert.equal(out[0].interactive?.type, "cta_url");
  assert.equal(out[0].interactive.action.parameters.display_text, "Pay ₹400");
  assert.match(out[0].interactive.action.parameters.url, /^https:\/\/rzp\.io\/i\/fake\d+$/);
  assert.doesNotMatch(out[0].interactive.body.text, /https:/, "the link is behind the button");
  assert.equal((await pool.query("SELECT count(*)::int n FROM whatsapp_messages WHERE kind='payment_link'")).rows[0].n, 1, "kept in the chat");
  fakeOutbox.clear();
  fakeRazorpay.pay(await linkId("P2"), "upi");
  assert.equal((await pay(rc, "P2")).body.paid.method, "online");
  assert.match(fakeOutbox.all().filter((m) => m.to === PHONE).map((m) => m.body).join("\n"), /^Payment received: ₹400 for Haircut – Men at Chrompet\. Thank you, Pay Test!/);
  process.env.WHATSAPP_ALLOWED_SENDERS = "";
});

test("live keys are refused without PAYMENTS_LIVE=yes; without keys only desk marks work; Razorpay down saves nothing", async () => {
  const rc = await as("RC");
  try {
    process.env.RAZORPAY_KEY_ID = "rzp_live_FAKEKEY0032";
    const locked = (await pay(rc, "P9")).body;
    assert.deepEqual([locked.online, locked.testMode], ["live_locked", false]);
    assert.equal((await act(rc, "P9", "link")).body.error, "PAYMENTS_LIVE_LOCKED");
    delete process.env.RAZORPAY_KEY_ID; delete process.env.RAZORPAY_KEY_SECRET;
    assert.equal((await pay(rc, "P9")).body.online, "off");
    assert.equal((await act(rc, "P9", "link")).body.error, "PAYMENTS_NOT_SET_UP");
  } finally { Object.assign(process.env, KEYS); }
  fakeRazorpay.failNext();
  const down = await act(rc, "P9", "link");
  assert.deepEqual([down.status, down.body.error], [502, "PAYMENT_PROVIDER_FAILED"]);
  assert.deepEqual(await rows("P9"), [], "no half-made payment is kept");
  assert.equal((await act(rc, "P9", "mark", { method: "card" })).status, 200, "the desk can still take the money");
});

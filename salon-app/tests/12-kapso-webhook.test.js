// The Kapso door (decision KAP-1): Kapso's "meta" webhook kind forwards Meta's payload, signed with OUR secret in
// X-Webhook-Signature (plain hex, no "sha256=" prefix). Replies must leave through Kapso, from the Kapso number.
// No network: the sender is the fake that records messages (NODE_ENV=test). All numbers and secrets here are made up.
import { createHmac } from "node:crypto";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const KSECRET = "test-kapso-webhook-secret-DDDD4444", MSECRET = "test-app-secret-BBBB2222";
const KPNID = "597900000000001", MPNID = "109876543210001";
const ME = "+919000000160", STRANGER = "+919000000199";
process.env.META_VERIFY_TOKEN = "test-verify-token-AAAA1111"; process.env.META_APP_SECRET = MSECRET;
process.env.META_ACCESS_TOKEN = "test-access-token-CCCC3333"; process.env.META_PHONE_NUMBER_ID = MPNID;
process.env.KAPSO_WEBHOOK_SECRET = KSECRET; process.env.KAPSO_PHONE_NUMBER_ID = KPNID;
process.env.WHATSAPP_ALLOWED_SENDERS = ME;
delete process.env.WHATSAPP_PROVIDER;

const { freshDb, pool, request, useFakePlaces } = await import("./helpers.js");
useFakePlaces();                                   // "Pammal" -> Google (faked) -> Pallavaram
const { fakeOutbox } = await import("../src/services/whatsapp-sender.js");
const { resetLimiter } = await import("../src/routes/whatsapp.js");

before(async () => {
  await freshDb();
  await pool.query("UPDATE orgs SET whatsapp_phone_number_id=$1 WHERE id='demo'", [KPNID]);
  await pool.query("UPDATE orgs SET whatsapp_phone_number_id=$1 WHERE id='other'", [MPNID]);
});
after(async () => { await pool.end(); });

let n = 0;
// Kapso's own event shape (kind "kapso", payload v2, whatsapp.message.received)
const payload = (from, text, { id = `wamid.KAPSO${++n}`, pnid = KPNID } = {}) => ({
  message: { id, timestamp: "1", type: "text", text: { body: text }, kapso: { direction: "inbound", status: "received", content: text } },
  conversation: { id: "conv_1", phone_number: from, status: "active", phone_number_id: pnid },
  is_new_conversation: false, phone_number_id: pnid,
});
// Meta's shape, for Meta's own door
const metaPayload = (from, text, { id = `wamid.META${++n}`, pnid = MPNID } = {}) => ({
  object: "whatsapp_business_account",
  entry: [{ id: "1", changes: [{ field: "messages", value: {
    messaging_product: "whatsapp", metadata: { display_phone_number: "56900000000", phone_number_id: pnid },
    messages: [{ from: from.slice(1), id, timestamp: "1", type: "text", text: { body: text } }] } }] }],
});
const hex = (raw, secret = KSECRET) => createHmac("sha256", secret).update(raw).digest("hex");
async function post(path, body, headers) {
  const raw = typeof body === "string" ? body : JSON.stringify(body);
  const req = request().post(path).set("Content-Type", "application/json");
  for (const [k, v] of Object.entries(headers(raw))) req.set(k, v);
  return req.send(raw);
}
const kapso = (body, sig = (raw) => hex(raw), event = "whatsapp.message.received") => post("/api/whatsapp/kapso-webhook", body,
  (raw) => ({ "X-Webhook-Event": event, ...(sig === null ? {} : { "X-Webhook-Signature": sig(raw) }) }));
const count = async (sql) => Number((await pool.query(sql)).rows[0].n);
const stored = () => count("SELECT (SELECT count(*) FROM whatsapp_messages) + (SELECT count(*) FROM customers) AS n");

test("Kapso secret missing → 503, door shut", async () => {
  delete process.env.KAPSO_WEBHOOK_SECRET;
  try { assert.equal((await kapso(payload(ME, "Hi"))).status, 503); }
  finally { process.env.KAPSO_WEBHOOK_SECRET = KSECRET; }
});

test("bad, missing, Meta-style, wrong-secret or tampered signature → 401, nothing stored or sent", async () => {
  resetLimiter();
  const before = await stored();
  fakeOutbox.clear();
  const body = payload(ME, "Hi");
  const statuses = [
    (await kapso(body, null)).status,                                           // missing
    (await kapso(body, () => "a".repeat(64))).status,                           // wrong value
    (await kapso(body, (raw) => "sha256=" + hex(raw))).status,                  // Meta's prefix format: not Kapso's
    (await kapso(body, (raw) => hex(raw, "another-secret"))).status,            // another secret
    (await kapso(body, (raw) => hex(raw, MSECRET))).status,                     // Meta's app secret does not open the Kapso door
    (await post("/api/whatsapp/kapso-webhook", JSON.stringify(body).replace("Hi", "Hello"),
      () => ({ "X-Webhook-Signature": hex(JSON.stringify(body)) }))).status,     // body changed after signing
  ];
  assert.deepEqual(statuses, [401, 401, 401, 401, 401, 401]);
  assert.equal(await stored(), before);
  assert.equal(fakeOutbox.all().length, 0);
  resetLimiter();
});

test("a Kapso-signed body does not open Meta's door", async () => {
  const body = metaPayload(ME, "Hi");
  const res = await post("/api/whatsapp/webhook", body, (raw) => ({ "X-Hub-Signature-256": "sha256=" + hex(raw) }));
  assert.equal(res.status, 401);
  resetLimiter();
});

test("valid message from an allowed number → replies go out through Kapso, from the Kapso number", async () => {
  fakeOutbox.clear();
  const res = await kapso(payload(ME, "Hi"));
  assert.equal(res.status, 200);
  const sent = fakeOutbox.all().filter((m) => m.to === ME);
  assert.ok(sent.length >= 1, "the chat answered");
  for (const m of sent) { assert.equal(m.provider, "kapso"); assert.equal(m.phoneNumberId, KPNID); }
});

test("same message id delivered twice (Kapso retry) → handled once", async () => {
  const body = payload(ME, "Hi", { id: "wamid.KAPSO-RETRY" });
  fakeOutbox.clear();
  assert.equal((await kapso(body)).status, 200);
  const first = fakeOutbox.all().length;
  assert.equal((await kapso(body)).status, 200);
  assert.equal(fakeOutbox.all().length, first);
});

test("number not on the allowed list → 200, no reply, nothing stored", async () => {
  const before = await stored();
  fakeOutbox.clear();
  assert.equal((await kapso(payload(STRANGER, "Hi"))).status, 200);
  assert.equal(fakeOutbox.all().length, 0);
  assert.equal(await stored(), before);
});

test("Meta's phone_number_id arriving at the Kapso door is ignored (the door only serves its own number)", async () => {
  fakeOutbox.clear();
  assert.equal((await kapso(payload(ME, "Hi", { pnid: MPNID }))).status, 200);
  assert.equal(fakeOutbox.all().length, 0);
});

test("other Kapso events (delivered, read...) and our own outbound echoes → 200, no reply", async () => {
  fakeOutbox.clear();
  assert.equal((await kapso(payload(ME, "Hi"), undefined, "whatsapp.message.delivered")).status, 200);
  const echo = payload(ME, "Hi"); echo.message.kapso.direction = "outbound";
  assert.equal((await kapso(echo)).status, 200);
  assert.equal(fakeOutbox.all().length, 0);
});

test("a full booking chat through the Kapso door: name → gender → area → branch → service → stylist → time → summary → confirmed", async () => {
  const say = async (text) => { fakeOutbox.clear(); assert.equal((await kapso(payload(ME, text))).status, 200); return fakeOutbox.all().map((m) => m.body).join("\n"); };
  await say("Hi");                                      // greeting (or name question if new)
  let r = await say("Hi");
  if (/name/i.test(r)) r = await say("Kapso Tester");  // a new customer goes straight into booking
  else r = await say("1");
  if (/Which services should I show you/.test(r)) r = await say("1");
  assert.match(r, /Which area are you in/);
  r = await say("Pammal"); assert.match(r, /Your nearest branch is Pallavaram/); assert.match(r, /Which service/);
  r = await say("1"); assert.match(r, /preferred stylist/i);
  r = await say("1"); assert.match(r, /free times for .+ at Pallavaram/i);
  r = await say("1"); assert.match(r, /Shall I book it\?/);
  r = await say("1");
  assert.match(r, /You're booked!/);
  const booked = await count("SELECT count(*) AS n FROM appointments a JOIN customers c ON c.id = a.customer_id WHERE c.phone_e164 = '+919000000160'");
  assert.ok(booked >= 1, "an appointment was stored for the WhatsApp customer");
});

test("a tapped button (interactive button_reply) works exactly like typing its number", async () => {
  const tap = (id) => { const p = payload(ME, ""); p.message.type = "interactive"; delete p.message.text;
    p.message.interactive = { type: "button_reply", button_reply: { id, title: "Book" } }; return p; };
  fakeOutbox.clear(); assert.equal((await kapso(payload(ME, "Hi"))).status, 200);
  fakeOutbox.clear(); assert.equal((await kapso(tap("1"))).status, 200);   // "Book": gender is saved, so the area question
  assert.match(fakeOutbox.all().map((m) => m.body).join("\n"), /Which area are you in/);
  fakeOutbox.clear(); assert.equal((await kapso(payload(ME, "Pammal"))).status, 200);
  const r = fakeOutbox.all().map((m) => m.body).join("\n");
  assert.match(r, /Which service/);
  assert.ok(fakeOutbox.all().every((m) => m.interactive), "the service question is sent with buttons or a list");
});

test("Meta's door still replies through Meta, from Meta's number", async () => {
  fakeOutbox.clear();
  const body = metaPayload(ME, "Hi", { id: "wamid.META-ONE" });
  const res = await post("/api/whatsapp/webhook", body, (raw) => ({ "X-Hub-Signature-256": "sha256=" + hex(raw, MSECRET) }));
  assert.equal(res.status, 200);
  const sent = fakeOutbox.all().filter((m) => m.to === ME);
  assert.ok(sent.length >= 1);
  for (const m of sent) { assert.equal(m.provider, "meta"); assert.equal(m.phoneNumberId, MPNID); }
});

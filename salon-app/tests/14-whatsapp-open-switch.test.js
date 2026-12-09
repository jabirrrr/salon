// W-LIVE switch (off by default) and the per-number cap. Through the Kapso door; no network (fake sender).
import { createHmac } from "node:crypto";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const KSECRET = "test-kapso-webhook-secret-EEEE5555", KPNID = "597900000000002";
const TEAM = "+919000000170", STRANGER1 = "+919000000171", STRANGER2 = "+919000000172", CHATTY = "+919000000173";
process.env.META_VERIFY_TOKEN = "v"; process.env.META_APP_SECRET = "s"; process.env.META_ACCESS_TOKEN = "t"; process.env.META_PHONE_NUMBER_ID = "1";
process.env.KAPSO_WEBHOOK_SECRET = KSECRET; process.env.KAPSO_PHONE_NUMBER_ID = KPNID;
process.env.WHATSAPP_ALLOWED_SENDERS = TEAM;
delete process.env.WHATSAPP_OPEN_TO_ALL; delete process.env.WHATSAPP_PROVIDER;

const { freshDb, pool, request } = await import("./helpers.js");
const { fakeOutbox } = await import("../src/services/whatsapp-sender.js");
const { setSenderLimitForTests } = await import("../src/routes/whatsapp.js");

before(async () => { await freshDb(); await pool.query("UPDATE orgs SET whatsapp_phone_number_id=$1 WHERE id='demo'", [KPNID]); });
after(async () => { delete process.env.WHATSAPP_OPEN_TO_ALL; setSenderLimitForTests(10_000); await pool.end(); });

let n = 0;
function send(from, text) {
  const raw = JSON.stringify({ message: { id: `wamid.OPEN${++n}`, type: "text", text: { body: text }, kapso: { direction: "inbound" } },
    conversation: { phone_number: from, phone_number_id: KPNID }, phone_number_id: KPNID });
  return request().post("/api/whatsapp/kapso-webhook").set("Content-Type", "application/json")
    .set("X-Webhook-Event", "whatsapp.message.received")
    .set("X-Webhook-Signature", createHmac("sha256", KSECRET).update(raw).digest("hex")).send(raw);
}
const repliesTo = (who) => fakeOutbox.all().filter((m) => m.to === who);
const customers = async (phone) => Number((await pool.query("SELECT count(*) AS n FROM customers WHERE phone_e164=$1", [phone])).rows[0].n);

test("switch OFF (default): a stranger gets no reply and nothing is stored", async () => {
  fakeOutbox.clear();
  assert.equal((await send(STRANGER1, "Hi")).status, 200);
  assert.equal(repliesTo(STRANGER1).length, 0);
  assert.equal(await customers(STRANGER1), 0);
});

test("switch OFF: only exactly 'yes' turns it on ('true', '1', 'on', 'Yes please' do not)", async () => {
  for (const v of ["true", "1", "on", "Yes please"]) {
    process.env.WHATSAPP_OPEN_TO_ALL = v; fakeOutbox.clear();
    await send(STRANGER1, "Hi");
    assert.equal(repliesTo(STRANGER1).length, 0, `"${v}" must not open the door`);
  }
  delete process.env.WHATSAPP_OPEN_TO_ALL;
});

test("switch ON: a stranger gets ONE welcome with the short privacy note and the name question, and can sign up", async () => {
  process.env.WHATSAPP_OPEN_TO_ALL = "yes";
  try {
    fakeOutbox.clear();
    assert.equal((await send(STRANGER2, "Hi")).status, 200);
    const r = repliesTo(STRANGER2).map((m) => m.body);
    assert.equal(r.length, 1, "one message, not a separate notice (developer 2026-12-09)");
    assert.match(r[0], /^Welcome to .+! 👋\n_We keep your number, name, gender and bookings only for your appointments, never for marketing\. To delete them, tell us at the desk\._\n\*What's your name\?\*$/);
    fakeOutbox.clear();
    await send(STRANGER2, "Priya");
    assert.match(repliesTo(STRANGER2).map((m) => m.body).join("\n"), /Thanks, Priya!/);
    assert.equal(await customers(STRANGER2), 1);
  } finally { delete process.env.WHATSAPP_OPEN_TO_ALL; }
});

test("switch OFF: team numbers on the allow-list get no privacy notice (unchanged behaviour)", async () => {
  fakeOutbox.clear();
  await send(TEAM, "Hi");
  const r = repliesTo(TEAM).map((m) => m.body).join("\n");
  assert.ok(r.length > 0);
  assert.doesNotMatch(r, /We keep your number/);
});

test("per-number cap: after the limit a number gets silence until the window ends; others are unaffected", async () => {
  setSenderLimitForTests(3);
  try {
    process.env.WHATSAPP_ALLOWED_SENDERS = `${TEAM}, ${CHATTY}`;
    fakeOutbox.clear();
    for (let i = 0; i < 5; i++) assert.equal((await send(CHATTY, "Hi")).status, 200);
    assert.equal(repliesTo(CHATTY).length, 3, "only the first 3 messages are answered");
    fakeOutbox.clear();
    await send(TEAM, "Hi");
    assert.ok(repliesTo(TEAM).length > 0, "another number still gets answers");
  } finally { process.env.WHATSAPP_ALLOWED_SENDERS = TEAM; setSenderLimitForTests(10_000); }
});

// After-visit feedback on WhatsApp (D13, PRD §22 W-40..W-42, BR-111). Staff mark a visit completed -> ONE rating list
// -> rating saved -> optional comment -> thank-you. Through the Kapso door; no network (fake sender).
import { createHmac } from "node:crypto";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const KSECRET = "test-kapso-webhook-secret-FFFF6666", KPNID = "597900000000003";
const ME = "+919000000180", STRANGER = "+919000000181";
process.env.META_VERIFY_TOKEN = "v"; process.env.META_APP_SECRET = "s"; process.env.META_ACCESS_TOKEN = "t"; process.env.META_PHONE_NUMBER_ID = "1";
process.env.KAPSO_WEBHOOK_SECRET = KSECRET; process.env.KAPSO_PHONE_NUMBER_ID = KPNID;
process.env.WHATSAPP_ALLOWED_SENDERS = ME;
delete process.env.WHATSAPP_OPEN_TO_ALL; delete process.env.WHATSAPP_PROVIDER;

const { freshDb, pool, request, signIn, ORIGIN, EMAIL } = await import("./helpers.js");
const { fakeOutbox } = await import("../src/services/whatsapp-sender.js");
const { requestFeedback } = await import("../src/services/whatsapp-feedback.js");
const { now } = await import("../src/services/clock.js");

let owner, apptMe, apptStranger;
/** A seed 'booked' visit moved to a quiet past morning (so it is over at the demo clock) and to the given customer. */
async function pastVisitFor(phone, name, daysAgo, skip = []) {
  const c = (await pool.query(
    `INSERT INTO customers (org_id, display_name, phone_e164, created_via) VALUES ('demo',$1,$2,'whatsapp')
     ON CONFLICT (org_id, phone_e164) DO UPDATE SET display_name = EXCLUDED.display_name RETURNING id`, [name, phone])).rows[0].id;
  const a = (await pool.query(
    "SELECT id FROM appointments WHERE org_id='demo' AND status='booked' AND NOT (id = ANY($1)) ORDER BY start_at LIMIT 1", [skip])).rows[0];
  assert.ok(a, "the seed has a booked visit");
  const start = new Date(now().getTime() - daysAgo * 86400000);
  start.setUTCHours(4, 30, 0, 0);                                                   // 10:00 IST, weeks before the seed week
  const end = new Date(start.getTime() + 30 * 60000);
  await pool.query("UPDATE appointments SET customer_id=$1, start_at=$2, end_at=$3, block_end_at=$3 WHERE id=$4", [c, start, end, a.id]);
  return a.id;
}
before(async () => {
  await freshDb();
  await pool.query("UPDATE orgs SET whatsapp_phone_number_id=$1 WHERE id='demo'", [KPNID]);
  apptMe = await pastVisitFor(ME, "Jabir", 30);
  apptStranger = await pastVisitFor(STRANGER, "Not Listed", 31, [apptMe]);
  owner = (await signIn(EMAIL.O1)).agent;
});
after(async () => { await pool.end(); });

let n = 0;
function reply(text, { interactiveId } = {}) {
  const message = interactiveId
    ? { id: `wamid.FB${++n}`, type: "interactive", interactive: { type: "list_reply", list_reply: { id: interactiveId, title: "x" } } }
    : { id: `wamid.FB${++n}`, type: "text", text: { body: text } };
  const raw = JSON.stringify({ message: { ...message, kapso: { direction: "inbound" } },
    conversation: { phone_number: ME, phone_number_id: KPNID }, phone_number_id: KPNID });
  return request().post("/api/whatsapp/kapso-webhook").set("Content-Type", "application/json")
    .set("X-Webhook-Event", "whatsapp.message.received")
    .set("X-Webhook-Signature", createHmac("sha256", KSECRET).update(raw).digest("hex")).send(raw);
}
const row = async (id) => (await pool.query("SELECT status, rating, rating_comment, feedback_requested_at FROM appointments WHERE id=$1", [id])).rows[0];

test("marking a visit completed sends ONE rating list through Kapso (W-40)", async () => {
  fakeOutbox.clear();
  const res = await owner.post(`/api/appointments/${apptMe}/complete`).set("Origin", ORIGIN).send({});
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const sent = fakeOutbox.all().filter((m) => m.to === ME);
  assert.equal(sent.length, 1);
  assert.match(sent[0].body, /^Thanks for visiting .+, Jabir! How was your .+ with .+\?/);
  assert.equal(sent[0].provider, "kapso"); assert.equal(sent[0].phoneNumberId, KPNID);
  assert.equal(sent[0].interactive.type, "list");                                  // 5 options > 3 buttons
  assert.deepEqual(sent[0].interactive.action.sections[0].rows.map((r) => r.title),
    ["★★★★★ Excellent", "★★★★ Good", "★★★ OK", "★★ Poor", "★ Bad"]);
  assert.ok((await row(apptMe)).feedback_requested_at);
});

test("asked only once: a second request for the same visit sends nothing (BR-111)", async () => {
  fakeOutbox.clear();
  assert.equal(await requestFeedback("demo", apptMe), "skipped");
  assert.equal(fakeOutbox.all().length, 0);
});

test("tapping ★★★★ Good saves 4 stars, then asks for an optional comment (W-41)", async () => {
  fakeOutbox.clear();
  assert.equal((await reply("", { interactiveId: "2" })).status, 200);
  assert.equal((await row(apptMe)).rating, 4);
  const r = fakeOutbox.all().filter((m) => m.to === ME);
  assert.match(r[0].body, /Anything you'd like to add\?/);
  assert.equal(r[0].interactive.type, "button");
  assert.equal(r[0].interactive.action.buttons[0].reply.title, "No, that's all");
});

test("a comment is saved even if it contains words like 'change' or 'hi', then thank-you (W-42)", async () => {
  fakeOutbox.clear();
  await reply("Hi, loved the change of style!");
  assert.equal((await row(apptMe)).rating_comment, "Hi, loved the change of style!");
  assert.match(fakeOutbox.all().map((m) => m.body).join("\n"), /Thanks, Jabir! See you next time/);
});

test("the rating can't be changed afterwards by replying again", async () => {
  await pool.query("UPDATE whatsapp_sessions SET state='feedback', context=$1 WHERE org_id='demo' AND sender_e164=$2",
    [JSON.stringify({ appointmentId: apptMe }), ME]);
  fakeOutbox.clear();
  await reply("", { interactiveId: "5" });
  assert.equal((await row(apptMe)).rating, 4);
  assert.match(fakeOutbox.all().map((m) => m.body).join("\n"), /already has a rating/);
});

test("a customer who is not allowed to chat gets no request; completion still works", async () => {
  fakeOutbox.clear();
  const res = await owner.post(`/api/appointments/${apptStranger}/complete`).set("Origin", ORIGIN).send({});
  assert.equal(res.status, 200);
  assert.equal((await row(apptStranger)).status, "completed");
  assert.equal(fakeOutbox.all().length, 0);
  assert.equal((await row(apptStranger)).feedback_requested_at, null);
});

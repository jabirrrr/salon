// After-visit WhatsApp message (A3, developer 2026-12-04; before: D13-G, the Google link with no rating).
// Staff mark a visit completed -> ONE message: the thank-you and "How would you rate <stylist>?" (6 choices with Skip).
// The Google link comes in the closing, the same for every answer (tests/28). Through the Kapso number; no network
// (fake sender). All links here are made up.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const KPNID = "597900000000003";
const ME = "+919000000180", STRANGER = "+919000000181";
process.env.META_VERIFY_TOKEN = "v"; process.env.META_APP_SECRET = "s"; process.env.META_ACCESS_TOKEN = "t"; process.env.META_PHONE_NUMBER_ID = "1";
process.env.KAPSO_WEBHOOK_SECRET = "test-kapso-webhook-secret-FFFF6666"; process.env.KAPSO_PHONE_NUMBER_ID = KPNID;
process.env.WHATSAPP_ALLOWED_SENDERS = ME;
delete process.env.WHATSAPP_OPEN_TO_ALL; delete process.env.WHATSAPP_PROVIDER;

const { freshDb, pool, signIn, ORIGIN, EMAIL } = await import("./helpers.js");
const { fakeOutbox } = await import("../src/services/whatsapp-sender.js");
const { requestFeedback } = await import("../src/services/whatsapp-feedback.js");
const { now } = await import("../src/services/clock.js");

const LINK = "https://g.page/r/TEST-ONLY-not-a-real-salon/review";
let owner, used = [];
/** A seed 'booked' visit moved to a quiet past morning (over at the demo clock), for the given customer. */
async function pastVisitFor(phone, name, daysAgo) {
  const c = (await pool.query(
    `INSERT INTO customers (org_id, display_name, phone_e164, created_via) VALUES ('demo',$1,$2,'whatsapp')
     ON CONFLICT (org_id, phone_e164) DO UPDATE SET display_name = EXCLUDED.display_name RETURNING id`, [name, phone])).rows[0].id;
  const a = (await pool.query(
    "SELECT id, branch_id FROM appointments WHERE org_id='demo' AND status='booked' AND NOT (id = ANY($1)) ORDER BY start_at LIMIT 1", [used])).rows[0];
  assert.ok(a, "the seed has a booked visit");
  used.push(a.id);
  const start = new Date(now().getTime() - daysAgo * 86400000);
  start.setUTCHours(4, 30, 0, 0);
  const end = new Date(start.getTime() + 30 * 60000);
  await pool.query("UPDATE appointments SET customer_id=$1, start_at=$2, end_at=$3, block_end_at=$3 WHERE id=$4", [c, start, end, a.id]);
  return a;
}
const complete = (id) => owner.post(`/api/appointments/${id}/complete`).set("Origin", ORIGIN).send({});
const setLink = (agent, branch, url) => agent.put(`/api/branches/${branch}/review-link`).set("Origin", ORIGIN).send({ url });

before(async () => {
  await freshDb();
  await pool.query("UPDATE orgs SET whatsapp_phone_number_id=$1 WHERE id='demo'", [KPNID]);
  owner = (await signIn(EMAIL.O1)).agent;
});
after(async () => { await pool.end(); });

test("owner saves a branch's Google review link; non-Google or http links are refused; another branch's manager can't change it", async () => {
  assert.equal((await setLink(owner, "central", "https://evil.example/review")).status, 400);
  assert.equal((await setLink(owner, "central", "http://g.page/r/x/review")).status, 400);
  assert.equal((await setLink(owner, "central", "javascript:alert(1)")).status, 400);
  const bm = (await signIn(EMAIL.BMN)).agent;                       // BM-2: North's manager, not Central's
  assert.equal((await setLink(bm, "central", LINK)).status, 403);
  const ok = await setLink(owner, "central", LINK);
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.url, LINK);
  const boot = await owner.get("/api/bootstrap");
  assert.equal(boot.body.branches.find((b) => b.id === "central").googleReviewUrl, LINK);
  const trail = (await pool.query("SELECT field, new_value FROM admin_changes WHERE entity='branch' AND entity_id='central'")).rows;
  assert.equal(trail.at(-1).field, "google_review_url");
});

test("visit completed → one message: the thank-you and the stylist rating question (the link comes later), through Kapso", async () => {
  const a = await pastVisitFor(ME, "Jabir", 30);
  await setLink(owner, a.branch_id, LINK);                                          // the visit's own branch
  fakeOutbox.clear();
  const res = await complete(a.id);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const sent = fakeOutbox.all().filter((m) => m.to === ME);
  assert.equal(sent.length, 1);
  assert.match(sent[0].body, /^Thanks for visiting .+, Jabir! We hope you loved your .+ with (.+)\. 💇\nHow would you rate \1\?\n1 ★★★★★ Excellent\n2 ★★★★ Good\n3 ★★★ OK\n4 ★★ Poor\n5 ★ Bad\n6 Skip$/);
  assert.doesNotMatch(sent[0].body, /Google/, "the link comes in the closing, after the rating or Skip (no review gating)");
  assert.equal(sent[0].provider, "kapso"); assert.equal(sent[0].phoneNumberId, KPNID);
  assert.equal(sent[0].interactive?.type, "list", "the stars come as a tap-to-choose list");
  assert.deepEqual(sent[0].interactive.action.sections[0].rows.map((r) => [r.id, r.title]),
    [["1", "★★★★★ Excellent"], ["2", "★★★★ Good"], ["3", "★★★ OK"], ["4", "★★ Poor"], ["5", "★ Bad"], ["6", "Skip"]]);
  const s = (await pool.query("SELECT state, context FROM whatsapp_sessions WHERE sender_e164=$1", [ME])).rows[0];
  assert.equal(s.state, "feedback", "the chat waits for the stars"); assert.equal(s.context.appointmentId, a.id);
  assert.equal((await pool.query("SELECT kind FROM whatsapp_messages WHERE direction='out' ORDER BY id DESC LIMIT 1")).rows[0].kind, "feedback_request");
  fakeOutbox.clear();
  assert.equal(await requestFeedback("demo", a.id), "skipped", "sent only once");
  assert.equal(fakeOutbox.all().length, 0);
});

test("branch WITHOUT a link → the same thank-you and rating question, no Google line", async () => {
  const a = await pastVisitFor(ME, "Jabir", 32);
  await setLink(owner, a.branch_id, null);
  fakeOutbox.clear();
  assert.equal((await complete(a.id)).status, 200);
  const sent = fakeOutbox.all().filter((m) => m.to === ME);
  assert.equal(sent.length, 1);
  assert.match(sent[0].body, /^Thanks for visiting .+! We hope you loved your .+\. 💇\nHow would you rate .+\?\n1 ★★★★★ Excellent\n[^]*\n6 Skip$/);
  assert.doesNotMatch(sent[0].body, /Google/);
});

test("a customer who is not allowed to chat gets nothing; completion still works", async () => {
  const a = await pastVisitFor(STRANGER, "Not Listed", 34);
  fakeOutbox.clear();
  assert.equal((await complete(a.id)).status, 200);
  assert.equal(fakeOutbox.all().length, 0);
  assert.equal((await pool.query("SELECT status FROM appointments WHERE id=$1", [a.id])).rows[0].status, "completed");
});

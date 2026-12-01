// WhatsApp takeover (developer decision 2026-12-01, migration 015). Desk staff read chats, take over from the bot,
// reply within WhatsApp's 24-hour window and hand back; the bot answers again after 30 quiet minutes; a customer can ask
// for a person. Customer text is kept 30 days. No network: the fake sender records messages. Every number is made up.
import { createHmac } from "node:crypto";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const SECRET = "test-app-secret-TTTT2424", PNID = "109876543210024";
const ANU = "+919000000200", BALA = "+919000000201", CHITRA = "+919000000202", DEV = "+919000000203";
process.env.META_VERIFY_TOKEN = "test-verify-token-TTTT"; process.env.META_APP_SECRET = SECRET;
process.env.META_ACCESS_TOKEN = "test-access-token-TTTT"; process.env.META_PHONE_NUMBER_ID = PNID;
process.env.WHATSAPP_ALLOWED_SENDERS = [ANU, BALA, CHITRA, DEV].join(", ");
delete process.env.WHATSAPP_OPEN_TO_ALL; delete process.env.WHATSAPP_PROVIDER;

const { freshDb, pool, request, signIn, post, EMAIL } = await import("./helpers.js");
const { fakeOutbox, fakeFailNext } = await import("../src/services/whatsapp-sender.js");
const { asksForPerson, PERSON_REPLY } = await import("../src/services/whatsapp-chats.js");

before(async () => {
  await freshDb();
  await pool.query("UPDATE orgs SET whatsapp_phone_number_id=$1 WHERE id='demo'", [PNID]);
});
after(async () => { await pool.end(); });

let n = 0;
const payload = (from, msg) => ({
  object: "whatsapp_business_account",
  entry: [{ id: "1", changes: [{ field: "messages", value: {
    messaging_product: "whatsapp", metadata: { display_phone_number: "15550000000", phone_number_id: PNID },
    messages: [{ from: from.slice(1), id: `wamid.T24-${++n}`, timestamp: "1", ...msg }] } }] }],
});
/** The customer sends a message; returns what the salon sent back (bot or nothing). */
async function say(from, text, msg = { type: "text", text: { body: text } }) {
  fakeOutbox.clear();
  const raw = JSON.stringify(payload(from, msg));
  const res = await request().post("/api/whatsapp/webhook").set("Content-Type", "application/json")
    .set("X-Hub-Signature-256", "sha256=" + createHmac("sha256", SECRET).update(raw).digest("hex")).send(raw);
  assert.equal(res.status, 200);
  return fakeOutbox.all().filter((m) => m.to === from).map((m) => m.body);
}
const as = async (email) => (await signIn(email)).agent;
const chatOf = async (phone) => (await pool.query("SELECT * FROM whatsapp_chats WHERE org_id='demo' AND sender_e164=$1", [phone])).rows[0];
const ago = (col, phone, minutes) => pool.query(`UPDATE whatsapp_chats SET ${col} = now() - make_interval(mins => $2) WHERE sender_e164=$1`, [phone, minutes]);

test("asking for a person: clear requests only", () => {
  for (const t of ["talk to a person", "Can I speak with someone?", "human", "Staff please", "I want to chat with a real person!"]) assert.ok(asksForPerson(t), t);
  for (const t of ["hi", "1", "Haircut", "my staff id", "person"]) assert.equal(asksForPerson(t), t === "person", t);
});

test("every message is kept in its chat: the customer's text (or the tapped button's title), the bot's replies", async () => {
  const replies = await say(ANU, "Hi");
  assert.equal(replies.length, 1);                                           // the bot answered (asks for the name)
  await say(ANU, null, { type: "interactive", interactive: { type: "button_reply", button_reply: { id: "1", title: "Book" } } });
  const chat = await chatOf(ANU);
  assert.ok(chat && chat.last_in_at && !chat.handled_by);
  const rows = (await pool.query("SELECT direction, body FROM whatsapp_messages WHERE chat_id=$1 ORDER BY id", [chat.id])).rows;
  assert.deepEqual(rows.filter((r) => r.direction === "in").map((r) => r.body), ["Hi", "Book"]);
  assert.ok(rows.filter((r) => r.direction === "out").length >= 2);
});

test("staff list and open chats; a stylist is refused; the phone number never goes in a URL", async () => {
  const owner = await as(EMAIL.O1);
  const list = (await owner.get("/api/chats")).body;
  const c = list.chats.find((x) => x.phone === ANU);
  assert.ok(c, "Anu's chat is listed"); assert.equal(c.status, "bot"); assert.equal(c.canReply, true);
  assert.match(c.id, /^\d+$/);
  const open = (await owner.get(`/api/chats/${c.id}`)).body;
  assert.deepEqual(open.messages.filter((m) => m.from === "customer").map((m) => m.text), ["Hi", "Book"]);
  assert.ok(open.messages.some((m) => m.from === "bot"));
  assert.equal((await (await as(EMAIL.ST1)).get("/api/chats")).status, 403);
  assert.equal((await owner.get("/api/chats/999999")).status, 404);
  assert.equal((await owner.get("/api/chats/abc")).status, 404);
});

test("take over: the bot goes quiet, staff reply goes out with their name; hand back: the bot answers again from the menu", async () => {
  const rc = await as(EMAIL.RC);
  const id = String((await chatOf(ANU)).id);
  const taken = await post(rc, `/api/chats/${id}/take`);
  assert.equal(taken.status, 200, JSON.stringify(taken.body));
  assert.equal(taken.body.chat.status, "person"); assert.equal(taken.body.chat.handledByMe, true);
  assert.deepEqual(await say(ANU, "Anu R"), [], "the bot is quiet while staff have the chat");
  fakeOutbox.clear();
  const r = await post(rc, `/api/chats/${id}/reply`, { text: "Hello Anu, this is the front desk. How can we help?" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(fakeOutbox.all().map((m) => [m.to, m.body]), [[ANU, "Hello Anu, this is the front desk. How can we help?"]]);
  const staffMsg = r.body.messages.at(-1);
  assert.deepEqual([staffMsg.from, staffMsg.by, staffMsg.text], ["staff", "R-Chrompet", "Hello Anu, this is the front desk. How can we help?"]);
  assert.equal(r.body.messages.filter((m) => m.from === "customer").at(-1).text, "Anu R");
  assert.equal((await post(rc, `/api/chats/${id}/reply`, { text: "  " })).status, 400);
  const back = await post(rc, `/api/chats/${id}/release`);
  assert.equal(back.status, 200); assert.equal(back.body.chat.status, "bot");
  const again = await say(ANU, "hi");
  assert.equal(again.length, 1, "the bot answers again");
});

test("30 quiet minutes after a takeover: the bot answers again by itself", async () => {
  const owner = await as(EMAIL.O1);
  await say(BALA, "Hi");
  const id = String((await chatOf(BALA)).id);
  await post(owner, `/api/chats/${id}/take`);
  assert.deepEqual(await say(BALA, "hello?"), []);
  await ago("handled_at", BALA, 31); await ago("last_staff_at", BALA, 31);
  assert.equal((await owner.get(`/api/chats/${id}`)).body.chat.status, "bot", "shown as the bot's again");
  assert.equal((await say(BALA, "hello?")).length, 1, "the bot answers");
  assert.equal((await chatOf(BALA)).handled_by, null);
});

test("customer asks for a person: told someone will reply, flagged 'waiting', bot quiet for 30 minutes, then answers again", async () => {
  await say(CHITRA, "Hi");
  assert.deepEqual(await say(CHITRA, "Can I talk to a person?"), [PERSON_REPLY]);
  const owner = await as(EMAIL.O1);
  const list = (await owner.get("/api/chats")).body;
  assert.equal(list.chats.find((c) => c.phone === CHITRA).status, "waiting");
  assert.ok(list.waiting >= 1);
  assert.deepEqual(await say(CHITRA, "still there?"), [], "quiet while waiting for staff");
  await ago("needs_person_at", CHITRA, 31);
  assert.equal((await say(CHITRA, "hello")).length, 1, "nobody came in 30 minutes: the bot answers");
  assert.equal(list.chats.find((c) => c.phone === CHITRA).handledBy, null);
  const id = String((await chatOf(CHITRA)).id);
  const taken = (await post(owner, `/api/chats/${id}/take`)).body;
  assert.equal(taken.chat.status, "person"); assert.equal((await chatOf(CHITRA)).needs_person_at, null, "taking over clears the flag");
});

test("24-hour window: no typed reply when the customer's last message is older; a failed send says so", async () => {
  const owner = await as(EMAIL.O1);
  await say(DEV, "Hi");
  const id = String((await chatOf(DEV)).id);
  fakeFailNext();
  const failed = await post(owner, `/api/chats/${id}/reply`, { text: "Hi!" });
  assert.equal(failed.status, 502); assert.equal(failed.body.error, "CHAT_SEND_FAILED");
  assert.equal((await pool.query("SELECT count(*)::int n FROM whatsapp_messages WHERE chat_id=$1 AND kind='staff'", [id])).rows[0].n, 0, "nothing logged as sent");
  await ago("last_in_at", DEV, 24 * 60 + 1);
  fakeOutbox.clear();
  const late = await post(owner, `/api/chats/${id}/reply`, { text: "Hi again" });
  assert.equal(late.status, 422); assert.equal(late.body.error, "CHAT_WINDOW_CLOSED");
  assert.equal(fakeOutbox.all().length, 0);
  assert.equal((await owner.get(`/api/chats/${id}`)).body.chat.canReply, false);
});

test("branches: a receptionist sees their branch's chats and chats with no branch yet; another branch's is 403 (logged)", async () => {
  const id = String((await chatOf(ANU)).id);
  await pool.query("UPDATE whatsapp_chats SET branch_id='south' WHERE id=$1", [id]);              // Anu chose Tambaram
  const rc = await as(EMAIL.RC);                                                                    // Chrompet's desk
  assert.ok(!(await rc.get("/api/chats")).body.chats.some((c) => c.id === id));
  const denied = (await pool.query("SELECT count(*)::int n FROM access_denied_log")).rows[0].n;
  assert.equal((await rc.get(`/api/chats/${id}`)).status, 403);
  assert.equal((await post(rc, `/api/chats/${id}/reply`, { text: "hi" })).status, 403);
  assert.equal((await post(rc, `/api/chats/${id}/take`)).status, 403);
  assert.equal((await pool.query("SELECT count(*)::int n FROM access_denied_log")).rows[0].n, denied + 3);
  assert.ok((await rc.get("/api/chats")).body.chats.some((c) => c.phone === BALA), "no branch yet: every desk sees it");
  const owner = await as(EMAIL.O1);
  assert.equal((await owner.get(`/api/chats/${id}`)).status, 200);
});

test("other salon: never sees or opens our chats (404)", async () => {
  const x = await as(EMAIL.XO);
  assert.equal((await x.get("/api/chats")).body.chats.length, 0);
  const id = String((await chatOf(ANU)).id);
  assert.equal((await x.get(`/api/chats/${id}`)).status, 404);
  assert.equal((await post(x, `/api/chats/${id}/take`)).status, 404);
});

test("30 days: a customer's message text is erased (the row stays); the salon's replies are kept", async () => {
  const chat = await chatOf(ANU);
  await pool.query("UPDATE whatsapp_messages SET created_at = now() - interval '31 days' WHERE chat_id=$1", [chat.id]);
  const owner = await as(EMAIL.O1);
  const open = (await owner.get(`/api/chats/${chat.id}`)).body;
  const old = open.messages.filter((m) => m.from === "customer");
  assert.ok(old.length >= 2 && old.every((m) => m.text === null), "customer text erased");
  assert.ok(open.messages.filter((m) => m.from !== "customer").every((m) => m.text), "replies kept");
});

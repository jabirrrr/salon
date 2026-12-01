// WhatsApp chats access per person (developer decision 2026-12-01, migration 017). The owner switches it for each
// branch manager and receptionist; the owner always has it, stylists never. People who had the role keep it; new
// people start off. Switching someone off sends the chats they were handling back to the bot at once.
import { createHmac } from "node:crypto";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const SECRET = "test-app-secret-AAAA2626", PNID = "109876543210026", ISHA = "+919000000220";
process.env.META_VERIFY_TOKEN = "test-verify-token-AAAA"; process.env.META_APP_SECRET = SECRET;
process.env.META_ACCESS_TOKEN = "test-access-token-AAAA"; process.env.META_PHONE_NUMBER_ID = PNID;
process.env.WHATSAPP_ALLOWED_SENDERS = ISHA;
delete process.env.WHATSAPP_OPEN_TO_ALL; delete process.env.WHATSAPP_PROVIDER;

const { freshDb, pool, request, signIn, post, put, EMAIL } = await import("./helpers.js");
const { fakeOutbox } = await import("../src/services/whatsapp-sender.js");

before(async () => {
  await freshDb();
  await pool.query("UPDATE orgs SET whatsapp_phone_number_id=$1 WHERE id='demo'", [PNID]);
});
after(async () => { await pool.end(); });

let n = 0;
async function say(from, text) {
  fakeOutbox.clear();
  const raw = JSON.stringify({ object: "whatsapp_business_account", entry: [{ id: "1", changes: [{ field: "messages", value: {
    messaging_product: "whatsapp", metadata: { display_phone_number: "15550000000", phone_number_id: PNID },
    messages: [{ from: from.slice(1), id: `wamid.A26-${++n}`, timestamp: "1", type: "text", text: { body: text } }] } }] }] });
  const res = await request().post("/api/whatsapp/webhook").set("Content-Type", "application/json")
    .set("X-Hub-Signature-256", "sha256=" + createHmac("sha256", SECRET).update(raw).digest("hex")).send(raw);
  assert.equal(res.status, 200);
  return fakeOutbox.all().filter((m) => m.to === from).map((m) => m.body);
}
const as = async (email) => (await signIn(email)).agent;
const boot = async (agent) => (await agent.get("/api/bootstrap")).body;
const RC = "m-R-Central";   // R-Chrompet's membership id (seed)

test("starting values: managers and receptionists who exist keep access; the owner always; stylists never", async () => {
  const people = (await boot(await as(EMAIL.O1))).users;
  const by = (id) => people.find((u) => u.id === id);
  assert.equal(by("O1").chatAccess, true);
  assert.equal(by("R-Chrompet").chatAccess, true); assert.equal(by("BM-Chrompet").chatAccess, true);
  assert.equal(by("ST1").chatAccess, false);
  assert.equal((await (await as(EMAIL.RC)).get("/api/chats")).status, 200);
});

test("owner switches a receptionist off: refused everywhere (logged), their chats go back to the bot; on again: allowed", async () => {
  const owner = await as(EMAIL.O1), rc = await as(EMAIL.RC);
  await say(ISHA, "Hi");
  const id = String((await pool.query("SELECT id FROM whatsapp_chats WHERE sender_e164=$1", [ISHA])).rows[0].id);
  assert.equal((await post(rc, `/api/chats/${id}/take`)).status, 200);
  assert.deepEqual(await say(ISHA, "Isha N"), [], "R-Chrompet has the chat: the bot is quiet");

  const off = await put(owner, `/api/staff/${RC}/chat-access`, { on: false });
  assert.equal(off.status, 200, JSON.stringify(off.body));
  assert.equal(off.body.chats_handed_back, 1);
  assert.equal((await pool.query("SELECT handled_by FROM whatsapp_chats WHERE id=$1", [id])).rows[0].handled_by, null);
  assert.equal((await say(ISHA, "hello")).length, 1, "the bot answers again");
  const denied = (await pool.query("SELECT count(*)::int n FROM access_denied_log")).rows[0].n;
  assert.equal((await rc.get("/api/chats")).status, 403);
  assert.equal((await rc.get(`/api/chats/${id}`)).status, 403);
  assert.equal((await post(rc, `/api/chats/${id}/take`)).status, 403);
  assert.equal((await post(rc, `/api/chats/${id}/reply`, { text: "hi" })).status, 403);
  assert.equal((await pool.query("SELECT count(*)::int n FROM access_denied_log")).rows[0].n, denied + 4);
  assert.equal((await boot(rc)).users.find((u) => u.id === "R-Chrompet").chatAccess, false, "the menu item hides");
  const trail = (await pool.query("SELECT old_value, new_value FROM admin_changes WHERE field='chat_access'")).rows;
  assert.equal(trail.length, 1);

  assert.equal((await put(owner, `/api/staff/${RC}/chat-access`, { on: true })).status, 200);
  assert.equal((await rc.get("/api/chats")).status, 200);
});

test("only the owner switches it; only for managers and receptionists; bad body 400; another salon 404", async () => {
  const bm = await as(EMAIL.BMC), owner = await as(EMAIL.O1);
  assert.equal((await put(bm, `/api/staff/${RC}/chat-access`, { on: false })).status, 403);
  assert.equal((await put(await as(EMAIL.RC), `/api/staff/${RC}/chat-access`, { on: false })).status, 403);
  assert.equal((await put(owner, "/api/staff/ST1/chat-access", { on: true })).status, 400);
  assert.equal((await put(owner, `/api/staff/${RC}/chat-access`, { on: "yes" })).status, 400);
  assert.equal((await put(owner, `/api/staff/${RC}/chat-access`, {})).status, 400);
  assert.equal((await put(await as(EMAIL.XO), `/api/staff/${RC}/chat-access`, { on: false })).status, 404);
  assert.equal((await pool.query("SELECT chat_access FROM memberships WHERE id=$1", [RC])).rows[0].chat_access, true, "unchanged");
});

test("new people start off; the owner may turn it on when adding; a manager may not", async () => {
  const owner = await as(EMAIL.O1), bm = await as(EMAIL.BMC);
  const plain = await post(owner, "/api/staff", { name: "R-New", role: "receptionist", email: "r.new@demo-salon.example", branch_ids: ["central"] });
  assert.equal(plain.status, 201, JSON.stringify(plain.body));
  const withChat = await post(owner, "/api/staff", { name: "R-Chat", role: "receptionist", email: "r.chat@demo-salon.example", branch_ids: ["central"], chat_access: true });
  assert.equal(withChat.status, 201);
  const people = (await boot(owner)).users;
  assert.equal(people.find((u) => u.id === "R-New").chatAccess, false);
  assert.equal(people.find((u) => u.id === "R-Chat").chatAccess, true);
  assert.equal((await post(bm, "/api/staff", { name: "R-Bm", role: "receptionist", email: "r.bm@demo-salon.example", branch_ids: ["central"], chat_access: true })).status, 403);
  assert.equal((await post(owner, "/api/staff", { name: "ST-Chat", role: "stylist", email: "st.chat@demo-salon.example", branch_ids: ["central"], chat_access: true })).status, 403);
});

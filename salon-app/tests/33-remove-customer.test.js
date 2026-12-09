// Remove a customer's personal details on request (021, developer 2026-12-09; the privacy notice promises it).
// The owner or a manager of the customer's branches removes them with a reason: name, phone, notes, photos, the
// WhatsApp chat and their rating comment are erased; past visits and payments stay, without anything that identifies
// them. Not while a booking is still open. Demo clock: Sunday 29 Nov 2026, 18:00 IST. Everyone here is made up.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const { freshDb, pool, signIn, post, EMAIL } = await import("./helpers.js");
const { requestFeedback } = await import("../src/services/whatsapp-feedback.js");

const PHONE = "+919000000331";
const FILE_KEY = "3f0b8f0e-1c2d-4e5f-8a9b-0c1d2e3f4a5b";
before(async () => {
  await freshDb();
  const customer = (id, name, phone, branch) => pool.query(
    `INSERT INTO customers (id, org_id, display_name, phone_e164, created_via, created_branch_id, gender, style_note, style_note_by,
                            photo_consent, photo_consent_at, photo_consent_by, photo_consent_via)
     VALUES ($1,'demo',$2,$3,'Front desk (Chrompet)',$4,'women','Long layers, no fringe','ST1',true,now(),'m-ST1','in_person')`,
    [id, name, phone, branch]);
  const booking = (id, customerId, day, time, status, extra = "") => pool.query(
    `INSERT INTO appointments (id, org_id, branch_id, staff_id, customer_id, service_id, start_at, end_at, block_end_at, status, source, created_by, price_at_booking${extra ? ", rating, rating_comment" : ""})
     VALUES ($1,'demo','central','ST1',$2,'haircut',$3::timestamptz,$3::timestamptz + interval '45 minutes',$3::timestamptz + interval '45 minutes',$4,'front_desk','m-R-Central',400${extra ? ", 4, 'Loved it, ask for Priya next time'" : ""})`,
    [id, customerId, `${day}T${time}:00+05:30`, status]);
  // C-RM1: a past visit with a rating comment, a payment, a style photo and a WhatsApp chat
  await customer("C-RM1", "Rema Test", PHONE, "central");
  await booking("RM1", "C-RM1", "2026-11-29", "06:00", "completed", "rated");
  await pool.query("INSERT INTO payments (org_id, appointment_id, branch_id, amount, method, status, created_by, created_at, paid_at) VALUES ('demo','RM1','central',400,'cash','paid','m-R-Central',now(),now())");
  await pool.query(`INSERT INTO style_photo_files (org_id, file_key, data) VALUES ('demo',$1,'\\x89504e47'::bytea)`, [FILE_KEY]);
  await pool.query(`INSERT INTO style_photos (org_id, branch_id, appointment_id, customer_id, staff_id, file_key, mime, bytes, created_by)
                    VALUES ('demo','central','RM1','C-RM1','ST1',$1,'image/png',4,'m-ST1')`, [FILE_KEY]);
  const chat = (await pool.query("INSERT INTO whatsapp_chats (org_id, sender_e164, customer_id, last_in_at) VALUES ('demo',$1,'C-RM1',now()) RETURNING id", [PHONE])).rows[0].id;
  await pool.query("INSERT INTO whatsapp_messages (org_id, direction, wamid, kind, customer_id, body, chat_id) VALUES ('demo','in','wamid.rm1','text','C-RM1','hi, this is Rema',$1)", [chat]);
  await pool.query("INSERT INTO whatsapp_messages (org_id, direction, kind, customer_id, body, chat_id) VALUES ('demo','out','greeting','C-RM1','Hi Rema Test!',$1)", [chat]);
  await pool.query("INSERT INTO whatsapp_sessions (org_id, sender_e164, state) VALUES ('demo',$1,'menu')", [PHONE]);
  // C-RM2: still has an upcoming booking. C-RM3: a past visit only (for the access checks and the after-visit message).
  await customer("C-RM2", "Open Booking Test", "+919000000332", "central");
  await booking("RM2", "C-RM2", "2026-12-02", "06:00", "booked");
  await customer("C-RM3", "Access Test", "+919000000333", "central");
  await booking("RM3", "C-RM3", "2026-11-28", "06:00", "completed");
});
after(async () => { await pool.end(); });

const as = async (who) => (await signIn(EMAIL[who])).agent;
const remove = (agent, id, body = { reason: "Customer asked at the desk" }) => post(agent, `/api/customers/${id}/remove`, body);
const one = async (sql, args) => (await pool.query(sql, args)).rows[0];

test("a manager removes a customer: name, phone, notes, photos, WhatsApp chat and comment erased; visits and payment kept; recorded", async () => {
  const bm = await as("BMC");
  const r = await remove(bm, "C-RM1");
  assert.equal(r.status, 200, JSON.stringify(r.body));

  const c = await one("SELECT display_name, phone_e164, gender, style_note, style_note_by, photo_consent, photo_consent_at, removed_at, removed_by FROM customers WHERE id='C-RM1'");
  assert.equal(c.display_name, "Removed customer");
  assert.deepEqual([c.phone_e164, c.gender, c.style_note, c.style_note_by, c.photo_consent, c.photo_consent_at], [null, null, null, null, false, null]);
  assert.ok(c.removed_at);
  assert.equal(c.removed_by, "m-BM-Central");

  const visit = await one("SELECT status, rating, rating_comment, price_at_booking::float AS price FROM appointments WHERE id='RM1'");
  assert.deepEqual([visit.status, visit.rating, visit.rating_comment, visit.price], ["completed", 4, null, 400], "the visit counts, the star stays, the words go");
  assert.equal((await one("SELECT count(*)::int AS n FROM payments WHERE appointment_id='RM1' AND status='paid'")).n, 1, "money collected stays right");

  assert.equal((await one("SELECT count(*)::int AS n FROM whatsapp_chats WHERE sender_e164=$1 OR customer_id='C-RM1'", [PHONE])).n, 0);
  assert.equal((await one("SELECT count(*)::int AS n FROM whatsapp_messages WHERE customer_id='C-RM1' OR body LIKE '%Rema%'")).n, 0);
  assert.equal((await one("SELECT count(*)::int AS n FROM whatsapp_sessions WHERE sender_e164=$1", [PHONE])).n, 0);
  assert.equal((await one("SELECT count(*)::int AS n FROM style_photos WHERE customer_id='C-RM1'")).n, 0);
  assert.equal((await one("SELECT count(*)::int AS n FROM style_photo_files WHERE file_key=$1", [FILE_KEY])).n, 0);

  const rec = await one("SELECT actor_membership_id, field, new_value FROM admin_changes WHERE entity='customer' AND entity_id='C-RM1'");
  assert.deepEqual([rec.actor_membership_id, rec.field, rec.new_value], ["m-BM-Central", "removed", { reason: "Customer asked at the desk" }]);

  // the screens: still there for the old visit, but with nothing that identifies the person
  const boot = (await bm.get("/api/bootstrap")).body;
  const shown = boot.customers.find((x) => x.id === "C-RM1");
  assert.deepEqual([shown.name, shown.phone, shown.removed, shown.note, shown.gender], ["Removed customer", null, true, null, null]);
  assert.doesNotMatch(JSON.stringify(boot), /Rema|Loved it/, "her name and her own words appear nowhere (the other test customers share the style note)");

  assert.deepEqual([(await remove(bm, "C-RM1")).status, (await remove(bm, "C-RM1")).body.error], [409, "CUSTOMER_ALREADY_REMOVED"]);
});

test("the same number can be added again later, as a new customer", async () => {
  const rc = await as("RC");
  const r = await post(rc, "/api/customers", { display_name: "Rema Again", phone: PHONE.slice(3), branch_id: "central", gender: "women" });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.notEqual(r.body.id, "C-RM1");
});

test("not while a booking is open: 409 and nothing is erased", async () => {
  const r = await remove(await as("O1"), "C-RM2");
  assert.deepEqual([r.status, r.body.error, r.body.details?.open_bookings], [409, "CUSTOMER_HAS_OPEN_BOOKINGS", 1]);
  const c = await one("SELECT display_name, phone_e164, removed_at FROM customers WHERE id='C-RM2'");
  assert.deepEqual([c.display_name, c.phone_e164, c.removed_at], ["Open Booking Test", "+919000000332", null]);
});

test("who: receptionist and stylist 403, a manager of other branches 403, another salon 404, a reason is needed", async () => {
  assert.equal((await remove(await as("RC"), "C-RM3")).status, 403);
  assert.equal((await remove(await as("ST1"), "C-RM3")).status, 403);
  assert.equal((await remove(await as("BMN"), "C-RM3")).status, 403, "North's manager: not a customer of North");
  assert.equal((await remove(await as("XO"), "C-RM3")).status, 404);
  const owner = await as("O1");
  assert.equal((await remove(owner, "C-RM3", {})).status, 400);
  assert.equal((await remove(owner, "C-RM3", { reason: "x" })).status, 400);
  assert.equal((await one("SELECT removed_at FROM customers WHERE id='C-RM3'")).removed_at, null, "nothing happened yet");
});

test("a removed customer gets no WhatsApp message after a visit", async () => {
  const r = await remove(await as("O1"), "C-RM3");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await requestFeedback("demo", "RM3"), "skipped");
  assert.equal((await one("SELECT feedback_requested_at FROM appointments WHERE id='RM3'")).feedback_requested_at, null);
});

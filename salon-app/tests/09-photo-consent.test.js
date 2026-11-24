// PHO-1 change "in-person consent" (coordinator task 2026-11-24; Razeen to confirm in writing). SAMPLE IMAGES ONLY:
// a tiny synthetic JPEG built in code. Demo clock: Sunday 29 Nov 2026, 18:00 IST.
// Seed facts used: C2 (Ravi) has NO photo consent; C3 has consent from the seed. A16 = ST2 + C2, booked, started
// 17:00 (Central). A02 = ST1 + C2, completed (Central). B02 = ST1 + C2, 1 Dec (future). A10 = ST2 + C3, completed.
// ST5 works at West only. X01 = other salon's booking.
import { freshDb, pool, signIn, ORIGIN, EMAIL } from "./helpers.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { PHOTO_ROOT } from "../src/services/photo-storage.js";

before(async () => { rmSync(PHOTO_ROOT, { recursive: true, force: true }); await freshDb(); });
after(() => pool.end());

const ST5 = "st5@demo-salon.example";
const jpeg = () => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]);
const upload = (agent, apptId, query = "", bytes = jpeg()) =>
  agent.post(`/api/appointments/${apptId}/photos${query}`).set("Origin", ORIGIN).set("Content-Type", "image/jpeg").send(bytes);
const IN_PERSON = "?consent=in_person";
const consentOf = async (id) => (await pool.query(
  "SELECT photo_consent, photo_consent_at, photo_consent_by, photo_consent_via FROM customers WHERE id=$1", [id])).rows[0];
const photoCount = async () => (await pool.query("SELECT count(*)::int n FROM style_photos")).rows[0].n;
const consentEvents = async () => (await pool.query(
  "SELECT * FROM appointment_events WHERE note LIKE 'photo consent%' ORDER BY id")).rows;
const assertC2NotConsented = async () => {
  assert.deepEqual(await consentOf("C2"), { photo_consent: false, photo_consent_at: null, photo_consent_by: null, photo_consent_via: null });
  assert.equal((await consentEvents()).length, 0);
};

test("CONSENT: a bad marker is 400 and records nothing", async () => {
  const st2 = (await signIn(EMAIL.ST2)).agent;
  for (const q of ["?consent=yes", "?consent=IN_PERSON", "?consent=", "?consent=in_person&consent=in_person", "?consent[x]=in_person"]) {
    const r = await upload(st2, "A16", q);
    assert.equal(r.status, 400, q); assert.equal(r.body.error, "VALIDATION_FAILED", q);
    assert.deepEqual(r.body.details.fields, ["consent"], q);
  }
  assert.equal(await photoCount(), 0);
  await assertC2NotConsented();
});

test("CONSENT: without the marker PHOTO_CONSENT_REQUIRED stays exactly as before", async () => {
  const st2 = (await signIn(EMAIL.ST2)).agent;
  const r = await upload(st2, "A16");
  assert.equal(r.status, 403); assert.equal(r.body.error, "PHOTO_CONSENT_REQUIRED");
  assert.equal(await photoCount(), 0);
  await assertC2NotConsented();
});

test("CONSENT: with the marker every other rule still refuses (other stylist, other branch, other salon, desk, timing, size, type)", async () => {
  const st1 = (await signIn(EMAIL.ST1)).agent, st2 = (await signIn(EMAIL.ST2)).agent, st5 = (await signIn(ST5)).agent;
  assert.equal((await upload(st1, "A16", IN_PERSON)).status, 403);                     // ST2's booking
  assert.equal((await upload(st5, "A16", IN_PERSON)).status, 403);                     // other branch (West stylist)
  assert.equal((await upload(st2, "X01", IN_PERSON)).status, 404);                     // other salon's booking
  for (const email of [EMAIL.XO, EMAIL.O1, EMAIL.BMC, EMAIL.RC])
    assert.equal((await upload((await signIn(email)).agent, "A16", IN_PERSON)).status, 403, email);
  const early = await upload(st1, "B02", IN_PERSON);                                   // starts 1 Dec
  assert.equal(early.status, 422); assert.equal(early.body.error, "TOO_EARLY_FOR_PHOTO");
  assert.equal((await upload(st2, "A16", IN_PERSON, Buffer.alloc(2 * 1024 * 1024 + 1, 0xff))).status, 413);
  assert.equal((await upload(st2, "A16", IN_PERSON, Buffer.from("not an image"))).status, 400);
  assert.equal(await photoCount(), 0);
  await assertC2NotConsented();                                                        // nothing recorded by a refused upload
});

test("CONSENT: with the marker the upload is accepted and the consent is recorded with who and when (+ history)", async () => {
  const st2 = (await signIn(EMAIL.ST2)).agent;
  const r = await upload(st2, "A16", IN_PERSON);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const c = await consentOf("C2");
  assert.equal(c.photo_consent, true);
  assert.equal(c.photo_consent_by, "m-ST2");
  assert.equal(c.photo_consent_via, "in_person");
  assert.equal(c.photo_consent_at.toISOString(), "2026-11-29T12:30:00.000Z");          // the demo clock, 18:00 IST
  const ev = await consentEvents();
  assert.equal(ev.length, 1);
  assert.deepEqual([ev[0].appointment_id, ev[0].from_status, ev[0].to_status, ev[0].actor_membership_id],
    ["A16", "booked", "booked", "m-ST2"]);
  const hist = await (await signIn(EMAIL.O1)).agent.get("/api/appointments/A16/history");
  assert.equal(hist.status, 200);
  assert.ok(hist.body.some((e) => e.note === "photo consent granted in person, recorded by ST2"), JSON.stringify(hist.body));
  const boot = await (await signIn(EMAIL.O1)).agent.get("/api/bootstrap");
  const c2 = boot.body.customers.find((x) => x.id === "C2"), c3 = boot.body.customers.find((x) => x.id === "C3");
  assert.equal(c2.photoConsent, true);
  assert.deepEqual(c2.photoConsentGranted, { date: "2026-11-29", by: "ST2", via: "in_person" });
  assert.equal(c3.photoConsent, true); assert.equal(c3.photoConsentGranted, null);    // seed consent keeps working
  const own = (await st2.get("/api/bootstrap")).body.customers.find((x) => x.id === "C2");
  assert.deepEqual(own.photoConsentGranted, { date: "2026-11-29", by: "ST2", via: "in_person" });
});

test("CONSENT: a second upload needs no marker; a marker on a consented customer changes nothing", async () => {
  const st1 = (await signIn(EMAIL.ST1)).agent, st2 = (await signIn(EMAIL.ST2)).agent;
  assert.equal((await upload(st2, "A16")).status, 201);                                // same booking, no marker
  assert.equal((await upload(st1, "A02")).status, 201);                                // another stylist's own booking, no marker
  const before = await consentOf("C2");
  assert.equal((await upload(st1, "A02", IN_PERSON)).status, 201);
  assert.deepEqual(await consentOf("C2"), before);                                     // still "recorded by ST2"
  assert.equal((await consentEvents()).length, 1);
  assert.equal((await upload(st2, "A10", IN_PERSON)).status, 201);                     // C3: seed consent, untouched
  assert.equal((await consentOf("C3")).photo_consent_at, null);
  assert.equal((await consentEvents()).length, 1);
});

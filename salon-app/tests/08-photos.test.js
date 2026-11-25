// Style photos (decision PHO-1: demo version, SAMPLE IMAGES ONLY). All images here are tiny synthetic files built
// in code — no real photos. Demo clock: Sunday 29 Nov 2026, 18:00 IST.
// Seed facts used: C3 (Karthik) has photo consent; C2 has not. A15 = ST1 + C3, completed (Central). A03 = ST1 + C3,
// completed. A10 = ST2 + C3, completed (Central). A16 = ST2 + C2, booked, started 17:00. B01 = ST1 + C3, 1 Dec (future).
// A04 = ST1, cancelled. W01 = ST5 + C3, completed (West).
import { freshDb, pool, signIn, post, request, EMAIL, ORIGIN } from "./helpers.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { PHOTO_ROOT } from "../src/services/photo-storage.js";

before(async () => { rmSync(PHOTO_ROOT, { recursive: true, force: true }); await freshDb(); });
after(() => pool.end());

const ST5 = "st5@demo-salon.example";
const seg = (marker, data) => { const d = Buffer.from(data); const h = Buffer.from([0xff, marker, 0, 0]); h.writeUInt16BE(d.length + 2, 2); return Buffer.concat([h, d]); };
/** A structurally valid JPEG carrying an EXIF/GPS APP1, an XMP APP1 and a comment. */
const jpegWithMetadata = () => Buffer.concat([
  Buffer.from([0xff, 0xd8]),
  seg(0xe0, Buffer.concat([Buffer.from("JFIF\0", "latin1"), Buffer.from([1, 1, 0, 0, 1, 0, 1, 0, 0])])),
  seg(0xe1, Buffer.from("Exif\0\0MM GPSLatitude 12.97 GPSLongitude 77.59 camera-serial-XYZ", "latin1")),
  seg(0xe1, Buffer.from("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>xmp-secret-location</x:xmpmeta>", "latin1")),
  seg(0xfe, Buffer.from("comment-from-camera", "latin1")),
  seg(0xdb, Buffer.alloc(65, 1)),
  seg(0xc0, Buffer.from([8, 0, 1, 0, 1, 1, 1, 0x11, 0])),
  seg(0xda, Buffer.from([1, 1, 0, 0, 0x3f, 0])),
  Buffer.from([0x12, 0x34, 0xff, 0x00, 0x56, 0xff, 0xd0, 0x78]),
  Buffer.from([0xff, 0xd9]),
]);
const pngChunk = (type, data) => {
  const d = Buffer.from(data); const len = Buffer.alloc(4); len.writeUInt32BE(d.length);
  return Buffer.concat([len, Buffer.from(type, "latin1"), d, Buffer.alloc(4)]);
};
const pngWithText = () => Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  pngChunk("IHDR", Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0])),
  pngChunk("tEXt", Buffer.from("Author\0png-author-name", "latin1")),
  pngChunk("eXIf", Buffer.from("MM GPS png-gps", "latin1")),
  pngChunk("IDAT", Buffer.from([1, 2, 3, 4])),
  pngChunk("IEND", Buffer.alloc(0)),
]);
const riffChunk = (fourcc, data) => {
  const d = Buffer.from(data); const h = Buffer.alloc(8); h.write(fourcc, 0, "latin1"); h.writeUInt32LE(d.length, 4);
  return Buffer.concat([h, d, d.length & 1 ? Buffer.alloc(1) : Buffer.alloc(0)]);
};
const webpWithExif = () => {
  const vp8x = Buffer.alloc(10); vp8x[0] = 0x0c;                    // EXIF + XMP flags set
  const body = Buffer.concat([riffChunk("VP8X", vp8x), riffChunk("VP8 ", Buffer.from([9, 8, 7, 6, 5])),
    riffChunk("EXIF", Buffer.from("MM webp-GPS", "latin1")), riffChunk("XMP ", Buffer.from("<x>webp-xmp</x>", "latin1"))]);
  const head = Buffer.alloc(12); head.write("RIFF", 0, "latin1"); head.writeUInt32LE(4 + body.length, 4); head.write("WEBP", 8, "latin1");
  return Buffer.concat([head, body]);
};
const upload = (agent, apptId, bytes, type = "image/jpeg") =>
  agent.post(`/api/appointments/${apptId}/photos`).set("Origin", ORIGIN).set("Content-Type", type).send(bytes);
const getBytes = (agent, id) => agent.get(`/api/photos/${id}`).buffer(true).parse((res, cb) => {
  const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => cb(null, Buffer.concat(parts)));
});
const row = async (id) => (await pool.query("SELECT * FROM style_photos WHERE id=$1", [id])).rows[0];
const has = (buf, text) => buf.includes(Buffer.from(text, "latin1"));

let ST1_PHOTO;   // a Central photo taken by ST1, used by the matrix tests below

test("PHO: a stylist adds a photo to their own completed booking; GET returns the cleaned bytes with safe headers", async () => {
  const { agent } = await signIn(EMAIL.ST1);
  const r = await upload(agent, "A15", jpegWithMetadata());
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.deepEqual(Object.keys(r.body), ["id"]);
  ST1_PHOTO = r.body.id;
  const g = await getBytes(agent, ST1_PHOTO);
  assert.equal(g.status, 200);
  assert.equal(g.headers["content-type"], "image/jpeg");
  assert.equal(g.headers["cache-control"], "private, no-store");
  assert.equal(g.headers["x-content-type-options"], "nosniff");
  assert.match(g.headers["content-disposition"], /^inline; filename="style-photo\.jpg"$/);
  const bytes = g.body;
  assert.deepEqual([...bytes.subarray(0, 3)], [0xff, 0xd8, 0xff]);
  assert.deepEqual([...bytes.subarray(-2)], [0xff, 0xd9]);
  assert.ok(has(bytes, "JFIF"));
  for (const gone of ["Exif", "GPS", "camera-serial", "ns.adobe.com", "xmp-secret", "comment-from-camera"]) assert.ok(!has(bytes, gone), gone);
  const p = await row(ST1_PHOTO);
  assert.match(p.file_key, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  assert.ok(!/karthik|9000000003/i.test(p.file_key));
  assert.deepEqual([p.mime, p.bytes, p.customer_id, p.staff_id, p.branch_id, p.created_by], ["image/jpeg", bytes.length, "C3", "ST1", "central", "m-ST1"]);
  const onDisk = readFileSync(join(PHOTO_ROOT, "demo", p.file_key));
  assert.ok(onDisk.equals(bytes));
  assert.ok(!has(onDisk, "GPS"));
});

test("PHO: PNG text/EXIF chunks and WebP EXIF/XMP chunks are removed (flags and RIFF size fixed)", async () => {
  const { agent } = await signIn(EMAIL.ST1);
  const png = await upload(agent, "A15", pngWithText(), "image/png");
  assert.equal(png.status, 201, JSON.stringify(png.body));
  const pb = (await getBytes(agent, png.body.id)).body;
  assert.ok(!has(pb, "tEXt") && !has(pb, "png-author") && !has(pb, "eXIf") && !has(pb, "GPS"));
  assert.ok(has(pb, "IHDR") && has(pb, "IDAT") && has(pb, "IEND"));
  const webp = await upload(agent, "A15", webpWithExif(), "image/webp");
  assert.equal(webp.status, 201, JSON.stringify(webp.body));
  const wb = (await getBytes(agent, webp.body.id)).body;
  assert.ok(!has(wb, "EXIF") && !has(wb, "XMP ") && !has(wb, "webp-GPS") && !has(wb, "webp-xmp"));
  assert.equal(wb.readUInt32LE(4), wb.length - 8);                   // RIFF size
  assert.equal(wb[20] & 0x0c, 0);                                    // VP8X EXIF/XMP flags off
  // clean up so the 5-photo limit test below starts from 1 active photo on A15
  for (const id of [png.body.id, webp.body.id]) assert.equal((await post(agent, `/api/photos/${id}/withdraw`)).status, 200);
});

test("PHO: type by magic bytes — text sent as JPEG 400, GIF 415, wrong header 400, broken file 400, too big 413", async () => {
  const { agent } = await signIn(EMAIL.ST1);
  const txt = await upload(agent, "A15", Buffer.from("just a renamed .txt file"), "image/jpeg");
  assert.equal(txt.status, 400); assert.equal(txt.body.error, "VALIDATION_FAILED");
  assert.equal((await upload(agent, "A15", Buffer.from("GIF89a\x01\x00\x01\x00", "latin1"), "image/gif")).status, 415);
  assert.equal((await upload(agent, "A15", pngWithText(), "image/jpeg")).status, 400);                    // PNG bytes, JPEG header
  assert.equal((await upload(agent, "A15", jpegWithMetadata().subarray(0, 60), "image/jpeg")).status, 400); // truncated
  assert.equal((await upload(agent, "A15", Buffer.alloc(0), "image/jpeg")).status, 400);
  assert.equal((await post(agent, "/api/appointments/A15/photos", { not: "an image" })).status, 415);    // JSON body
  const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(2 * 1024 * 1024 - 2)]);        // 2 MB + 1 byte
  const r = await upload(agent, "A15", big);
  assert.equal(r.status, 413); assert.equal(r.body.error, "413");
  assert.equal((await pool.query("SELECT count(*)::int n FROM style_photos WHERE withdrawn_at IS NULL")).rows[0].n, 1);
});

test("PHO: upload rules — consent, timing, state, own booking, stylists only, other salon", async () => {
  const st2 = (await signIn(EMAIL.ST2)).agent, st1 = (await signIn(EMAIL.ST1)).agent;
  const noConsent = await upload(st2, "A16", jpegWithMetadata());                                            // C2: no consent
  assert.equal(noConsent.status, 403); assert.equal(noConsent.body.error, "PHOTO_CONSENT_REQUIRED");
  const early = await upload(st1, "B01", jpegWithMetadata());                                                // starts 1 Dec
  assert.equal(early.status, 422); assert.equal(early.body.error, "TOO_EARLY_FOR_PHOTO");
  assert.equal((await upload(st1, "A04", jpegWithMetadata())).body.error, "INVALID_STATE_TRANSITION");       // cancelled
  assert.equal((await upload(st1, "A10", jpegWithMetadata())).status, 403);                                  // ST2's booking
  assert.equal((await upload(st1, "nope", jpegWithMetadata())).status, 404);
  for (const email of [EMAIL.O1, EMAIL.BMC, EMAIL.RC, EMAIL.XO])
    assert.equal((await upload((await signIn(email)).agent, "A15", jpegWithMetadata())).status, 403, email);
  const before = (await pool.query("SELECT count(*)::int n FROM access_denied_log")).rows[0].n;
  await upload(st1, "A10", jpegWithMetadata());
  assert.equal((await pool.query("SELECT count(*)::int n FROM access_denied_log")).rows[0].n, before + 1);     // refusals logged
  assert.equal((await upload(st2, "A10", jpegWithMetadata())).status, 201);                                  // ST2's own, completed
  assert.equal((await upload((await signIn(ST5)).agent, "W01", jpegWithMetadata())).status, 201);            // West
});

test("PHO: who may VIEW — only the owner and the stylist who took it; never branch managers or receptionists", async () => {
  const code = async (email, id = ST1_PHOTO) => (await (await signIn(email)).agent.get(`/api/photos/${id}`)).status;
  assert.equal(await code(EMAIL.O1), 200);
  assert.equal(await code(EMAIL.ST1), 200);
  const before = (await pool.query("SELECT count(*)::int n FROM access_denied_log")).rows[0].n;
  assert.equal(await code(EMAIL.BMC), 403);                         // BM of that branch: no longer (2026-11-25)
  assert.equal((await pool.query("SELECT count(*)::int n FROM access_denied_log")).rows[0].n, before + 1);   // logged
  assert.equal(await code(EMAIL.BMN), 403);                         // BM of another branch
  assert.equal(await code(EMAIL.RC), 403);                          // receptionist of that branch
  assert.equal(await code(EMAIL.RE), 403);
  assert.equal(await code(EMAIL.ST2), 403);                         // another stylist
  assert.equal(await code(EMAIL.XO), 404);                          // other salon
  assert.equal(await code(EMAIL.O1, "00000000-0000-0000-0000-000000000000"), 404);
  assert.equal((await request().get(`/api/photos/${ST1_PHOTO}`)).status, 401);
});

test("PHO: at most 5 active photos per booking (6th -> 422); withdrawing one frees a place", async () => {
  const { agent } = await signIn(EMAIL.ST1);
  const ids = [];
  for (let i = 0; i < 5; i++) { const r = await upload(agent, "A03", jpegWithMetadata()); assert.equal(r.status, 201); ids.push(r.body.id); }
  const sixth = await upload(agent, "A03", jpegWithMetadata());
  assert.equal(sixth.status, 422); assert.equal(sixth.body.error, "PHOTO_LIMIT_REACHED");
  assert.equal((await post(agent, `/api/photos/${ids[0]}/withdraw`)).status, 200);
  assert.equal((await upload(agent, "A03", jpegWithMetadata())).status, 201);
});

test("PHO: who may WITHDRAW; withdrawn -> 404 everywhere and the file is gone from disk", async () => {
  const { agent: st1 } = await signIn(EMAIL.ST1);
  const id = (await upload(st1, "A15", jpegWithMetadata())).body.id;
  const file = join(PHOTO_ROOT, "demo", (await row(id)).file_key);
  assert.ok(existsSync(file));
  for (const [email, want] of [[EMAIL.RC, 403], [EMAIL.ST2, 403], [EMAIL.BMC, 403], [EMAIL.BMN, 403], [EMAIL.XO, 404]])
    assert.equal((await post((await signIn(email)).agent, `/api/photos/${id}/withdraw`)).status, want, email);
  assert.ok(existsSync(file) && !(await row(id)).withdrawn_at);                                              // refusals changed nothing
  const ok = await post(st1, `/api/photos/${id}/withdraw`);                                                // the stylist who took it
  assert.equal(ok.status, 200); assert.deepEqual(ok.body, { ok: true });
  assert.equal((await post(st1, `/api/photos/${id}/withdraw`)).status, 404);                                 // repeat
  assert.equal((await st1.get(`/api/photos/${id}`)).status, 404);
  assert.ok(!existsSync(file));
  const r = await row(id);
  assert.ok(r.withdrawn_at); assert.equal(r.customer_id, "C3");                                              // metadata kept
  // the owner may withdraw anyone's
  const st2Photo = (await pool.query("SELECT id FROM style_photos WHERE staff_id='ST2' AND withdrawn_at IS NULL")).rows[0].id;
  assert.equal((await post((await signIn(EMAIL.O1)).agent, `/api/photos/${st2Photo}/withdraw`)).status, 200);
});

test("PHO: bootstrap lists photo metadata only — owner all, stylist own; branch managers and receptionists none", async () => {
  const photos = async (email) => (await (await signIn(email)).agent.get("/api/bootstrap")).body.photos;
  const all = await photos(EMAIL.O1);
  assert.ok(all.length > 0);
  assert.deepEqual(Object.keys(all[0]).sort(), ["appointment", "branch", "customer", "date", "id", "stylist", "time"]);
  assert.ok(all.some((p) => p.branch === "west") && all.some((p) => p.branch === "central"));
  const active = (await pool.query("SELECT count(*)::int n FROM style_photos WHERE withdrawn_at IS NULL")).rows[0].n;
  assert.equal(all.length, active);                                                                          // active only
  const first = all.find((p) => p.id === ST1_PHOTO);
  assert.deepEqual([first.appointment, first.customer, first.stylist, first.branch, first.date, first.time], ["A15", "C3", "ST1", "central", "2026-11-29", "18:00"]);
  assert.deepEqual(await photos(EMAIL.BMC), []);                                                          // even with Central photos
  assert.deepEqual(await photos(EMAIL.BMN), []);
  assert.deepEqual(await photos(EMAIL.RC), []);
  assert.deepEqual(await photos(EMAIL.RE), []);
  const st1 = await photos(EMAIL.ST1);
  assert.ok(st1.length > 0 && st1.every((p) => p.stylist === "ST1"));
  assert.ok((await photos(ST5)).every((p) => p.stylist === "ST5"));
  assert.deepEqual(await photos(EMAIL.XO), []);
});

test("PHO: the photo folder is not served by any route", async () => {
  const key = (await row(ST1_PHOTO)).file_key;
  for (const path of [`/uploads/test/demo/${key}`, `/uploads/demo/${key}`, `/test/demo/${key}`, `/demo/${key}`, `/api/uploads/demo/${key}`]) {
    const { agent } = await signIn(EMAIL.O1);
    const r = await agent.get(path);
    assert.notEqual(r.status, 200, path);
    assert.notEqual(r.headers["content-type"], "image/jpeg", path);
  }
});

test("PHO: a branch manager's bootstrap carries no photo data at all (2026-11-25: owner and the stylist only)", async () => {
  const active = (await pool.query("SELECT id, file_key FROM style_photos WHERE branch_id='central' AND withdrawn_at IS NULL")).rows;
  assert.ok(active.length > 0);                                                                              // there ARE Central photos
  for (const email of [EMAIL.BMC, EMAIL.BMN, EMAIL.BME]) {
    const r = await (await signIn(email)).agent.get("/api/bootstrap");
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.photos, [], email);
    const text = JSON.stringify(r.body);
    for (const p of active) { assert.ok(!text.includes(p.id), email); assert.ok(!text.includes(p.file_key), email); }
  }
});

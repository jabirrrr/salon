// PHOTO_STORAGE=db (decision PHO-4, online demo): the photo bytes live in the table style_photo_files, not in the folder.
// Tiny synthetic images only. Seed facts as in 08-photos: A15 = ST1 + C3 (Karthik, photo consent), completed, Central.
import { freshDb, pool, signIn, post, EMAIL, ORIGIN } from "./helpers.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, rmSync } from "node:fs";
import { config } from "../src/config.js";
import { PHOTO_ROOT } from "../src/services/photo-storage.js";

before(async () => { rmSync(PHOTO_ROOT, { recursive: true, force: true }); await freshDb(); config.photosInDb = true; });
after(async () => { config.photosInDb = false; await pool.end(); });

const pngChunk = (type, data) => {
  const d = Buffer.from(data); const len = Buffer.alloc(4); len.writeUInt32BE(d.length);
  return Buffer.concat([len, Buffer.from(type, "latin1"), d, Buffer.alloc(4)]);
};
const png = () => Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  pngChunk("IHDR", Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0])),
  pngChunk("tEXt", Buffer.from("Author\0png-author-name", "latin1")),
  pngChunk("IDAT", Buffer.from([1, 2, 3, 4])),
  pngChunk("IEND", Buffer.alloc(0)),
]);
const upload = (agent, apptId, bytes) =>
  agent.post(`/api/appointments/${apptId}/photos`).set("Origin", ORIGIN).set("Content-Type", "image/png").send(bytes);
const getBytes = (agent, id) => agent.get(`/api/photos/${id}`).buffer(true).parse((res, cb) => {
  const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => cb(null, Buffer.concat(parts)));
});
const stored = async () => (await pool.query("SELECT count(*)::int n FROM style_photo_files")).rows[0].n;

let PHOTO;

test("PHO-4: with PHOTO_STORAGE=db a stylist's photo is saved in the database, not in the folder, and is served with the safe headers", async () => {
  const { agent } = await signIn(EMAIL.ST1);
  const r = await upload(agent, "A15", png());
  assert.equal(r.status, 201, JSON.stringify(r.body));
  PHOTO = r.body.id;
  assert.equal(await stored(), 1);
  const meta = (await pool.query("SELECT file_key, bytes FROM style_photos WHERE id=$1", [PHOTO])).rows[0];
  const file = (await pool.query("SELECT octet_length(data) AS n FROM style_photo_files WHERE file_key=$1", [meta.file_key])).rows[0];
  assert.equal(file.n, meta.bytes);                                                       // the stored bytes are what the row says
  assert.equal(existsSync(PHOTO_ROOT) ? readdirSync(PHOTO_ROOT).length : 0, 0);           // nothing was written to the folder
  const g = await getBytes(agent, PHOTO);
  assert.equal(g.status, 200);
  assert.equal(g.headers["content-type"], "image/png");
  assert.equal(g.headers["cache-control"], "private, no-store");
  assert.equal(g.headers["x-content-type-options"], "nosniff");
  assert.equal(g.body.length, meta.bytes);
  assert.equal(g.body.includes(Buffer.from("png-author-name", "latin1")), false);          // metadata still stripped
});

test("PHO-4: the same view rule applies in db mode (a branch manager and a receptionist get 403, an unknown id 404)", async () => {
  const bm = (await signIn(EMAIL.BMC)).agent;
  assert.equal((await getBytes(bm, PHOTO)).status, 403);
  const rc = (await signIn(EMAIL.RC)).agent;
  assert.equal((await getBytes(rc, PHOTO)).status, 403);
  const owner = (await signIn(EMAIL.O1)).agent;
  assert.equal((await getBytes(owner, PHOTO)).status, 200);
  assert.equal((await getBytes(owner, "00000000-0000-0000-0000-000000000000")).status, 404);
});

test("PHO-4: withdrawing a photo deletes its bytes from the database; a second withdraw is 404", async () => {
  const { agent } = await signIn(EMAIL.ST1);
  assert.equal((await post(agent, `/api/photos/${PHOTO}/withdraw`)).status, 200);
  assert.equal(await stored(), 0);
  assert.equal((await post(agent, `/api/photos/${PHOTO}/withdraw`)).status, 404);
});

test("PHO-4: a save that fails leaves no bytes behind (6th photo on a booking is refused and its bytes removed)", async () => {
  const { agent } = await signIn(EMAIL.ST1);
  for (let i = 0; i < 5; i++) assert.equal((await upload(agent, "A15", png())).status, 201);
  assert.equal(await stored(), 5);
  const sixth = await upload(agent, "A15", png());
  assert.ok(sixth.status >= 400 && sixth.status < 500, `status ${sixth.status}`);
  assert.equal(await stored(), 5);
});

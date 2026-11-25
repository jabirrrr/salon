// Online demo (D15): health check and the photo switch. Vercel has no lasting disk, so PHOTO_STORAGE=off online.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const { freshDb, pool, request, signIn, ORIGIN, EMAIL } = await import("./helpers.js");

before(async () => { await freshDb(); });
after(async () => { delete process.env.PHOTO_STORAGE; await pool.end(); });

test("GET /api/health needs no sign-in and says only ok", async () => {
  const res = await request().get("/api/health");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true });
});

test("PHOTO_STORAGE=off: photo upload answers 503 with a plain sentence, before anything is read or saved", async () => {
  process.env.PHOTO_STORAGE = "off";
  const { config } = await import("../src/config.js");
  const keep = config.photosEnabled;
  config.photosEnabled = false;                         // config is read once at start; set it as the server would see it
  try {
    const { agent } = await signIn(EMAIL.O1);
    const before = Number((await pool.query("SELECT count(*) AS n FROM style_photos")).rows[0].n);
    const res = await agent.post("/api/appointments/any-id/photos").set("Origin", ORIGIN).set("Content-Type", "image/jpeg").send(Buffer.from([0xff, 0xd8, 0xff]));
    assert.equal(res.status, 503);
    assert.equal(res.body.error, "PHOTOS_UNAVAILABLE");
    assert.match(res.body.message, /aren't available in the online demo/);
    assert.equal(Number((await pool.query("SELECT count(*) AS n FROM style_photos")).rows[0].n), before);
  } finally { config.photosEnabled = keep; }
});

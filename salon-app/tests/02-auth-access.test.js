// Milestone 2 — sign-in and access (AUTH-1…15).
import { app, freshDb, pool, signIn, post, request, EMAIL, ORIGIN, DEMO_PASSWORD } from "./helpers.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

before(freshDb);
after(() => pool.end());

test("AUTH-1: correct email + password -> 200 and an HttpOnly session cookie", async () => {
  const { res } = await signIn(EMAIL.O1);
  assert.equal(res.status, 200);
  assert.equal(res.body.role, "owner");
  assert.match(res.headers["set-cookie"].join(";"), /HttpOnly/i);
});

test("AUTH-2: wrong password and unknown email give the same 401 message", async () => {
  const a = await signIn(EMAIL.RC, "wrong-password-123");
  const b = await signIn("nobody@demo-salon.example", "wrong-password-123");
  assert.equal(a.res.status, 401); assert.equal(b.res.status, 401);
  assert.equal(a.res.body.message, b.res.body.message);
});

test("AUTH-3/12: 10 wrong passwords at once -> locked; even the right password then gets 429", async () => {
  const tries = await Promise.all(Array.from({ length: 10 }, () => signIn(EMAIL.BME, "wrong-password-123")));
  const codes = tries.map((t) => t.res.status);
  assert.ok(codes.filter((c) => c === 401).length <= 5, codes.join(","));
  assert.ok(codes.includes(429));
  assert.equal((await signIn(EMAIL.BME)).res.status, 429);
});

test("AUTH-4: branch list per role (deny by default)", async () => {
  const names = async (email) => (await (await signIn(email)).agent.get("/api/branches")).body.map((b) => b.id).sort().join(",");
  assert.equal(await names(EMAIL.O1), "central,east,north,south,west");
  assert.equal(await names(EMAIL.BMN), "north");
  assert.equal(await names(EMAIL.RC), "central");
  assert.equal(await names(EMAIL.RE), "");
  assert.equal(await names(EMAIL.ST1), "central");
});

test("AUTH-5: another salon's branch -> 404 (not found)", async () => {
  const { agent } = await signIn(EMAIL.XO);
  assert.equal((await agent.get("/api/branches/north")).status, 404);
});

test("AUTH-6: same salon, not my branch -> 403, and the refusal is logged", async () => {
  const { agent } = await signIn(EMAIL.RC);
  const before = (await pool.query("SELECT count(*)::int n FROM access_denied_log WHERE code=403")).rows[0].n;
  assert.equal((await agent.get("/api/branches/north")).status, 403);
  const afterN = (await pool.query("SELECT count(*)::int n FROM access_denied_log WHERE code=403")).rows[0].n;
  assert.equal(afterN, before + 1);
});

test("AUTH-7: sign out ends the session", async () => {
  const { agent } = await signIn(EMAIL.O1);
  assert.equal((await post(agent, "/api/auth/logout")).status, 204);
  assert.equal((await agent.get("/api/auth/me")).status, 401);
});

test("AUTH-8/11: changes need our Origin and JSON — sign-in included", async () => {
  assert.equal((await request().post("/api/auth/login").send({ email: EMAIL.O1, password: DEMO_PASSWORD })).status, 403);   // no Origin
  assert.equal((await request().post("/api/auth/login").set("Origin", "https://evil.example").send({ email: EMAIL.O1, password: DEMO_PASSWORD })).status, 403);
  assert.equal((await request().post("/api/auth/login").set("Origin", ORIGIN).set("Content-Type", "text/plain").send("x")).status, 415);
});

test("AUTH-10: the session id changes at sign-in (no fixation)", async () => {
  const { agent } = await signIn(EMAIL.O1);
  const first = (await post(agent, "/api/auth/login", { email: EMAIL.O1, password: DEMO_PASSWORD })).headers["set-cookie"]?.[0];
  const second = (await post(agent, "/api/auth/login", { email: EMAIL.O1, password: DEMO_PASSWORD })).headers["set-cookie"]?.[0];
  assert.ok(first && second && first.split(";")[0] !== second.split(";")[0]);
});

test("AUTH-14: removed access works at once (no new sign-in needed)", async () => {
  const { agent } = await signIn(EMAIL.RC);
  assert.equal((await agent.get("/api/branches/central")).status, 200);
  await pool.query("DELETE FROM branch_access WHERE membership_id='m-R-Central' AND branch_id='central'");
  assert.equal((await agent.get("/api/branches/central")).status, 403);
  await pool.query("INSERT INTO branch_access (org_id, membership_id, branch_id) VALUES ('demo','m-R-Central','central')");
});

test("AUTH-15: not signed in -> 401 everywhere; unknown route -> 404", async () => {
  assert.equal((await request().get("/api/bootstrap")).status, 401);
  assert.equal((await request().get("/api/branches")).status, 401);
  const { agent } = await signIn(EMAIL.O1);
  assert.equal((await agent.get("/api/no-such-thing")).status, 404);
});

test("Stylists never receive phone numbers or prices (PRD §13, §24.9)", async () => {
  const { agent } = await signIn(EMAIL.ST2);
  const b = (await agent.get("/api/bootstrap")).body;
  assert.ok(b.customers.length > 0 && b.customers.every((c) => c.phone === null));
  assert.ok(b.services.every((s) => s.price === undefined));
  assert.ok(b.appointments.every((a) => a.stylist === "ST2"));
});

test("Other salon sees none of Demo Salon's data", async () => {
  const { agent } = await signIn(EMAIL.XO);
  const b = (await agent.get("/api/bootstrap")).body;
  assert.ok(b.branches.every((x) => x.org === "other") && b.customers.every((x) => x.org === "other"));
  assert.equal(b.appointments.length, 0);
});

test("AUTH-16: right after sign-in the next request is signed in — 30 of 30 (session saved before the answer)", async () => {
  // Real HTTP server + fetch, and the client moves on as soon as the HEADERS arrive (it does not wait for the body):
  // before the fix this got 401 on 19 of 30 tries (AI repro), because the session row was written after the cookie.
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const codes = [];
    for (let i = 0; i < 30; i++) {
      const login = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN },
        body: JSON.stringify({ email: EMAIL.BMN, password: DEMO_PASSWORD }) });
      assert.equal(login.status, 200);
      const cookie = login.headers.get("set-cookie").split(";")[0];
      const bodyDone = login.text();                         // read the body only AFTER the next request
      const g = await fetch(`${base}/api/branches/north`, { headers: { Cookie: cookie } });
      codes.push(g.status);
      await g.text(); await bodyDone;
    }
    assert.deepEqual(codes, Array(30).fill(200), codes.join(","));
  } finally {
    await new Promise((r) => server.close(r));
  }
});

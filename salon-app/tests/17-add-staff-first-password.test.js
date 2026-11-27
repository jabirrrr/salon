// Owner adds a person (STF-2) and the forced first-sign-in password change (architecture M10). Fake data only.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const { freshDb, pool, request, signIn, ORIGIN, EMAIL } = await import("./helpers.js");

let owner, temp;
const NEW_EMAIL = "new.stylist@demo-salon.example";
const NEW_PASSWORD = "my-own-long-password-2026";

before(async () => { await freshDb(); owner = (await signIn(EMAIL.O1)).agent; });
after(async () => { await pool.end(); });

const add = (agent, body) => agent.post("/api/staff").set("Origin", ORIGIN).send(body);
const body = { name: "ST6", role: "stylist", email: NEW_EMAIL, branch_ids: ["central"] };

test("a receptionist, and another branch's manager, can't add a person to Central (403)", async () => {
  for (const who of [EMAIL.BMN, EMAIL.RC]) {   // BM-2: North's manager; Central's own manager may (tests/22)
    const { agent } = await signIn(who);
    assert.equal((await add(agent, { ...body, email: `x.${Math.random()}@demo-salon.example` })).status, 403);
  }
});

test("owner adds a stylist: 201 with a temporary password shown once; stored hashed, must change", async () => {
  const res = await add(owner, body);
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.id, "ST6");
  assert.match(res.body.temporary_password, /^[A-Za-z2-9]{4}-[A-Za-z2-9]{4}-[A-Za-z2-9]{4}$/);
  temp = res.body.temporary_password;
  const u = (await pool.query("SELECT password_hash, must_change_password FROM users WHERE email=$1", [NEW_EMAIL])).rows[0];
  assert.equal(u.must_change_password, true);
  assert.notEqual(u.password_hash, temp);
  assert.ok((await pool.query("SELECT 1 FROM staff WHERE id='ST6' AND org_id='demo'")).rows.length, "a stylist row exists");
  assert.deepEqual((await pool.query("SELECT branch_id FROM branch_access a JOIN memberships m ON m.id=a.membership_id JOIN users u ON u.id=m.user_id WHERE u.email=$1", [NEW_EMAIL])).rows.map((r) => r.branch_id), ["central"]);
  const trail = (await pool.query("SELECT field, new_value FROM admin_changes WHERE entity='staff' AND entity_id='ST6'")).rows;
  assert.equal(trail[0].field, "created");
  assert.ok(!JSON.stringify(trail).includes(temp), "the temporary password is not in the change trail");
});

test("same name or same email again → STAFF_NAME_TAKEN / EMAIL_TAKEN; unknown branch → UNKNOWN_BRANCH; owner role not allowed", async () => {
  assert.equal((await add(owner, { ...body, email: "other@demo-salon.example" })).body.error, "STAFF_NAME_TAKEN");
  assert.equal((await add(owner, { ...body, name: "st6" , email: "other@demo-salon.example" })).body.error, "STAFF_NAME_TAKEN");
  assert.equal((await add(owner, { ...body, name: "ST7" })).body.error, "EMAIL_TAKEN");
  assert.equal((await add(owner, { ...body, name: "ST7", email: "st7@demo-salon.example", branch_ids: ["nowhere"] })).body.error, "UNKNOWN_BRANCH");
  assert.equal((await add(owner, { ...body, name: "O2", role: "owner", email: "o2@demo-salon.example" })).status, 400);
});

test("first sign-in with the temporary password: signed in, but every page answers PASSWORD_CHANGE_REQUIRED", async () => {
  const { agent, res } = await signIn(NEW_EMAIL, temp);
  assert.equal(res.status, 200);
  assert.equal(res.body.must_change_password, true);
  for (const path of ["/api/bootstrap", "/api/branches"]) {
    const r = await agent.get(path);
    assert.equal(r.status, 403); assert.equal(r.body.error, "PASSWORD_CHANGE_REQUIRED");
  }
  assert.equal((await agent.get("/api/auth/me")).status, 200, "who-am-I still works");
});

test("change password: wrong current, too short, same as temporary are refused; then it works and everything opens", async () => {
  const { agent } = await signIn(NEW_EMAIL, temp);
  const change = (current_password, new_password) => agent.post("/api/auth/change-password").set("Origin", ORIGIN).send({ current_password, new_password });
  assert.equal((await change("wrong-temp-0000", NEW_PASSWORD)).body.error, "WRONG_PASSWORD");
  assert.equal((await change(temp, "short")).body.error, "PASSWORD_TOO_WEAK");
  assert.equal((await change(temp, temp)).body.error, "SAME_PASSWORD");
  const ok = await change(temp, NEW_PASSWORD);
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.must_change_password, false);
  assert.equal((await agent.get("/api/bootstrap")).status, 200, "the same browser carries on");
  assert.equal((await signIn(NEW_EMAIL, temp)).res.status, 401, "the temporary password no longer works");
  assert.equal((await signIn(NEW_EMAIL, NEW_PASSWORD)).res.status, 200);
});

test("changing the password signs that person out on other devices", async () => {
  const a = (await signIn(NEW_EMAIL, NEW_PASSWORD)).agent;
  const b = (await signIn(NEW_EMAIL, NEW_PASSWORD)).agent;
  const r = await a.post("/api/auth/change-password").set("Origin", ORIGIN).send({ current_password: NEW_PASSWORD, new_password: NEW_PASSWORD + "-v2" });
  assert.equal(r.status, 200);
  assert.equal((await a.get("/api/bootstrap")).status, 200);
  assert.equal((await b.get("/api/bootstrap")).status, 401);
});

test("five wrong current passwords in 10 minutes → 429", async () => {
  const { agent } = await signIn(EMAIL.RC);
  let last;
  for (let i = 0; i < 6; i++) last = await agent.post("/api/auth/change-password").set("Origin", ORIGIN).send({ current_password: "nope-nope-nope", new_password: "whatever-long-enough" });
  assert.equal(last.status, 429);
});

test("change password without signing in → 401; from another site → 403", async () => {
  assert.equal((await request().post("/api/auth/change-password").set("Origin", ORIGIN).send({ current_password: "a", new_password: "b" })).status, 401);
  assert.equal((await request().post("/api/auth/change-password").set("Origin", "https://evil.example").send({})).status, 403);
});

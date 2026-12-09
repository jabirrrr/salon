// Security session (2026-11-23): IDOR across branches and salons, cookies, error leaks, body limits,
// the customer-lookup rate limit, the database allow-list and secrets. See project-docs/security-review.md.
// Tests marked { todo } are open findings for another session: they run and report, but do not fail the suite.
import { freshDb, pool, signIn, post, put, request, EMAIL, ORIGIN, DEMO_PASSWORD } from "./helpers.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync, execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { isAllowed } from "../src/db/guard.js";
import { LOOKUP_LIMIT } from "../src/middleware/security.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
before(freshDb);
after(() => pool.end());

const denied = async () => (await pool.query("SELECT count(*)::int n FROM access_denied_log")).rows[0].n;
const status = async (id) => (await pool.query("SELECT status FROM appointments WHERE id=$1", [id])).rows[0].status;
const quietly = async (fn) => { const e = console.error; console.error = () => {}; try { return await fn(); } finally { console.error = e; } };

// ---------- cookies and sessions ----------

test("SEC-1: session cookie is HttpOnly, SameSite=Lax, Path=/, 12-hour lifetime, not Secure on the laptop", async () => {
  const { res } = await signIn(EMAIL.O1);
  const c = res.headers["set-cookie"].find((x) => x.startsWith("salon.sid="));
  assert.ok(c, "salon.sid cookie set");
  assert.match(c, /HttpOnly/i);
  assert.match(c, /SameSite=Lax/i);
  assert.match(c, /Path=\//);
  assert.doesNotMatch(c, /Secure/i);                         // Secure only when NODE_ENV=production
  const expires = new Date(c.match(/Expires=([^;]+)/i)[1]);
  const hours = (expires - Date.now()) / 3600000;
  assert.ok(hours > 11.9 && hours <= 12.01, `cookie lifetime ${hours.toFixed(2)} h`);
});

test("SEC-2: visitors who never sign in get no session cookie (saveUninitialized: false)", async () => {
  const r = await request().get("/api/auth/me");
  assert.equal(r.status, 401);
  assert.equal(r.headers["set-cookie"], undefined);
});

test("SEC-3: sign-out clears the cookie and the old cookie no longer works", async () => {
  const { agent, res } = await signIn(EMAIL.RC);
  const cookie = res.headers["set-cookie"].find((x) => x.startsWith("salon.sid=")).split(";")[0];
  const out = await post(agent, "/api/auth/logout");
  assert.equal(out.status, 204);
  assert.match(out.headers["set-cookie"].join(";"), /salon\.sid=;.*Expires=Thu, 01 Jan 1970/i);
  const replay = await request().get("/api/auth/me").set("Cookie", cookie);
  assert.equal(replay.status, 401);
});

test("SEC-4: a forged/unsigned session id is refused", async () => {
  const r = await request().get("/api/bootstrap").set("Cookie", "salon.sid=s%3Aforged-session-id.badsignature");
  assert.equal(r.status, 401);
});

test("SEC-5: lock-out is per email, written first, and the correct password is refused while locked", async () => {
  for (let i = 0; i < 7; i++) await signIn("st4@demo-salon.example", "wrong-password-123");
  assert.equal((await signIn("st4@demo-salon.example")).res.status, 429);              // correct password, still locked
  const rows = (await pool.query("SELECT count(*)::int n FROM login_attempts WHERE kind='sign_in' AND email_lower=$1", ["st4@demo-salon.example"])).rows[0].n;
  assert.equal(rows, 8);                                                 // every try written, including the refused ones
  assert.equal((await signIn(EMAIL.BMC)).res.status, 200);              // another account is not affected
  // Upper-case email counts against the same account
  assert.equal((await signIn("ST4@Demo-Salon.example")).res.status, 429);
});

test("SEC-5b: lock-out starts at the 5th failure (architecture §2: '5 or more → 429')", async () => {
  const codes = [];
  for (let i = 0; i < 5; i++) codes.push((await signIn("st3@demo-salon.example", "wrong-password-123")).res.status);
  assert.equal(codes[4], 429, codes.join(","));
});

// ---------- Origin / JSON / size / headers / error leaks ----------

test("SEC-6: Origin 'null' and a look-alike origin are refused, on sign-in too", async () => {
  for (const origin of ["null", "http://localhost:5173.evil.example", "http://localhost:5174"]) {
    const r = await request().post("/api/auth/login").set("Origin", origin).send({ email: EMAIL.O1, password: DEMO_PASSWORD });
    assert.equal(r.status, 403, origin);
  }
});

test("SEC-7: invalid JSON -> 400 with our error shape, no stack trace or parser text", async () => {
  const r = await request().post("/api/auth/login").set("Origin", ORIGIN).set("Content-Type", "application/json").send('{"email": "x",');
  assert.equal(r.status, 400);
  assert.equal(r.body.error, "VALIDATION_FAILED");
  assert.doesNotMatch(r.text, /SyntaxError|at .*\.js|node_modules|stack/i);
});

test("SEC-8: oversized JSON (over 100 kB) -> 413, not a 500", async () => {
  const big = { email: EMAIL.O1, password: "x".repeat(150 * 1024) };
  const r = await quietly(() => request().post("/api/auth/login").set("Origin", ORIGIN).send(big));
  assert.equal(r.status, 413);
  assert.equal(r.body.error, "413");
  assert.doesNotMatch(r.text, /PayloadTooLargeError|stack|node_modules/i);
});

test("SEC-9: wrong JSON shapes are refused (array body, extra keys, __proto__)", async () => {
  const send = (body) => request().post("/api/auth/login").set("Origin", ORIGIN).set("Content-Type", "application/json").send(body);
  assert.equal((await send("[1,2]")).status, 400);
  assert.equal((await send(JSON.stringify({ email: EMAIL.O1, password: DEMO_PASSWORD, role: "owner" }))).status, 400);
  assert.equal((await send('{"email":"owner@demo-salon.example","password":"demo-salon-2026","__proto__":{"admin":true}}')).status, 400);
  const { agent } = await signIn(EMAIL.O1);
  assert.equal((await put(agent, "/api/customers/C1/note", { text: "ok", extra: 1 })).status, 400);
  assert.equal((await put(agent, "/api/customers/C1/note", { text: "x".repeat(501) })).status, 400);
});

test("SEC-10: a database surprise is a generic 500 — no SQL, no stack, no constraint names", async () => {
  const { agent } = await signIn(EMAIL.O1);
  const r = await quietly(() => agent.get("/api/summary/weekly?week_start=2026-13-45"));   // passes the regex, invalid date in SQL
  assert.equal(r.status, 500);
  assert.deepEqual(Object.keys(r.body).sort(), ["error", "message"]);
  assert.doesNotMatch(r.text, /select|date\/time|postgres|stack|\.js/i);
});

test("SEC-11: security headers on API answers (no x-powered-by, nosniff, no-store)", async () => {
  const { agent } = await signIn(EMAIL.O1);
  const r = await agent.get("/api/bootstrap");
  assert.equal(r.headers["x-powered-by"], undefined);
  assert.equal(r.headers["x-content-type-options"], "nosniff");
  assert.equal(r.headers["cache-control"], "no-store");
  assert.ok(r.headers["content-security-policy"]);
});

// ---------- IDOR: every :id route, across branches and across salons ----------

const APPT_ACTIONS = [
  ["post", "cancel", { reason: "customer" }],
  ["post", "no-show", {}],
  ["post", "complete", {}],
  ["post", "reschedule", { stylist_id: "ST1", local_date: "2026-12-02", local_time: "11:00", reason: "customer" }],
  ["get", "history", null],
];
const call = (agent, method, url, body) => (method === "get" ? agent.get(url) : post(agent, url, body));

test("IDOR-1: /api/appointments/:id/* — other salon 404, other branch 403, unknown id 404; nothing changes; all logged", async () => {
  const x = (await signIn(EMAIL.XO)).agent;     // Other Salon Ltd. owner
  const bmn = (await signIn(EMAIL.BMN)).agent;  // North only
  const rc = (await signIn(EMAIL.RC)).agent;    // Central only
  const d0 = await denied();
  let expectedLogs = 0;
  for (const [m, action, body] of APPT_ACTIONS) {
    assert.equal((await call(x, m, `/api/appointments/B01/${action}`, body)).status, 404, `other salon ${action}`);
    assert.equal((await call(bmn, m, `/api/appointments/B01/${action}`, body)).status, 403, `BM North on Central ${action}`);
    assert.equal((await call(rc, m, `/api/appointments/E03/${action}`, body)).status, 403, `R Central on East ${action}`);
    assert.equal((await call(rc, m, `/api/appointments/NO-SUCH-ID/${action}`, body)).status, 404, `unknown ${action}`);
    expectedLogs += 4;
  }
  assert.equal(await status("B01"), "booked");
  assert.equal(await status("E03"), "booked");
  assert.equal(await denied(), d0 + expectedLogs);
});

test("IDOR-2: stylists cannot change bookings, even their own — except Complete of their own once started (STY-1)", async () => {
  const st1 = (await signIn(EMAIL.ST1)).agent;
  for (const [m, action, body] of APPT_ACTIONS.filter(([m, a]) => m === "post" && a !== "complete"))
    assert.equal((await call(st1, m, `/api/appointments/B01/${action}`, body)).status, 403, action);
  // STY-1: own booking not started yet (B01, 1 Dec) -> 422; another stylist's booking (A16 is ST2's) -> 403
  const early = await post(st1, "/api/appointments/B01/complete");
  assert.equal(early.status, 422); assert.equal(early.body.error, "TOO_EARLY_TO_COMPLETE");
  assert.equal((await post(st1, "/api/appointments/A16/complete")).status, 403);
  assert.equal(await status("B01"), "booked");
  assert.equal(await status("A16"), "booked");
});

test("IDOR-2b: stylists cannot read booking history (API contracts: O; BM, R only)", async () => {
  const st1 = (await signIn(EMAIL.ST1)).agent;
  assert.equal((await st1.get("/api/appointments/A16/history")).status, 403);
});

test("IDOR-3: /api/customers/:id/note — other salon 404, receptionist 403, stylist without that customer 403", async () => {
  const before = (await pool.query("SELECT style_note FROM customers WHERE id='C2'")).rows[0].style_note;
  const d0 = await denied();
  assert.equal((await put((await signIn(EMAIL.XO)).agent, "/api/customers/C2/note", { text: "hijack" })).status, 404);
  assert.equal((await put((await signIn(EMAIL.BMN)).agent, "/api/customers/X-C1/note", { text: "hijack" })).status, 404);
  assert.equal((await put((await signIn(EMAIL.RC)).agent, "/api/customers/C2/note", { text: "hijack" })).status, 403);
  assert.equal((await put((await signIn("st5@demo-salon.example")).agent, "/api/customers/C2/note", { text: "hijack" })).status, 403);
  assert.equal((await pool.query("SELECT style_note FROM customers WHERE id='C2'")).rows[0].style_note, before);
  assert.equal(await denied(), d0 + 4);
  // and the allowed case still works: ST1 has C2 on the schedule
  assert.equal((await put((await signIn(EMAIL.ST1)).agent, "/api/customers/C2/note", { text: "Prefers a short fringe" })).status, 200);
});

test("IDOR-4: /api/closures/:id/withdraw — other salon 404, other branch 403, desk/stylist 403", async () => {
  await pool.query("INSERT INTO branch_closures (id, org_id, branch_id, name, start_date, end_date) VALUES ('CLX','other','xmain','Other test closure','2026-12-10','2026-12-10')");
  assert.equal((await post((await signIn(EMAIL.XO)).agent, "/api/closures/CL1/withdraw")).status, 404);
  assert.equal((await post((await signIn(EMAIL.O1)).agent, "/api/closures/CLX/withdraw")).status, 404);
  assert.equal((await post((await signIn(EMAIL.BME)).agent, "/api/closures/CL1/withdraw")).status, 403);
  assert.equal((await post((await signIn(EMAIL.RC)).agent, "/api/closures/CL1/withdraw")).status, 403);
  assert.equal((await post((await signIn(EMAIL.ST1)).agent, "/api/closures/CL1/withdraw")).status, 403);
  const w = (await pool.query("SELECT id, withdrawn_at FROM branch_closures WHERE id IN ('CL1','CLX') ORDER BY id")).rows;
  assert.ok(w.every((r) => r.withdrawn_at === null));
});

test("IDOR-5: /api/absences/:id/withdraw — other salon 404, BM of another branch 403, desk 403", async () => {
  const id = (await pool.query("SELECT id FROM staff_absences WHERE staff_id='ST1' LIMIT 1")).rows[0].id;
  assert.equal((await post((await signIn(EMAIL.XO)).agent, `/api/absences/${id}/withdraw`)).status, 404);
  assert.equal((await post((await signIn(EMAIL.BME)).agent, `/api/absences/${id}/withdraw`)).status, 403);
  assert.equal((await post((await signIn(EMAIL.RC)).agent, `/api/absences/${id}/withdraw`)).status, 403);
  assert.equal((await post((await signIn(EMAIL.ST1)).agent, `/api/absences/${id}/withdraw`)).status, 403);
  assert.equal((await pool.query("SELECT withdrawn_at FROM staff_absences WHERE id=$1", [id])).rows[0].withdrawn_at, null);
  // creating one for another salon's stylist is refused too
  assert.equal((await post((await signIn(EMAIL.XO)).agent, "/api/absences", { stylist_id: "ST1", start_date: "2026-12-10", end_date: "2026-12-10", reason: "x" })).status, 404);
});

test("IDOR-6: branches, closures, services and bookings with ids from elsewhere", async () => {
  const x = (await signIn(EMAIL.XO)).agent;
  const bmn = (await signIn(EMAIL.BMN)).agent;
  const o1 = (await signIn(EMAIL.O1)).agent;
  const closure = { name: "Test", start_date: "2026-12-10", end_date: "2026-12-10" };
  assert.equal((await post(x, "/api/branches/central/closures", closure)).status, 404);
  assert.equal((await post(bmn, "/api/branches/central/closures", closure)).status, 403);
  assert.equal((await put(x, "/api/services/haircut", { bookable_on_whatsapp: false })).status, 404);
  assert.equal((await put(bmn, "/api/services/haircut", { bookable_on_whatsapp: false })).status, 403);
  const booking = { branch_id: "central", stylist_id: "ST1", customer_id: "C1", service_id: "haircut", local_date: "2026-12-02", local_time: "16:00" };
  assert.equal((await post(x, "/api/appointments", booking)).status, 404);                               // other salon's branch
  assert.equal((await post(o1, "/api/appointments", { ...booking, customer_id: "X-C1" })).status, 404);  // other salon's customer
  assert.equal((await post(o1, "/api/appointments", { ...booking, service_id: "x-haircut" })).status, 404);
  assert.equal((await post(bmn, "/api/appointments", booking)).status, 403);                             // own salon, other branch
  assert.equal((await x.get("/api/branches/central")).status, 404);
});

// ---------- what each role may see ----------

test("SEC-12: stylists never receive phone numbers, emails or prices", async () => {
  for (const email of [EMAIL.ST1, EMAIL.ST2, "st5@demo-salon.example"]) {
    const b = (await (await signIn(email)).agent.get("/api/bootstrap")).body;
    assert.ok(b.customers.every((c) => c.phone === null), email);
    assert.ok(b.services.every((s) => s.price === undefined), email);
    assert.ok(b.appointments.every((a) => a.price === undefined), email);
    assert.ok(b.users.every((u) => u.email === undefined), email);
    assert.doesNotMatch(JSON.stringify(b.customers), /\+91/);
  }
});

test("SEC-13: a receptionist with no branches gets no customer phone numbers", async () => {
  const b = (await (await signIn(EMAIL.RE)).agent.get("/api/bootstrap")).body;
  assert.equal(b.customers.filter((c) => c.phone).length, 0);
});

test("SEC-14: stylists don't see other stylists' absence reasons", async () => {
  const b = (await (await signIn("st5@demo-salon.example")).agent.get("/api/bootstrap")).body;
  assert.ok(b.absences.every((a) => a.stylist === "ST5" || a.reason === undefined));
});

// ---------- customer lookup rate limit (architecture §2, API §1) ----------

test("RATE-1: 30 customer lookups per staff user per 10 minutes, then 429; others unaffected; stylists not counted", async () => {
  const { agent } = await signIn(EMAIL.RC);
  const codes = [];
  for (let i = 0; i < LOOKUP_LIMIT; i++) codes.push((await post(agent, "/api/customers", { display_name: "Test", phone: "123", gender: "men" })).status);
  assert.ok(codes.every((c) => c === 400), codes.join(","));   // invalid phone: counted anyway
  const over = await post(agent, "/api/customers", { display_name: "Test", phone: "90000 00999", gender: "men" });
  assert.equal(over.status, 429);
  assert.equal(over.body.error, "429");
  assert.equal((await post(agent, "/api/customers/lookup", { phone: "90000 00001" })).status, 429);
  assert.equal((await pool.query("SELECT count(*)::int n FROM customers WHERE phone_e164='+919000000999'")).rows[0].n, 0);
  // another staff user still works
  assert.equal((await post((await signIn(EMAIL.BMC)).agent, "/api/customers", { display_name: "Test", phone: "123", gender: "men" })).status, 400);
  // the note route under /api/customers is not counted
  assert.equal((await put(agent, "/api/customers/C1/note", { text: "x" })).status, 403);
  // stylists are refused by the route (403) and never fill the table
  const st = (await signIn(EMAIL.ST1)).agent;
  for (let i = 0; i < 3; i++) assert.equal((await post(st, "/api/customers", { display_name: "T", phone: "123", gender: "men" })).status, 403);
  const n = (await pool.query("SELECT count(*)::int n FROM login_attempts WHERE kind='customer_lookup' AND email_lower=$1", [EMAIL.ST1])).rows[0].n;
  assert.equal(n, 0);
});

test("RATE-2: parallel lookups cannot slip past the limit (written first, then counted)", async () => {
  const { agent } = await signIn("bm.west@demo-salon.example");
  const res = await Promise.all(Array.from({ length: 45 }, () => post(agent, "/api/customers", { display_name: "T", phone: "123", gender: "men" })));
  const passed = res.filter((r) => r.status !== 429).length;
  assert.ok(passed <= LOOKUP_LIMIT, `passed ${passed}`);
  assert.ok(res.some((r) => r.status === 429));
});

// ---------- seed/reset allow-list and secrets ----------

test("SEC-15: seed/reset only touch allow-listed databases", () => {
  for (const ok of ["salon_dev", "salon_test", "salon_demo", "salon_test_security"]) assert.ok(isAllowed(ok), ok);
  for (const bad of ["postgres", "salon_prod", "salon", "SALON_TEST", "salon_test_", "salon_test_x\"; DROP DATABASE postgres; --", "salon_test_security2", " salon_test"])
    assert.ok(!isAllowed(bad), bad);
});

test("SEC-16: outside tests the server refuses to start without SESSION_SECRET", () => {
  const r = spawnSync(process.execPath, ["-e", "import('./src/config.js').then(()=>console.log('STARTED'))"], {
    cwd: ROOT, encoding: "utf8",
    env: { ...process.env, NODE_ENV: "production", SESSION_SECRET: "", DATABASE_URL: "postgres://u:p@localhost:5432/salon_dev" },
  });
  assert.doesNotMatch(r.stdout, /STARTED/);
  assert.match(r.stderr, /Missing setting SESSION_SECRET/);
});

test("SEC-17: no .env file is tracked by git", () => {
  const files = execSync("git ls-files", { cwd: ROOT, encoding: "utf8" }).split(/\r?\n/);
  assert.deepEqual(files.filter((f) => /(^|\/)\.env$/.test(f)), []);
});

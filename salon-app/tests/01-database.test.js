// Milestone 2 — database guarantees on the REAL schema (DB-T1…T9 style) and the seed (SEED-1…3).
import { freshDb, pool } from "./helpers.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

before(freshDb);
after(() => pool.end());

const insert = (id, { staff = "ST2", customer = "C2", branch = "north", org = "demo", start, end, block = end, status = "booked" }) =>
  pool.query(
    `INSERT INTO appointments (id, org_id, branch_id, staff_id, customer_id, service_id, start_at, end_at, block_end_at, status, source, created_by, price_at_booking)
     VALUES ($1,$2,$3,$4,$5,'haircut',$6,$7,$8,$9,'front_desk','m-O1',400)`,
    [id, org, branch, staff, customer, start, end, block, status]);
const err = async (p) => { try { await p; return null; } catch (e) { return e; } };

test("SEED-1: seed loads PRD §30 + S-1 rows (28 appointments, 5 Demo branches, branch phones)", async () => {
  const n = (await pool.query("SELECT count(*)::int n FROM appointments")).rows[0].n;
  assert.equal(n, 28);
  const b = (await pool.query("SELECT count(*)::int n, count(DISTINCT phone)::int p FROM branches WHERE org_id='demo'")).rows[0];
  assert.deepEqual(b, { n: 5, p: 5 });
});

test("SEED-2: every phone (customers and branches) is in the fake range", async () => {
  const { rows } = await pool.query("SELECT phone_e164 AS p FROM customers UNION ALL SELECT phone FROM branches");
  assert.ok(rows.every((r) => /^\+919000000\d{3}$/.test(r.p)));
});

test("DB-T1: one stylist, overlapping times -> 23P01 no_stylist_overlap", async () => {
  await insert("t1", { start: "2026-12-02 09:00Z", end: "2026-12-02 09:45Z" });
  const e = await err(insert("t1b", { customer: "C3", start: "2026-12-02 09:30Z", end: "2026-12-02 10:15Z" }));
  assert.equal(e?.code, "23P01"); assert.equal(e?.constraint, "no_stylist_overlap");
});

test("DB-T2: back-to-back is allowed", async () => {
  await insert("t2", { customer: "C3", start: "2026-12-02 09:45Z", end: "2026-12-02 10:30Z" });
});

test("DB-T3/T9: links to another salon's branch or customer are refused (23503)", async () => {
  assert.equal((await err(insert("t3", { branch: "xmain", start: "2026-12-03 06:00Z", end: "2026-12-03 06:45Z" })))?.code, "23503");
  assert.equal((await err(insert("t9", { customer: "X-C1", start: "2026-12-03 07:00Z", end: "2026-12-03 07:45Z" })))?.code, "23503");
});

test("DB-T4: a cancelled booking frees the time", async () => {
  await pool.query("UPDATE appointments SET status='cancelled' WHERE id='t1'");
  await insert("t4", { customer: "C1", start: "2026-12-02 09:00Z", end: "2026-12-02 09:45Z" });
});

test("DB-T6: one customer in two chairs -> 23P01 no_customer_overlap", async () => {
  const e = await err(insert("t6", { staff: "ST1", branch: "central", customer: "C3", start: "2026-12-02 10:00Z", end: "2026-12-02 10:45Z" }));
  assert.equal(e?.code, "23P01"); assert.equal(e?.constraint, "no_customer_overlap");
});

test("DB-T7: a booking that ends before it starts -> 23514", async () => {
  assert.equal((await err(insert("t7", { start: "2026-12-04 10:00Z", end: "2026-12-04 09:00Z" })))?.code, "23514");
});

test("DB-T8: the buffer blocks the stylist, not the customer", async () => {
  await insert("t8", { staff: "ST1", branch: "central", customer: "C2", start: "2026-12-05 06:30Z", end: "2026-12-05 07:15Z", block: "2026-12-05 07:30Z" });
  assert.equal((await err(insert("t8b", { staff: "ST1", branch: "central", customer: "C1", start: "2026-12-05 07:15Z", end: "2026-12-05 08:00Z" })))?.constraint, "no_stylist_overlap");
  await insert("t8c", { staff: "ST2", branch: "central", customer: "C2", start: "2026-12-05 07:15Z", end: "2026-12-05 08:00Z" });
});

test("DB-T5 (automated): two connections book the same stylist time; exactly one wins", async () => {
  const a = await pool.connect(), b = await pool.connect();
  try {
    await a.query("BEGIN"); await b.query("BEGIN");
    await a.query(`INSERT INTO appointments (id, org_id, branch_id, staff_id, customer_id, service_id, start_at, end_at, block_end_at, status, source, created_by, price_at_booking)
                   VALUES ('t5a','demo','central','ST1','C1','haircut','2026-12-06 05:30Z','2026-12-06 06:15Z','2026-12-06 06:15Z','booked','front_desk','m-O1',400)`);
    const pending = b.query(`INSERT INTO appointments (id, org_id, branch_id, staff_id, customer_id, service_id, start_at, end_at, block_end_at, status, source, created_by, price_at_booking)
                   VALUES ('t5b','demo','central','ST1','C2','haircut','2026-12-06 05:30Z','2026-12-06 06:15Z','2026-12-06 06:15Z','booked','front_desk','m-O1',400)`).then(() => null, (e) => e);
    await new Promise((r) => setTimeout(r, 300));      // B is now waiting for A
    await a.query("COMMIT");
    const e = await pending;
    assert.equal(e?.code, "23P01");
    await b.query("ROLLBACK");
  } finally { a.release(); b.release(); }
});

test("SEED-3: the loader refuses databases that are not on the allow-list", async () => {
  const { assertAllowedDatabase } = await import("../src/db/guard.js");
  const fake = { query: async () => ({ rows: [{ db: "prod_devcopy" }] }) };
  await assert.rejects(assertAllowedDatabase(fake), /Refusing/);
});

test("Database timezone is UTC on a brand-new connection (audit M5)", async () => {
  const pg = (await import("pg")).default;
  const c = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
  await c.connect();
  try { assert.equal((await c.query("SHOW timezone")).rows[0].TimeZone, "UTC"); } finally { await c.end(); }
});

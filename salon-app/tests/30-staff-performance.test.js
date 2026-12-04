// Staff performance (developer decision 2026-12-04): GET /api/staff/performance. Owner, General manager, branch
// manager; only bookings at the caller's branches. Numbers are checked against a separate count of the same rows.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const { freshDb, pool, signIn, EMAIL } = await import("./helpers.js");

before(async () => { await freshDb(); });
after(async () => { await pool.end(); });

const as = async (email) => (await signIn(email)).agent;
const FROM = "2026-11-23", TO = "2026-12-06";
const url = (extra = "") => `/api/staff/performance?from=${FROM}&to=${TO}${extra}`;

test("owner: every stylist; numbers match a separate count; no 'revenue'", async () => {
  const r = await (await as(EMAIL.O1)).get(url());
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.doesNotMatch(JSON.stringify(r.body), /revenue/i);
  assert.equal(r.body.note, "Booked value is not money received.");
  const ids = r.body.stylists.map((s) => s.id);
  for (const id of ["ST1", "ST2", "ST3", "ST4", "ST5"]) assert.ok(ids.includes(id), id);

  const rows = (await pool.query(
    `SELECT a.status, a.price_at_booking::float AS price, a.rating, a.is_late, a.cancel_reason, a.start_at, a.end_at, a.customer_id
       FROM appointments a WHERE a.org_id='demo' AND a.staff_id='ST1'
        AND (a.start_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $1 AND $2`, [FROM, TO])).rows;
  const st1 = r.body.stylists.find((s) => s.id === "ST1");
  assert.equal(st1.completed, rows.filter((x) => x.status === "completed").length);
  assert.equal(st1.no_show, rows.filter((x) => x.status === "no_show").length);
  assert.equal(st1.moved, rows.filter((x) => x.status === "rescheduled").length);
  assert.equal(st1.booked_value_not_collected, rows.filter((x) => ["booked", "completed"].includes(x.status)).reduce((n, x) => n + x.price, 0));
  const rated = rows.filter((x) => x.rating != null);
  assert.equal(st1.ratings, rated.length);
  if (rated.length) assert.equal(st1.rating_avg, Math.round((rated.reduce((n, x) => n + x.rating, 0) / rated.length) * 10) / 10);
  const minutes = rows.filter((x) => ["booked", "completed"].includes(x.status)).reduce((n, x) => n + (x.end_at - x.start_at) / 60000, 0);
  assert.equal(st1.booked_minutes, Math.round(minutes));
  // ST1: Tue–Sun 10:00–19:00 at Chrompet = 9 h a day; 14 days hold 12 such days, minus absences/closures in the seed
  const absent = (await pool.query(
    `SELECT count(*)::int n FROM generate_series($1::date, $2::date, interval '1 day') d
      WHERE extract(isodow FROM d) BETWEEN 2 AND 7 AND (
        EXISTS (SELECT 1 FROM staff_absences ab WHERE ab.staff_id='ST1' AND ab.withdrawn_at IS NULL AND d::date BETWEEN ab.start_date AND ab.end_date)
        OR EXISTS (SELECT 1 FROM branch_closures c WHERE c.branch_id='central' AND c.withdrawn_at IS NULL AND d::date BETWEEN c.start_date AND c.end_date))`, [FROM, TO])).rows[0].n;
  assert.equal(st1.shift_minutes, (12 - absent) * 9 * 60);
  assert.equal(st1.busy_pct, st1.shift_minutes ? Math.round((st1.booked_minutes / st1.shift_minutes) * 100) : null);
  assert.ok(st1.returning_customers <= st1.served_customers);
  assert.ok(r.body.branches.length === 5);
  // charts: one entry per day; the days add up to the totals; star counts add up to the number of ratings
  assert.equal(r.body.days.length, 14);
  assert.equal(r.body.days[0].date, FROM); assert.equal(r.body.days.at(-1).date, TO);
  const all = r.body.stylists.reduce((n, s) => n + s.completed, 0);
  assert.equal(r.body.days.reduce((n, d) => n + d.completed, 0), all);
  assert.equal(st1.daily_completed.length, 14);
  assert.equal(st1.daily_completed.reduce((n, x) => n + x, 0), st1.completed);
  assert.equal(st1.stars.reduce((n, x) => n + x, 0), st1.ratings);
  assert.equal(r.body.stars.reduce((n, x) => n + x, 0), r.body.stylists.reduce((n, s) => n + s.ratings, 0));
});

test("branch manager: only their branch's stylists and bookings; a branch filter; GM: their three branches", async () => {
  const bm = await (await as(EMAIL.BMC)).get(url());
  assert.equal(bm.status, 200);
  assert.deepEqual(bm.body.branches.map((b) => b.id), ["central"]);
  const ids = bm.body.stylists.map((s) => s.id);
  assert.ok(ids.includes("ST1") && ids.includes("ST2")); assert.ok(!ids.includes("ST3"));
  // ST2 also works at Anna Nagar: the Chrompet manager's numbers count only Chrompet bookings
  const st2 = bm.body.stylists.find((s) => s.id === "ST2");
  const atCentral = (await pool.query(
    `SELECT count(*)::int n FROM appointments WHERE staff_id='ST2' AND branch_id='central' AND status='completed'
        AND (start_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $1 AND $2`, [FROM, TO])).rows[0].n;
  assert.equal(st2.completed, atCentral);
  assert.deepEqual(st2.branch_ids, ["central"], "other branches are not shown to them");

  // a period with no bookings: every branch still has its id
  const empty = (await (await as(EMAIL.GM)).get("/api/staff/performance?from=2027-06-01&to=2027-06-07")).body;
  assert.deepEqual(empty.branches.map((b) => b.id).sort(), ["east", "south", "west"]);
  assert.ok(empty.branches.every((b) => b.completed === 0));
  const gm = (await (await as(EMAIL.GM)).get(url("&branch_id=east"))).body;
  assert.deepEqual(gm.branches.map((b) => b.id), ["east"]);
  assert.ok(gm.stylists.some((s) => s.id === "ST4"));
});

test("refused: receptionist and stylist 403; another branch 403; another salon's branch 404; bad periods 400", async () => {
  assert.equal((await (await as(EMAIL.RC)).get(url())).status, 403);
  assert.equal((await (await as(EMAIL.ST1)).get(url())).status, 403);
  const bm = await as(EMAIL.BMC);
  assert.equal((await bm.get(url("&branch_id=north"))).status, 403);
  assert.equal((await bm.get(url("&branch_id=xmain"))).status, 404);
  assert.equal((await bm.get("/api/staff/performance?from=2026-12-06&to=2026-11-23")).status, 400);
  assert.equal((await bm.get("/api/staff/performance?from=2026-01-01&to=2026-12-31")).status, 400, "at most 92 days");
  assert.equal((await bm.get("/api/staff/performance?from=x&to=y")).status, 400);
  assert.equal((await bm.get("/api/staff/performance?from=2026-02-30&to=2026-03-02")).status, 400, "not a real date");
});

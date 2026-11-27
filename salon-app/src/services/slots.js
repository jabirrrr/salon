// Desk slot search (PRD §9.5, API contracts §2.4) — today's scope: the front desk only, own branches only.
// Every slot returned has passed checkBooking() (src/services/booking.js) at the moment the list was made
// (PRD §9.5 rule 5): ONE rules implementation, no copy here. This file only proposes candidate times.
// Not today (decision SCH-1): slot tokens, area preference, the WhatsApp door's 5-slot / 2-per-stylist limits.
import { z } from "zod";
import { pool } from "../db/pool.js";
import { fail, forbidden, notFound } from "../lib/errors.js";
import { addMinutes, isoWeekday, localToDate, minutesOf, hhmm, toHHMM, toLocal, TZ } from "../lib/time.js";
import { now } from "./clock.js";
import { checkBooking, parse } from "./booking.js";
import { requireBranch, logDenied, isDesk } from "./context.js";

export const MAX_SLOTS = 20;
export const slotQuerySchema = z.object({
  service_id: z.string().min(1).max(100),
  branch_id: z.string().min(1).max(100).optional(),
  stylist_id: z.string().min(1).max(100).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
}).strict();

const mapUrl = (address) => `https://www.openstreetmap.org/search?query=${encodeURIComponent(address)}`;

/**
 * Returns up to 20 free starts: [{ branch:{id,name}, stylist:{id,label}, start, end, address, map_url }]
 * start/end are branch-local "YYYY-MM-DDTHH:mm". Ordered by start, then branch name, then stylist label.
 * Per stylist the list is back-to-back (§9.5 rule 1): the earliest free start, then the next free start at or after
 * the end of the previous one. No customer, phone or price is ever returned (free/busy only, D6, AC-08).
 */
export async function searchSlots(ctx, req, query, { notBefore } = {}) {   // notBefore: the WhatsApp door's minimum notice
  if (!isDesk(ctx)) { await logDenied(ctx, req, 403); throw forbidden(); }
  const q = parse(slotQuerySchema, query);

  const branches = q.branch_id
    ? [await requireBranch(ctx, req, q.branch_id)]                                 // other salon → 404, not mine → 403
    : (await pool.query("SELECT * FROM branches WHERE org_id=$1 AND archived_at IS NULL AND id = ANY($2)",
        [ctx.orgId, [...ctx.branchIds]])).rows;
  // service: same scoped load as checkBooking; missing / other salon → 404; switched off → SERVICE_INACTIVE (SVC-1)
  const svc = (await pool.query("SELECT * FROM services WHERE id=$1 AND org_id=$2", [q.service_id, ctx.orgId])).rows[0];
  if (!svc) { await logDenied(ctx, req, 404); throw notFound(); }
  if (!svc.active) throw fail("SERVICE_INACTIVE");
  // BM-2: only branches that offer this service (a branch's own service, or salon-wide and not switched off there)
  const offOrOther = new Set((await pool.query("SELECT branch_id FROM branch_services_off WHERE org_id=$1 AND service_id=$2",
    [ctx.orgId, svc.id])).rows.map((r) => r.branch_id));
  for (let i = branches.length - 1; i >= 0; i--)
    if (offOrOther.has(branches[i].id) || (svc.branch_id && svc.branch_id !== branches[i].id)) branches.splice(i, 1);
  if (!branches.length) return [];

  const today = toLocal(now(), branches[0].timezone ?? TZ).date;
  const date = q.date ?? today;
  if (date < today) return [];
  const weekday = isoWeekday(date);

  // Candidate times (rule 1): 15-minute grid inside the stylist's shift at that branch and the branch hours.
  const shifts = (await pool.query(
    `SELECT sh.staff_id, sh.branch_id, sh.start_time, sh.end_time, st.display_name, h.open_time, h.close_time
       FROM shifts sh
       JOIN staff st ON st.id = sh.staff_id AND st.org_id = sh.org_id
       JOIN memberships m ON m.id = st.membership_id AND m.org_id = st.org_id AND m.active
       JOIN branch_hours h ON h.branch_id = sh.branch_id AND h.org_id = sh.org_id AND h.weekday = sh.weekday
      WHERE sh.org_id = $1 AND sh.weekday = $2 AND sh.branch_id = ANY($3) AND ($4::text IS NULL OR sh.staff_id = $4)
        -- SWAP-1: skip stylists with a services list that leaves this service out (no list = every service)
        AND (NOT EXISTS (SELECT 1 FROM staff_services ss WHERE ss.org_id = sh.org_id AND ss.staff_id = sh.staff_id)
             OR EXISTS (SELECT 1 FROM staff_services ss WHERE ss.org_id = sh.org_id AND ss.staff_id = sh.staff_id AND ss.service_id = $5))`,
    [ctx.orgId, weekday, branches.map((b) => b.id), q.stylist_id ?? null, svc.id])).rows;
  const byId = Object.fromEntries(branches.map((b) => [b.id, b]));
  const candidates = [];
  for (const sh of shifts) {
    const from = Math.max(minutesOf(hhmm(sh.start_time)), minutesOf(hhmm(sh.open_time)));
    const to = Math.min(minutesOf(hhmm(sh.end_time)), minutesOf(hhmm(sh.close_time)));
    for (let m = Math.ceil(from / 15) * 15; m + svc.duration_minutes <= to; m += 15) {
      const b = byId[sh.branch_id];
      const start = localToDate(date, toHHMM(m), b.timezone);
      if (!start || start < (notBefore && notBefore > now() ? notBefore : now())) continue;
      candidates.push({ b, staffId: sh.staff_id, label: sh.display_name, minute: m, start });
    }
  }
  candidates.sort((x, y) => x.start - y.start || x.b.name.localeCompare(y.b.name) || x.label.localeCompare(y.label));

  if (!candidates.length) return [];

  // Speed (the database is on Neon, ~140 ms per query): three reads of the day rule out times that are certainly busy,
  // so checkBooking runs only on the few times we will offer. This is a filter, NOT the rules: a time is offered
  // only if checkBooking accepts it below.
  const staffIds = [...new Set(candidates.map((k) => k.staffId))];
  const dayStart = localToDate(date, "00:00", branches[0].timezone ?? TZ), dayEnd = addMinutes(dayStart, 24 * 60);
  const [busy, closed, absent, breaks] = await Promise.all([
    pool.query(`SELECT staff_id, start_at, block_end_at FROM appointments WHERE org_id=$1 AND staff_id = ANY($2)
                  AND status IN ('booked','completed') AND tstzrange(start_at, block_end_at, '[)') && tstzrange($3, $4, '[)')`,
      [ctx.orgId, staffIds, dayStart, dayEnd]).then((x) => x.rows),
    pool.query(`SELECT DISTINCT branch_id FROM branch_closures WHERE org_id=$1 AND branch_id = ANY($2) AND withdrawn_at IS NULL
                  AND $3::date BETWEEN start_date AND end_date`, [ctx.orgId, branches.map((b) => b.id), date]).then((x) => new Set(x.rows.map((r) => r.branch_id))),
    pool.query(`SELECT DISTINCT staff_id FROM staff_absences WHERE org_id=$1 AND staff_id = ANY($2) AND withdrawn_at IS NULL
                  AND $3::date BETWEEN start_date AND end_date`, [ctx.orgId, staffIds, date]).then((x) => new Set(x.rows.map((r) => r.staff_id))),
    pool.query(`SELECT staff_id, start_at, end_at FROM staff_breaks WHERE org_id=$1 AND staff_id = ANY($2) AND withdrawn_at IS NULL
                  AND tstzrange(start_at, end_at, '[)') && tstzrange($3, $4, '[)')`, [ctx.orgId, staffIds, dayStart, dayEnd]).then((x) => x.rows),
  ]);
  const blockMs = (svc.duration_minutes + svc.buffer_minutes) * 60000;
  const durMs = svc.duration_minutes * 60000;
  const isBusy = (k) => busy.some((a) => a.staff_id === k.staffId && a.start_at < new Date(k.start.getTime() + blockMs) && k.start < a.block_end_at)
    || breaks.some((b) => b.staff_id === k.staffId && b.start_at < new Date(k.start.getTime() + durMs) && k.start < b.end_at);

  // Back-to-back per stylist (rule 1): the earliest free start, then the next free start at or after its end.
  const picks = [];
  const nextFree = new Map();
  for (const k of candidates) {
    if (picks.length >= MAX_SLOTS) break;
    const key = `${k.b.id}|${k.staffId}`;
    if (closed.has(k.b.id) || absent.has(k.staffId) || k.minute < (nextFree.get(key) ?? 0) || isBusy(k)) continue;
    nextFree.set(key, k.minute + svc.duration_minutes);
    picks.push(k);
  }

  // Rule 5: every offered time passes the ONE rules implementation right now (5 at a time, one connection each).
  const RULE_REFUSALS = ["STAFF_CONFLICT", "STAFF_ON_BREAK","BRANCH_CLOSED", "OUTSIDE_BRANCH_HOURS", "STAFF_ABSENT", "STAFF_NOT_ON_SHIFT_AT_BRANCH", "START_IN_PAST"];
  const confirm = async (k) => {
    const c = await pool.connect();
    try {
      const input = { branch_id: k.b.id, stylist_id: k.staffId, service_id: svc.id, local_date: date, local_time: toHHMM(k.minute) };
      const ok = await checkBooking(c, ctx, req, input, { withCustomer: false, loaded: { branch: k.b, svc, stylist: { id: k.staffId } } });
      const end = toLocal(addMinutes(ok.start, svc.duration_minutes), k.b.timezone);
      return {
        branch: { id: k.b.id, name: k.b.name },
        stylist: { id: k.staffId, label: k.label },
        start: `${date}T${toHHMM(k.minute)}`,
        end: `${end.date}T${end.time}`,
        address: k.b.address,
        map_url: mapUrl(k.b.address),
      };
    } catch (e) {
      if (RULE_REFUSALS.includes(e.name)) return null;     // taken or changed since the read above: not offered
      throw e;
    } finally {
      c.release();
    }
  };
  const results = await Promise.all(picks.map(confirm));   // the pool (max 5) queues the rest
  return results.filter(Boolean);
}

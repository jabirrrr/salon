// Desk slot search (PRD §9.5, API contracts §2.4) — today's scope: the front desk only, own branches only.
// Every slot returned has passed checkBooking() (src/services/booking.js) at the moment the list was made
// (PRD §9.5 rule 5): ONE rules implementation, no copy here. This file only proposes candidate times.
// Not today (decision SCH-1): slot tokens, area preference, the WhatsApp door's 5-slot / 2-per-stylist limits.
import { z } from "zod";
import { pool } from "../db/pool.js";
import { forbidden, notFound } from "../lib/errors.js";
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
export async function searchSlots(ctx, req, query) {
  if (!isDesk(ctx)) { await logDenied(ctx, req, 403); throw forbidden(); }
  const q = parse(slotQuerySchema, query);

  const branches = q.branch_id
    ? [await requireBranch(ctx, req, q.branch_id)]                                 // other salon → 404, not mine → 403
    : (await pool.query("SELECT * FROM branches WHERE org_id=$1 AND archived_at IS NULL AND id = ANY($2)",
        [ctx.orgId, [...ctx.branchIds]])).rows;
  // service: same scoped load as checkBooking; missing / inactive / other salon → 404
  const svc = (await pool.query("SELECT * FROM services WHERE id=$1 AND org_id=$2 AND active", [q.service_id, ctx.orgId])).rows[0];
  if (!svc) { await logDenied(ctx, req, 404); throw notFound(); }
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
      WHERE sh.org_id = $1 AND sh.weekday = $2 AND sh.branch_id = ANY($3) AND ($4::text IS NULL OR sh.staff_id = $4)`,
    [ctx.orgId, weekday, branches.map((b) => b.id), q.stylist_id ?? null])).rows;
  const byId = Object.fromEntries(branches.map((b) => [b.id, b]));
  const candidates = [];
  for (const sh of shifts) {
    const from = Math.max(minutesOf(hhmm(sh.start_time)), minutesOf(hhmm(sh.open_time)));
    const to = Math.min(minutesOf(hhmm(sh.end_time)), minutesOf(hhmm(sh.close_time)));
    for (let m = Math.ceil(from / 15) * 15; m + svc.duration_minutes <= to; m += 15) {
      const b = byId[sh.branch_id];
      const start = localToDate(date, toHHMM(m), b.timezone);
      if (!start || start < now()) continue;
      candidates.push({ b, staffId: sh.staff_id, label: sh.display_name, minute: m, start });
    }
  }
  candidates.sort((x, y) => x.start - y.start || x.b.name.localeCompare(y.b.name) || x.label.localeCompare(y.label));

  // Every proposed slot goes through the one rules implementation (rule 5). Whole-day refusals skip the rest of that day.
  const out = [];
  const nextFree = new Map();            // `${branch}|${stylist}` → earliest minute for the next back-to-back slot
  const deadDay = new Set();             // branch closed, or stylist absent
  const c = await pool.connect();
  try {
    for (const k of candidates) {
      if (out.length >= MAX_SLOTS) break;
      const key = `${k.b.id}|${k.staffId}`;
      if (deadDay.has(k.b.id) || deadDay.has(`staff:${k.staffId}`) || k.minute < (nextFree.get(key) ?? 0)) continue;
      const input = { branch_id: k.b.id, stylist_id: k.staffId, service_id: svc.id, local_date: date, local_time: toHHMM(k.minute) };
      try {
        const ok = await checkBooking(c, ctx, req, input, { withCustomer: false, loaded: { branch: k.b, svc } });
        nextFree.set(key, k.minute + svc.duration_minutes);
        out.push({
          branch: { id: k.b.id, name: k.b.name },
          stylist: { id: k.staffId, label: k.label },
          start: `${date}T${toHHMM(k.minute)}`,
          end: (({ date: d, time }) => `${d}T${time}`)(toLocal(addMinutes(ok.start, svc.duration_minutes), k.b.timezone)),
          address: k.b.address,
          map_url: mapUrl(k.b.address),
        });
      } catch (e) {
        if (e.name === "BRANCH_CLOSED") deadDay.add(k.b.id);
        else if (e.name === "STAFF_ABSENT") deadDay.add(`staff:${k.staffId}`);
        else if (!["STAFF_CONFLICT", "OUTSIDE_BRANCH_HOURS", "STAFF_NOT_ON_SHIFT_AT_BRANCH", "START_IN_PAST"].includes(e.name)) throw e;
      }
    }
  } finally {
    c.release();
  }
  return out;
}

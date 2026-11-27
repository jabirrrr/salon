// Booking rules for the prototype — a copy in the browser of PRD §9.2 so the screens behave
// realistically. In the real app these checks live ONLY on the server (bookability.js) and the
// database constraint is the final guarantee; this file is for the clickable prototype only.
import { NOW } from "../data/seed.js";
import { addDays, isoDay, stamp, stampIso, toHHMM, toMin } from "./time.js";

export const ACTIVE = ["booked", "completed"];

export const ERRORS = {
  SERVICE_INACTIVE: { http: 422, staff: "This service is switched off and can't be booked any more." },
  FORBIDDEN: { http: 403, staff: "You don't have access to this branch." },
  START_IN_PAST: { http: 422, staff: "That time has already passed." },
  OUTSIDE_BOOKING_WINDOW: { http: 422, staff: "WhatsApp bookings need 30 minutes' notice and must be within 14 days." },
  SERVICE_NOT_ON_WHATSAPP: { http: 422, staff: "This service can only be booked at the front desk." },
  BRANCH_CLOSED: { http: 422, staff: "The branch is closed on that day." },
  OUTSIDE_BRANCH_HOURS: { http: 422, staff: "The appointment would run outside the branch's opening hours." },
  STAFF_ABSENT: { http: 422, staff: "The stylist is absent that day." },
  STAFF_NOT_ON_SHIFT_AT_BRANCH: { http: 422, staff: "The stylist is not on shift at this branch for the whole appointment." },
  STAFF_CONFLICT: { http: 409, staff: "The stylist already has a booking at that time." },
  CUSTOMER_CONFLICT: { http: 409, staff: "This customer already has a booking at that time." },
  INVALID_STATE_TRANSITION: { http: 409, staff: "This booking can't be changed any more." },
  CANCEL_AFTER_START: { http: 422, staff: "The appointment has already started, so it can't be cancelled." },
  TOO_EARLY_FOR_NO_SHOW: { http: 422, staff: "You can mark a no-show only after the start time." },
  TOO_EARLY_TO_COMPLETE: { http: 422, staff: "You can mark it completed only after it ends." },
  MOVE_AFTER_START: { http: 422, staff: "The appointment has already started, so it can't be moved." },
  DUPLICATE_PHONE: { http: 409, staff: "A customer with this phone number already exists." },
  // BRK-1 (stylist breaks)
  STAFF_ON_BREAK: { http: 409, staff: "The stylist is on a break at that time." },
  // SWAP-1 (which services a stylist does)
  STYLIST_CANNOT_DO_SERVICE: { http: 422, staff: "That stylist doesn't do this service." },
  // BM-2 (a branch's own services; salon-wide services switched off at one branch)
  SERVICE_NOT_AT_BRANCH: { http: 422, staff: "This service isn't offered at this branch." },
  BREAK_OVERLAP: { http: 409, staff: "You already have a break at that time." },
};

// Breaks (decision BRK-1): a time block a stylist reports in advance. 90 minutes a day is a flag, not a block.
export const BREAK_LIMIT_MINUTES = 90;
export const BREAK_LENGTHS = [15, 30, 45, 60, 90, 120];
const breaksOf = (db) => db.breaks ?? [];
/** The stylist's break that overlaps [s, e) minutes on that date (any branch: a break belongs to the stylist). */
export const breakOverlapping = (db, stylist, date, s, e) =>
  breaksOf(db).find((b) => b.stylist === stylist && b.date === date && toMin(b.start) < e && s < toMin(b.start) + b.minutes);
export const breaksOn = (db, stylist, date) =>
  breaksOf(db).filter((b) => b.stylist === stylist && b.date === date).sort((a, b) => toMin(a.start) - toMin(b.start));
export const breakMinutesOn = (db, stylist, date) => breaksOn(db, stylist, date).reduce((t, b) => t + b.minutes, 0);
export const breakEnd = (b) => toHHMM(toMin(b.start) + b.minutes);

// "Now" for the rules. Starts at the seed's prototype clock (npm run check uses that); the store sets
// it to the server's clock from GET /api/bootstrap, so screens grey out the same times the server refuses.
let CLOCK = { date: NOW.date, time: NOW.time };
export const setRuleClock = (now) => { if (now?.date && now?.time) CLOCK = { date: now.date, time: now.time }; };
export const ruleNow = () => CLOCK;
export const nowStamp = () => stamp(CLOCK.date, CLOCK.time);

export const service = (db, id) => db.services.find((s) => s.id === id);
export const branch = (db, id) => db.branches.find((b) => b.id === id);
export const customer = (db, id) => db.customers.find((c) => c.id === id);
// A booking keeps the end time it was made with (the server stores it), so editing a service never moves it.
export const endOf = (db, appt) => appt.end ?? toHHMM(toMin(appt.start) + service(db, appt.service).minutes);
// An existing booking blocks the chair until its stored block end, or its end plus the service buffer.
export const apptMinutes = (db, appt) => toMin(endOf(db, appt)) - toMin(appt.start);
const apptBlockEnd = (db, x) => (x.blockEnd ? toMin(x.blockEnd) : toMin(endOf(db, x)) + (service(db, x.service)?.buffer ?? 0));
const blockEnd = (db, svcId, start) => {
  const s = service(db, svcId);
  return toMin(start) + s.minutes + s.buffer;
};

export const closureOn = (db, branchId, date) =>
  db.closures.find((c) => c.branch === branchId && c.from <= date && date <= c.to);
export const hoursOn = (db, branchId, date) => branch(db, branchId)?.hours[isoDay(date)] ?? null;
export const absenceOn = (db, stylist, date) => db.absences.find((x) => x.stylist === stylist && x.date === date);
export const shiftOn = (db, stylist, branchId, date) =>
  db.shifts.find((s) => s.stylist === stylist && s.branch === branchId && s.day === isoDay(date));

export const canAccess = (user, branchId) => user.branches === "all" || user.branches.includes(branchId);

/**
 * The ordered checks of PRD §9.2 (first failure wins, nothing is saved).
 * req: { org, branch, stylist, service, date, start, customer, door: "desk"|"whatsapp", excludeId }
 */
/** SWAP-1: a stylist with no list can do every service; with a list, only those. Same rule as the server. */
export const canDo = (db, stylist, service) => {
  const mine = (db.staffServices ?? []).filter((x) => x.stylist === stylist);
  return !mine.length || mine.some((x) => x.service === service);
};

/** BM-2: a service is offered at a branch if it is salon-wide (and not switched off there) or that branch's own. */
export const offeredAt = (db, svc, branchId) =>
  !!svc && (svc.branch ? svc.branch === branchId : !(db.servicesOff ?? []).some((x) => x.branch === branchId && x.service === svc.id));

export function checkBooking(db, user, req) {
  const b = branch(db, req.branch);
  const svc = service(db, req.service);
  if (!b || b.org !== req.org || !svc || svc.org !== req.org) return { ok: false, code: "NOT_FOUND" };
  // SVC-1: a switched-off service takes no NEW bookings; moving an existing booking keeps its service (as the server).
  if (svc.active === false && !req.excludeId) return { ok: false, code: "SERVICE_INACTIVE" };
  if (!offeredAt(db, svc, req.branch) && !req.excludeId) return { ok: false, code: "SERVICE_NOT_AT_BRANCH" };
  // 1. caller may book here
  if (user && !canAccess(user, req.branch)) return { ok: false, code: "FORBIDDEN" };
  // 2. not in the past; WhatsApp notice and horizon
  const start = stamp(req.date, req.start);
  const now = nowStamp();
  if (start < now) return { ok: false, code: "START_IN_PAST" };
  if (req.door === "whatsapp") {
    const org = db.orgs.find((o) => o.id === req.org);
    if (start < now + org.minNoticeMinutes || start > now + org.horizonDays * 1440)
      return { ok: false, code: "OUTSIDE_BOOKING_WINDOW" };
    // 2a.
    if (!svc.whatsapp) return { ok: false, code: "SERVICE_NOT_ON_WHATSAPP" };
  }
  // 3. branch not closed
  if (closureOn(db, req.branch, req.date)) return { ok: false, code: "BRANCH_CLOSED" };
  // 4. whole appointment inside branch hours
  const s = toMin(req.start);
  const e = s + svc.minutes;
  const be = blockEnd(db, req.service, req.start);
  const hours = hoursOn(db, req.branch, req.date);
  if (!hours) return { ok: false, code: "BRANCH_CLOSED" };
  if (s < toMin(hours.open) || e > toMin(hours.close)) return { ok: false, code: "OUTSIDE_BRANCH_HOURS" };
  // 5. stylist not absent
  if (absenceOn(db, req.stylist, req.date)) return { ok: false, code: "STAFF_ABSENT" };
  // 6. whole appointment inside the stylist's shift at THIS branch
  const sh = shiftOn(db, req.stylist, req.branch, req.date);
  if (!sh || s < toMin(sh.start) || e > toMin(sh.end)) return { ok: false, code: "STAFF_NOT_ON_SHIFT_AT_BRANCH" };
  if (!canDo(db, req.stylist, req.service)) return { ok: false, code: "STYLIST_CANNOT_DO_SERVICE" };
  // 6a. not on a break (BRK-1; same position as the server: after shift, before stylist overlap)
  if (breakOverlapping(db, req.stylist, req.date, s, be)) return { ok: false, code: "STAFF_ON_BREAK" };
  // 7. no overlapping active booking for this stylist at ANY branch
  const overlaps = (x) => {
    const xs = toMin(x.start);
    const xe = apptBlockEnd(db, x);
    return x.date === req.date && ACTIVE.includes(x.state) && x.id !== req.excludeId && xs < be && s < xe;
  };
  if (db.appointments.some((x) => x.stylist === req.stylist && overlaps(x))) return { ok: false, code: "STAFF_CONFLICT" };
  // OQ-19 (proposed): one customer cannot be in two chairs at once
  if (req.customer && db.appointments.some((x) => x.customer === req.customer && overlaps(x)))
    return { ok: false, code: "CUSTOMER_CONFLICT" };
  return { ok: true };
}

/** Stylists that could ever work at a branch (have a shift there). */
export const stylistsAt = (db, branchId) =>
  [...new Set(db.shifts.filter((s) => s.branch === branchId).map((s) => s.stylist))].filter(
    (id) => db.users.find((u) => u.id === id)?.active !== false
  );

/**
 * WhatsApp suggestions, PRD §9.5 rules 1–3 (audit U4):
 *  1. per stylist: the earliest free start on the 15-minute grid, then that start + the service
 *     duration (back-to-back) — at most 2 per stylist;
 *  2. the preferred branch is "full" when it has no free start within the next 2 hours (OQ-17);
 *  3. order: preferred first if not full; if full: other branches with the same area name, then all
 *     other branches (by start time, then branch name), then the preferred branch's later slots.
 *     At most 5 in total. If nothing is free today at any branch, the next day is used, and so on.
 * preferred = branch id, or null for "any area".
 */
export function suggestSlots(db, { org, preferred = null, service: svcId, customer, door = "whatsapp", maxDays = 14 }) {
  const svc = service(db, svcId);
  if (!svc || svc.active === false) return [];
  const orgBranches = db.branches.filter((b) => b.org === org);
  const now = nowStamp();
  for (let d = 0; d < maxDays; d++) {
    const date = addDays(CLOCK.date, d);
    const found = [];
    for (const b of orgBranches) {
      const hours = hoursOn(db, b.id, date);
      if (!hours) continue;
      for (const st of stylistsAt(db, b.id)) {
        const base = { org, branch: b.id, stylist: st, service: svcId, customer, door, date };
        let first = null;
        for (let m = toMin(hours.open); m < toMin(hours.close); m += 15) {
          if (checkBooking(db, null, { ...base, start: toHHMM(m) }).ok) { first = m; break; }
        }
        if (first == null) continue;
        found.push({ ...base, start: toHHMM(first) });
        const second = first + svc.minutes;
        if (checkBooking(db, null, { ...base, start: toHHMM(second) }).ok) found.push({ ...base, start: toHHMM(second) });
      }
    }
    if (!found.length) continue; // nothing at any branch this day → next day
    const name = (x) => branch(db, x.branch).name;
    const byTime = (a, b) => stamp(a.date, a.start) - stamp(b.date, b.start) || name(a).localeCompare(name(b));
    const at = (x) => stamp(x.date, x.start);
    if (!preferred) return found.sort(byTime).slice(0, 5);
    const pref = found.filter((x) => x.branch === preferred).sort(byTime);
    const others = found.filter((x) => x.branch !== preferred);
    const full = !pref.some((x) => at(x) - now <= 120);
    if (!full) return [...pref, ...others.sort(byTime)].slice(0, 5);
    const area = branch(db, preferred).area;
    const sameArea = others.filter((x) => branch(db, x.branch).area === area).sort(byTime);
    const rest = others.filter((x) => branch(db, x.branch).area !== area).sort(byTime);
    return [...sameArea, ...rest, ...pref].slice(0, 5);
  }
  return [];
}

/** Next free start times at given branches (front-desk helper), 15-minute steps. */
export function findSlots(db, user, { org, branches, service: svcId, customer, door = "desk", fromDate = CLOCK.date, days = 7, limit = 6, stylist }) {
  const out = [];
  if (service(db, svcId)?.active === false) return out; // switched off: nothing to offer
  for (let d = 0; d < days && out.length < limit; d++) {
    const date = addDays(fromDate, d);
    for (const bId of branches) {
      const hours = hoursOn(db, bId, date);
      if (!hours) continue;
      const stylists = stylist ? [stylist] : stylistsAt(db, bId);
      for (let m = toMin(hours.open); m < toMin(hours.close) && out.length < limit * 4; m += 15) {
        for (const st of stylists) {
          const req = { org, branch: bId, stylist: st, service: svcId, date, start: toHHMM(m), customer, door };
          if (checkBooking(db, user, req).ok) {
            out.push(req);
            break; // one stylist per time is enough for a suggestion
          }
        }
      }
    }
  }
  return out
    .sort((x, y) => stamp(x.date, x.start) - stamp(y.date, y.start) || branches.indexOf(x.branch) - branches.indexOf(y.branch))
    .slice(0, limit);
}

/** Needs action (PRD §21.12, D5): future `booked` rows that a closure, absence or shift change made impossible. */
export function needsAction(db, branchIds) {
  return db.appointments
    .filter((x) => branchIds.includes(x.branch) && x.state === "booked" && stamp(x.date, x.start) >= nowStamp())
    .map((x) => {
      const cl = closureOn(db, x.branch, x.date);
      if (cl) return { appt: x, reason: `Branch closed: ${cl.label}` };
      // STF-1: a switched-off stylist's bookings stay and wait here to be moved to someone else.
      if (db.users.find((u) => u.id === x.stylist)?.active === false) return { appt: x, reason: `${x.stylist} is switched off` };
      if (absenceOn(db, x.stylist, x.date)) return { appt: x, reason: `${x.stylist} absent` };
      const sh = shiftOn(db, x.stylist, x.branch, x.date);
      const s = toMin(x.start);
      const e = toMin(endOf(db, x));
      if (!sh || s < toMin(sh.start) || e > toMin(sh.end)) return { appt: x, reason: `${x.stylist} not on shift` };
      if (breakOverlapping(db, x.stylist, x.date, s, apptBlockEnd(db, x))) return { appt: x, reason: `${x.stylist} is on a break` };
      return null;
    })
    .filter(Boolean)
    .sort((p, q) => stamp(p.appt.date, p.appt.start) - stamp(q.appt.date, q.appt.start));
}

/** Late cancellation (PRD §8): a customer cancel inside the late window. Salon cancels are never late. */
export const isLate = (db, appt) => {
  if (appt.state !== "cancelled" || appt.cancel?.by !== "customer") return false;
  const org = db.orgs.find((o) => o.id === appt.org);
  return stamp(appt.date, appt.start) - stampIso(appt.cancel.at) < org.lateWindowHours * 60;
};

/** Allowed state changes (D2). */
export function canTransition(db, appt, action) {
  if (appt.state !== "booked") return { ok: false, code: "INVALID_STATE_TRANSITION" };
  const started = nowStamp() >= stamp(appt.date, appt.start);
  if (action === "cancel" && started) return { ok: false, code: "CANCEL_AFTER_START" };
  if (action === "move" && started) return { ok: false, code: "MOVE_AFTER_START" };
  if (action === "no_show" && !started) return { ok: false, code: "TOO_EARLY_FOR_NO_SHOW" };
  // PRD §8 / BR-058: completed only at or after the END time (audit U1)
  const ended = nowStamp() >= stamp(appt.date, endOf(db, appt));
  if (action === "complete" && !ended) return { ok: false, code: "TOO_EARLY_TO_COMPLETE" };
  return { ok: true };
}

/** STY-1: a stylist may complete their OWN booking once it has STARTED (the desk waits for the end). */
export function canStylistComplete(appt, stylistId) {
  if (appt.stylist !== stylistId || appt.state !== "booked") return { ok: false, code: "INVALID_STATE_TRANSITION" };
  if (nowStamp() < stamp(appt.date, appt.start)) return { ok: false, code: "TOO_EARLY_TO_COMPLETE" };
  return { ok: true };
}

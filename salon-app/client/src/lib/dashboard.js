// Dashboard numbers for owner and branch managers (developer request 2026-11-24). Pure functions over the
// bootstrap data, so npm run check can test them. "now" is the demo clock from the store ({ date, time }),
// never the real clock. Branch ids passed in are only the branches the user may see.
import { ACTIVE, absenceOn, breakEnd, breakMinutesOn, breaksOn, BREAK_LIMIT_MINUTES, closureOn, needsAction, service, shiftOn, stylistsAt } from "./rules.js";
import { addDays, stamp, toMin } from "./time.js";

/** Tile labels in one place (checked: never the word "revenue"). */
export const LABELS = {
  bookingsToday: "Bookings today",
  stillToCome: "Still to come",
  completed: "Completed",
  needsAction: "Needs action",
  bookedValue: "Booked value (not collected)",
  staff: "Stylists now",
};

const inBranches = (branchIds) => (x) => branchIds.includes(x.branch);
const priceOf = (db, x) => x.price ?? service(db, x.service)?.price ?? 0;

/** KPI counts for the clock date. Bookings today = booked + completed. */
export function todayCounts(db, branchIds, now) {
  const today = db.appointments.filter(inBranches(branchIds)).filter((x) => x.date === now.date);
  const active = today.filter((x) => ACTIVE.includes(x.state));
  const t = stamp(now.date, now.time);
  return {
    bookingsToday: active.length,
    stillToCome: today.filter((x) => x.state === "booked" && stamp(x.date, x.start) >= t).length,
    completed: today.filter((x) => x.state === "completed").length,
    needsAction: needsAction(db, branchIds).length,
    bookedValue: active.reduce((sum, x) => sum + priceOf(db, x), 0),
  };
}

/** The stylist's break covering the clock time (any branch), or null. */
export function breakNow(db, stylist, now) {
  const m = toMin(now.time);
  return breaksOn(db, stylist, now.date).find((b) => toMin(b.start) <= m && m < toMin(b.start) + b.minutes) ?? null;
}

export const overBreakLimit = (db, stylist, date) => breakMinutesOn(db, stylist, date) > BREAK_LIMIT_MINUTES;

/** Stylists with a shift today at the branch, and what they are doing at the clock time. */
export function stylistsToday(db, branchId, now) {
  const m = toMin(now.time);
  return stylistsAt(db, branchId)
    .map((st) => ({ st, shift: shiftOn(db, st, branchId, now.date), absence: absenceOn(db, st, now.date) }))
    .filter((x) => x.shift)
    .map((x) => {
      const br = breakNow(db, x.st, now);
      const onShiftNow = toMin(x.shift.start) <= m && m < toMin(x.shift.end);
      const status = x.absence ? "absent" : !onShiftNow ? "off" : br ? "break" : "working";
      return { ...x, onBreak: br, breakUntil: br ? breakEnd(br) : null, status };
    });
}

/** Working now / on a break now / absent today, counted once per stylist across the given branches. */
export function staffNow(db, branchIds, now) {
  const seen = new Map();
  for (const b of branchIds)
    for (const s of stylistsToday(db, b, now)) {
      const prev = seen.get(s.st);
      // a stylist on shift at two branches today: "working" or "break" wins over "off"
      if (!prev || prev.status === "off") seen.set(s.st, s);
    }
  const all = [...seen.values()];
  return {
    working: all.filter((s) => s.status === "working").map((s) => s.st),
    onBreak: all.filter((s) => s.status === "break").map((s) => s.st),
    absent: all.filter((s) => s.status === "absent").map((s) => s.st),
  };
}

/** The next n status-'booked' appointments from the clock time on, across the branches. */
export function nextUp(db, branchIds, now, n = 5) {
  const t = stamp(now.date, now.time);
  return db.appointments
    .filter(inBranches(branchIds))
    .filter((x) => x.state === "booked" && stamp(x.date, x.start) >= t)
    .sort((a, b) => stamp(a.date, a.start) - stamp(b.date, b.start) || a.branch.localeCompare(b.branch))
    .slice(0, n);
}

/** One branch card: today's counts, next booking, stylists, breaks now, closure and absences today. */
export function branchToday(db, branchId, now) {
  const today = db.appointments.filter((x) => x.branch === branchId && x.date === now.date);
  const stylists = stylistsToday(db, branchId, now);
  return {
    completed: today.filter((x) => x.state === "completed").length,
    stillBooked: today.filter((x) => x.state === "booked").length,
    next: nextUp(db, [branchId], now, 1)[0] ?? null,
    stylists,
    onBreakNow: stylists.filter((s) => s.status === "break").map((s) => ({ stylist: s.st, until: s.breakUntil })),
    closure: closureOn(db, branchId, now.date) ?? null,
    absences: stylists.filter((s) => s.absence).map((s) => ({ stylist: s.st, reason: s.absence.reason ?? null })),
  };
}

/** Every break today for stylists who work at the branches, with the over-90 flag per stylist. */
export function breaksToday(db, branchIds, now) {
  const stylists = new Set(branchIds.flatMap((b) => stylistsAt(db, b)));
  return [...stylists]
    .flatMap((st) => breaksOn(db, st, now.date).map((b) => ({ ...b, end: breakEnd(b), over: overBreakLimit(db, st, now.date) })))
    .sort((a, b) => toMin(a.start) - toMin(b.start) || a.stylist.localeCompare(b.stylist));
}

/** Bookings per day (booked + completed, by appointment date) for the 7 days ending on the clock date. */
export function last7Days(db, branchIds, now) {
  const rows = db.appointments.filter(inBranches(branchIds)).filter((x) => ACTIVE.includes(x.state));
  return [6, 5, 4, 3, 2, 1, 0].map((back) => {
    const date = addDays(now.date, -back);
    return { date, count: rows.filter((x) => x.date === date).length };
  });
}

/**
 * Rows for the bookings table tabs:
 *  upcoming  = the next 10 status-'booked' bookings from the clock time on;
 *  today     = every booking on the clock date (any status), in time order;
 *  cancelled = cancelled bookings dated from 7 days back onwards, newest first.
 */
export function bookingRows(db, branchIds, now, tab) {
  const rows = db.appointments.filter(inBranches(branchIds));
  const byTime = (a, b) => stamp(a.date, a.start) - stamp(b.date, b.start);
  if (tab === "today") return rows.filter((x) => x.date === now.date).sort(byTime);
  if (tab === "cancelled") {
    const from = addDays(now.date, -6);
    return rows.filter((x) => x.state === "cancelled" && x.date >= from).sort((a, b) => byTime(b, a));
  }
  return nextUp(db, branchIds, now, 10);
}

/** Chart series: per day for the 7 days ending on the clock date, how many bookings ended in each state. */
export const CHART_STATES = ["completed", "booked", "cancelled", "no_show"];
export function last7ByState(db, branchIds, now) {
  const rows = db.appointments.filter(inBranches(branchIds));
  return [6, 5, 4, 3, 2, 1, 0].map((back) => {
    const date = addDays(now.date, -back);
    const day = rows.filter((x) => x.date === date);
    return Object.fromEntries([["date", date], ...CHART_STATES.map((s) => [s, day.filter((x) => x.state === s).length])]);
  });
}

/**
 * "Stylists today": every stylist on shift today at one of the branches, once each, with what they are doing
 * at the clock time, their bookings today (booked + completed, at these branches), their next booking, and how
 * many style photos they have added (PHO-1; 0 when the server sends none).
 */
export function stylistsTodayList(db, branchIds, now) {
  const seen = new Map();
  for (const b of branchIds)
    for (const s of stylistsToday(db, b, now)) {
      const prev = seen.get(s.st);
      if (!prev || prev.status === "off") seen.set(s.st, { ...s, branch: b });
    }
  return [...seen.values()]
    .map((s) => ({
      stylist: s.st,
      branch: s.branch,
      status: s.status,
      breakUntil: s.breakUntil,
      absenceReason: s.absence?.reason ?? null,
      bookingsToday: db.appointments.filter((x) => x.stylist === s.st && x.date === now.date && branchIds.includes(x.branch) && ACTIVE.includes(x.state)).length,
      next: nextUp(db, branchIds, now, 50).find((x) => x.stylist === s.st) ?? null,
      photos: (db.photos ?? []).filter((p) => p.stylist === s.st).length,
    }))
    .sort((a, b) => a.stylist.localeCompare(b.stylist));
}

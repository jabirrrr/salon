// Weekly summary (PRD §14, §30.8). Counted by appointment start date, per branch.
import { isLate, service, ACTIVE } from "./rules.js";
import { addDays } from "./time.js";

export function weeklySummary(db, branchId, weekStart) {
  const end = addDays(weekStart, 6);
  const rows = db.appointments.filter((x) => x.branch === branchId && x.date >= weekStart && x.date <= end);
  const count = (fn) => rows.filter(fn).length;
  const rated = rows.filter((x) => x.rating);
  return {
    stillBooked: count((x) => x.state === "booked"),
    completed: count((x) => x.state === "completed"),
    cancelledLate: count((x) => x.state === "cancelled" && isLate(db, x)),
    cancelledNotLate: count((x) => x.state === "cancelled" && x.cancel?.by === "customer" && !isLate(db, x)),
    cancelledSalon: count((x) => x.state === "cancelled" && x.cancel?.by === "salon"),
    noShow: count((x) => x.state === "no_show"),
    rescheduled: count((x) => x.state === "rescheduled"),
    total: rows.length,
    desk: count((x) => x.source === "desk"),
    whatsapp: count((x) => x.source === "whatsapp"),
    // Booked value (not collected): sum of prices for booked + completed rows.
    bookedValue: rows.filter((x) => ACTIVE.includes(x.state)).reduce((sum, x) => sum + (x.price ?? service(db, x.service).price), 0),
    ratingCount: rated.length,
    ratingAvg: rated.length ? rated.reduce((s, x) => s + x.rating.stars, 0) / rated.length : null,
  };
}

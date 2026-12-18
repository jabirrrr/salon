// Copied from salon-app/client/src/lib/time.js and lib/setup.js (2026-12-15). Times are "HH:MM", 24-hour.
export const toMin = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
export const toHHMM = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

const DAY = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_LONG = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const dayName = (iso) => DAY[iso];
export const dayLong = (iso) => DAY_LONG[iso];

/** "13:30" → "1:30 PM" (how a time is SHOWN; stored times stay 24-hour). */
export const fmt12 = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

/** Times every 30 minutes, 06:00 to 23:30, plus any odd time already saved so it still shows. */
export function timeChoices(extra = []) {
  const set = new Set();
  for (let m = 6 * 60; m <= 23 * 60 + 30; m += 30) set.add(toHHMM(m));
  for (const t of extra) if (t) set.add(t);
  return [...set].sort((a, b) => toMin(a) - toMin(b));
}

export const rupees = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

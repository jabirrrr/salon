// Small date/time helpers. Dates are "YYYY-MM-DD" strings, times "HH:MM", all branch-local.
// The real app will use Luxon with Asia/Kolkata (PRD §11); the prototype only needs whole-day maths.

export const toMin = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
export const toHHMM = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

const asUTC = (date) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const fromUTC = (dt) => dt.toISOString().slice(0, 10);

// ISO weekday: 1 = Monday … 7 = Sunday
export const isoDay = (date) => ((asUTC(date).getUTCDay() + 6) % 7) + 1;
export const addDays = (date, n) => {
  const dt = asUTC(date);
  dt.setUTCDate(dt.getUTCDate() + n);
  return fromUTC(dt);
};
export const mondayOf = (date) => addDays(date, 1 - isoDay(date));

// Minutes since 2026-01-01 00:00 — enough to compare two local moments.
const EPOCH = asUTC("2026-01-01").getTime();
export const stamp = (date, hhmm) => Math.round((asUTC(date).getTime() - EPOCH) / 60000) + toMin(hhmm);
export const stampIso = (iso) => stamp(iso.slice(0, 10), iso.slice(11, 16));

const DAY = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_LONG = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const fmtDate = (date) => `${DAY[isoDay(date)]} ${Number(date.slice(8, 10))} ${MON[Number(date.slice(5, 7)) - 1]}`;
export const fmtDateLong = (date) =>
  `${DAY_LONG[isoDay(date)]}, ${Number(date.slice(8, 10))} ${MON[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
export const dayName = (iso) => DAY[iso];
export const fmtIso = (iso) => `${fmtDate(iso.slice(0, 10))}, ${iso.slice(11, 16)}`;

// "+919000000003" → "+91-90000-00003" (display form only, PRD §13)
export const fmtPhone = (e164) => (e164 ? `+91-${e164.slice(3, 8)}-${e164.slice(8)}` : "");

// Normalise typed phone input to E.164 digits-only (PRD §13).
export const normalisePhone = (raw) => {
  const digits = String(raw).replace(/[^\d]/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return null;
};
export const isFakePhone = (e164) => /^\+919000000\d{3}$/.test(e164 ?? "");

// Times are stored as 24-hour "HH:MM". These only change how a time is SHOWN.
export const fmt12 = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
export const fmtT = (hhmm, mode = "24h") => (hhmm ? (mode === "12h" ? fmt12(hhmm) : hhmm) : "");
// Both formats, the chosen one first: "1:15 PM · 13:15" or "13:15 · 1:15 PM"
export const fmtBoth = (hhmm, mode = "24h") => (mode === "12h" ? `${fmt12(hhmm)} · ${hhmm}` : `${hhmm} · ${fmt12(hhmm)}`);

export const rupees =(n) => `₹${n.toLocaleString("en-IN")}`;

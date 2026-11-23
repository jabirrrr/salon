// Branch-local time <-> UTC (architecture §6.7). Branch timezone: Asia/Kolkata in the seed.
import { DateTime } from "luxon";

export const TZ = "Asia/Kolkata";

/** "2026-11-26" + "14:30" in the branch timezone -> JS Date (UTC instant). null if the time doesn't exist. */
export function localToDate(date, time, zone = TZ) {
  const dt = DateTime.fromISO(`${date}T${time}`, { zone });
  if (!dt.isValid || dt.toFormat("yyyy-MM-dd'T'HH:mm") !== `${date}T${time}`) return null;
  return dt.toJSDate();
}
/** JS Date -> { date: "2026-11-26", time: "14:30", weekday: 4 } in the branch timezone */
export function toLocal(d, zone = TZ) {
  const dt = DateTime.fromJSDate(d).setZone(zone);
  return { date: dt.toFormat("yyyy-MM-dd"), time: dt.toFormat("HH:mm"), weekday: dt.weekday };
}
export const isoWeekday = (date) => DateTime.fromISO(date).weekday; // 1 = Monday
export const addMinutes = (d, m) => new Date(d.getTime() + m * 60000);
export const addDays = (date, n) => DateTime.fromISO(date).plus({ days: n }).toFormat("yyyy-MM-dd");
export const minutesOf = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
export const toHHMM = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
export const hhmm = (t) => String(t).slice(0, 5); // "10:00:00" -> "10:00"

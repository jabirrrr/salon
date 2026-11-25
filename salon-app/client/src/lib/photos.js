// Style photos (decision PHO-1, demo version with SAMPLE IMAGES ONLY). Pure rules so npm run check can test
// them; the server checks everything again (type sniffing, size, consent, owner of the booking, limit).
import { stamp } from "./time.js";
import { HAIRSTYLE_GROUPS } from "./hairstyles.js";

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const PHOTO_MAX_PER_BOOKING = 5;
export const PHOTO_NOTE = "Only the finished style. Nothing that shows a face or a name.";

/** Check a picked file before uploading: { ok } or { ok: false, code, message } in plain words. */
export function checkPhotoFile(file) {
  if (!file) return { ok: false, code: "VALIDATION_FAILED", message: "Choose a photo first." };
  if (!PHOTO_TYPES.includes(file.type)) return { ok: false, code: "415", message: "Please choose a JPEG, PNG or WebP photo." };
  if (file.size > PHOTO_MAX_BYTES) return { ok: false, code: "413", message: `That photo is ${(file.size / 1048576).toFixed(1)} MB. The limit is 2 MB — please choose a smaller one.` };
  if (file.size === 0) return { ok: false, code: "VALIDATION_FAILED", message: "That file is empty." };
  return { ok: true };
}

/** Photos of one booking, oldest first. */
export const photosOf = (db, apptId) =>
  (db.photos ?? []).filter((p) => p.appointment === apptId).sort((a, b) => stamp(a.date, a.time ?? "00:00") - stamp(b.date, b.time ?? "00:00"));

/**
 * May this stylist add a photo to this booking now?
 * reason: "not_mine" | "not_started" | "state" | "limit"
 * Photo consent is no longer required here (decision 2026-11-24: drop the consent rule; Razeen to confirm).
 */
export function canAddPhoto(db, appt, stylistId, nowStampValue) {
  if (appt.stylist !== stylistId) return { ok: false, reason: "not_mine" };
  if (!["booked", "completed"].includes(appt.state)) return { ok: false, reason: "state" };
  if (appt.state === "booked" && nowStampValue < stamp(appt.date, appt.start)) return { ok: false, reason: "not_started" };
  if (photosOf(db, appt.id).length >= PHOTO_MAX_PER_BOOKING) return { ok: false, reason: "limit" };
  return { ok: true };
}

/** The newest n photos (by date and time), for the dashboard strip. */
export const recentPhotos = (db, n = 6) =>
  [...(db.photos ?? [])].sort((a, b) => stamp(b.date, b.time ?? "00:00") - stamp(a.date, a.time ?? "00:00")).slice(0, n);

/**
 * Trending styles (owner dashboard): how many customers have each hairstyle template in their style note,
 * most first (ties by name), with the newest photo of a customer who has that style. Only styles that someone has.
 * Notes are matched on the exact template text, as written by the template picker (parts joined with "; ").
 */
export function trendingStyles(db, n = 6) {
  const noted = (db.customers ?? []).filter((c) => c.note?.text).map((c) => ({ id: c.id, parts: c.note.text.split(";").map((x) => x.trim()) }));
  const newest = recentPhotos(db, Infinity);
  return HAIRSTYLE_GROUPS.flatMap((g) => g.items)
    .map((tp) => {
      const who = new Set(noted.filter((c) => c.parts.includes(tp.text)).map((c) => c.id));
      return { id: tp.id, label: tp.label, count: who.size, photo: newest.find((p) => who.has(p.customer)) ?? null };
    })
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, n);
}

/** Server answers in plain words. */
export function photoErrorMessage(r) {
  const byCode = {
    PHOTO_CONSENT_REQUIRED: "This customer hasn't agreed to photos, so none can be added.",
    PHOTO_LIMIT_REACHED: `This booking already has ${PHOTO_MAX_PER_BOOKING} photos. Remove one to add another.`,
    VALIDATION_FAILED: "That file isn't a photo the app can read. Please choose a JPEG, PNG or WebP image.",
    TOO_EARLY_TO_COMPLETE: "You can add a photo once the appointment has started.",
    TOO_EARLY_FOR_PHOTO: "You can add a photo once the appointment has started.",
    FORBIDDEN: "You can only add photos to your own bookings.",
  };
  if (byCode[r.code]) return byCode[r.code];
  if (String(r.code).startsWith("TOO_EARLY")) return "You can add a photo once the appointment has started.";
  if (r.status === 413) return "That photo is too big. The limit is 2 MB.";
  // The file already passed checkPhotoFile, so a 415/404 here means the server can't take photos yet.
  if (r.status === 415 || r.status === 404) return "Photo uploads aren't switched on in this version of the app yet. Your photo is fine; please try again later.";
  if (r.status === 403) return "You can only add photos to your own bookings.";
  return r.message ?? "Something went wrong. Please try again.";
}

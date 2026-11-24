// Style photos (decision PHO-1: demo version, SAMPLE IMAGES ONLY; Razeen must confirm before any real use).
// UPLOAD: the stylist, on their OWN booking, once it has started (or is completed), only with photo consent.
//   In-person consent (2026-11-24, Razeen to confirm in writing): ?consent=in_person on the upload records the
//   customer's spoken OK on the customer (who + when, migration 006) together with the first photo, in one transaction.
// VIEW: owner (all), branch manager (their branches), the stylist who took it; receptionists never.
// WITHDRAW: the stylist who took it, the owner, the branch manager of that branch. Withdraw deletes the file.
import { randomUUID } from "node:crypto";
import { pool, tx } from "../db/pool.js";
import { ApiError, fail, forbidden, notFound } from "../lib/errors.js";
import { PHOTO_TYPES, sniffType, stripMetadata, isBadImage } from "../lib/image.js";
import { toLocal } from "../lib/time.js";
import { now } from "./clock.js";
import { requireBranch, logDenied } from "./context.js";
import * as storage from "./photo-storage.js";

export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;   // 2 097 152, same as the database check
export const PHOTOS_PER_APPOINTMENT = 5;

const deny = async (ctx, req, code) => { await logDenied(ctx, req, code); throw code === 404 ? notFound() : forbidden(); };

/**
 * Runs BEFORE the body is read: who may upload to this booking. Returns the booking row.
 * other salon / unknown 404; not my branch 403; not a stylist or not my booking 403; consent 403; too early 422.
 * inPerson = the stylist marked "the customer agreed in person": then missing consent is recorded instead of refused.
 */
export async function checkUpload(ctx, req, appointmentId, { inPerson = false } = {}) {
  if (ctx.role !== "stylist" || !ctx.staffId) return deny(ctx, req, 403);
  const a = (await pool.query(
    `SELECT a.*, c.photo_consent FROM appointments a JOIN customers c ON c.id = a.customer_id AND c.org_id = a.org_id
      WHERE a.id=$1 AND a.org_id=$2`, [appointmentId, ctx.orgId])).rows[0];
  if (!a) return deny(ctx, req, 404);
  await requireBranch(ctx, req, a.branch_id);
  if (a.staff_id !== ctx.staffId) return deny(ctx, req, 403);
  if (a.status === "booked") { if (now() < a.start_at) throw fail("TOO_EARLY_FOR_PHOTO"); }
  else if (a.status !== "completed") throw fail("INVALID_STATE_TRANSITION");
  if (!a.photo_consent && !inPerson) { await logDenied(ctx, req, 403); throw fail("PHOTO_CONSENT_REQUIRED"); }
  a.recordConsent = !a.photo_consent;                          // saved with the photo, never on its own
  return a;
}

/** Saves the photo (type by magic bytes, metadata stripped, max 5 active per booking). Returns { id }. */
export async function savePhoto(ctx, appt, contentType, body) {
  const declared = String(contentType ?? "").split(";")[0].trim().toLowerCase();
  if (!PHOTO_TYPES.includes(declared)) throw new ApiError(415, "415", "Send a JPEG, PNG or WebP image.");
  if (!Buffer.isBuffer(body) || body.length === 0) throw fail("VALIDATION_FAILED", { fields: ["body"], rule: "empty image" });
  const actual = sniffType(body);
  if (actual !== declared) throw fail("VALIDATION_FAILED", { fields: ["body"], rule: "the bytes are not the declared image type" });
  let clean;
  try { clean = stripMetadata(actual, body); } catch (e) {
    if (isBadImage(e)) throw fail("VALIDATION_FAILED", { fields: ["body"], rule: "the image could not be read" });
    throw e;
  }
  const fileKey = randomUUID();                                 // never a name or a phone
  await storage.put(ctx.orgId, fileKey, clean);
  try {
    return await tx(async (c) => {
      const { rows: [locked] } = await c.query(
        "SELECT status FROM appointments WHERE id=$1 AND org_id=$2 FOR UPDATE", [appt.id, ctx.orgId]);   // count safely
      const { rows: [{ n }] } = await c.query(
        "SELECT count(*)::int AS n FROM style_photos WHERE org_id=$1 AND appointment_id=$2 AND withdrawn_at IS NULL", [ctx.orgId, appt.id]);
      if (n >= PHOTOS_PER_APPOINTMENT) throw fail("PHOTO_LIMIT_REACHED");
      if (appt.recordConsent) await recordInPersonConsent(c, ctx, appt, locked.status);
      const { rows: [{ id }] } = await c.query(
        `INSERT INTO style_photos (org_id, branch_id, appointment_id, customer_id, staff_id, file_key, mime, bytes, created_by, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
        [ctx.orgId, appt.branch_id, appt.id, appt.customer_id, appt.staff_id, fileKey, actual, clean.length, ctx.membershipId, now()]);
      return { id };
    });
  } catch (e) {
    await storage.remove(ctx.orgId, fileKey);                   // nothing saved → no file left behind
    throw e;
  }
}

/** In-person consent: on the customer (who + when) and in the booking's history. No-op if consent already exists. */
async function recordInPersonConsent(c, ctx, appt, status) {
  const at = now();
  const { rowCount } = await c.query(
    `UPDATE customers SET photo_consent = true, photo_consent_at = $3, photo_consent_by = $4, photo_consent_via = 'in_person'
      WHERE id = $1 AND org_id = $2 AND NOT photo_consent`, [appt.customer_id, ctx.orgId, at, ctx.membershipId]);
  if (!rowCount) return;
  await c.query(
    `INSERT INTO appointment_events (org_id, appointment_id, seq, from_status, to_status, actor_membership_id, note, at)
     VALUES ($1, $2, (SELECT coalesce(max(seq), 0) + 1 FROM appointment_events WHERE org_id = $1 AND appointment_id = $2), $3, $3, $4, $5, $6)`,
    [ctx.orgId, appt.id, status, ctx.membershipId, `photo consent granted in person, recorded by ${ctx.staffId}`, at]);
}

/** Loads an ACTIVE photo the caller may see (VIEW rule); refusals are logged. */
export async function loadViewable(ctx, req, id) {
  const p = (await pool.query("SELECT * FROM style_photos WHERE id=$1 AND org_id=$2 AND withdrawn_at IS NULL", [id, ctx.orgId])).rows[0];
  if (!p) return deny(ctx, req, 404);
  if (ctx.role === "receptionist") return deny(ctx, req, 403);
  if (ctx.role === "stylist" && p.created_by !== ctx.membershipId) return deny(ctx, req, 403);
  if (ctx.role === "branch_manager") await requireBranch(ctx, req, p.branch_id);
  return p;
}

export const photoStream = (p) => storage.getStream(p.org_id, p.file_key);

/** WITHDRAW rule: the stylist who took it, the owner, or the BM of that branch. Deletes the file; repeat → 404. */
export async function withdrawPhoto(ctx, req, id) {
  const p = await tx(async (c) => {
    const p = (await c.query("SELECT * FROM style_photos WHERE id=$1 AND org_id=$2 AND withdrawn_at IS NULL FOR UPDATE", [id, ctx.orgId])).rows[0];
    if (!p) return deny(ctx, req, 404);
    const allowed = p.created_by === ctx.membershipId || ctx.role === "owner"
      || (ctx.role === "branch_manager" && ctx.branchIds.has(p.branch_id));
    if (!allowed) return deny(ctx, req, 403);
    await c.query("UPDATE style_photos SET withdrawn_at=$3 WHERE id=$1 AND org_id=$2", [p.id, ctx.orgId, now()]);
    return p;
  });
  await storage.remove(p.org_id, p.file_key);                    // after COMMIT: the row says withdrawn, then the file goes
  return { ok: true };
}

/** Bootstrap metadata (no bytes): owner all, BM their branches, stylist own; receptionist none. Active only. */
export async function photosFor(ctx) {
  if (!["owner", "branch_manager", "stylist"].includes(ctx.role)) return [];
  const { rows } = await pool.query(
    `SELECT p.id, p.appointment_id, p.customer_id, p.staff_id, p.branch_id, p.created_at, b.timezone
       FROM style_photos p JOIN branches b ON b.id = p.branch_id AND b.org_id = p.org_id
      WHERE p.org_id=$1 AND p.withdrawn_at IS NULL
        AND (CASE WHEN $2 = 'owner' THEN true WHEN $2 = 'stylist' THEN p.created_by = $3 ELSE p.branch_id = ANY($4) END)
      ORDER BY p.created_at`, [ctx.orgId, ctx.role, ctx.membershipId, [...ctx.branchIds]]);
  return rows.map((p) => {
    const t = toLocal(p.created_at, p.timezone);
    return { id: p.id, appointment: p.appointment_id, customer: p.customer_id, stylist: p.staff_id, branch: p.branch_id, date: t.date, time: t.time };
  });
}

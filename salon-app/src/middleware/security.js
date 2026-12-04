// Security middleware added by the Security session (2026-11-23), see project-docs/security-review.md.
// Plugged in by a few lines in src/app.js. Each piece is small and has a test in tests/04-security.test.js.
import { pool } from "../db/pool.js";
import { ApiError } from "../lib/errors.js";
import { realNow } from "../services/clock.js";

export const SESSION_COOKIE = "salon.sid";
const DESK = ["owner", "general_manager", "branch_manager", "receptionist"];
export const LOOKUP_LIMIT = 30;          // per staff user …
const LOOKUP_WINDOW = "10 minutes";      // … in this window (architecture §2, API contracts §1)

/** API answers carry personal data (phone numbers, names): never let a browser or proxy cache them. */
export function noStore(req, res, next) {
  res.set("Cache-Control", "no-store");
  next();
}

/**
 * Body-parser failures as our own error shape instead of a logged 500:
 * too large → 413, anything else the parser rejects (bad JSON, bad charset) → 400 VALIDATION_FAILED.
 * Other errors pass through untouched.
 */
// eslint-disable-next-line no-unused-vars
export function bodyErrors(err, req, res, next) {
  if (err?.type === "entity.too.large") return next(new ApiError(413, "413", "The request is too large."));
  if (err?.type && err.status >= 400 && err.status < 500 && !(err instanceof ApiError))
    return next(new ApiError(400, "VALIDATION_FAILED", "Please send valid JSON."));
  next(err);
}

/** Sign-out also tells the browser to drop the cookie (the server-side session is destroyed by the route). */
export function clearSessionCookie(req, res, next) {
  res.clearCookie(SESSION_COOKIE, { path: "/", httpOnly: true, sameSite: "lax" });
  next();
}

/**
 * Customer lookups (POST /api/customers and POST /api/customers/lookup): a 409 DUPLICATE_PHONE reveals that a
 * phone number exists, so each try is counted in login_attempts (kind = 'customer_lookup'), written FIRST and
 * then counted in SQL with the real clock — the same pattern as sign-in, so parallel tries cannot slip past and
 * it works across several server instances. More than 30 per staff user in 10 minutes → 429.
 * Mount on "/api/customers" after the deny-by-default check (needs req.ctx).
 */
export async function customerLookupLimit(req, res, next) {
  try {
    if (req.method !== "POST" || !["/", "/lookup"].includes(req.path)) return next();
    if (!req.ctx || !DESK.includes(req.ctx.role)) return next();   // stylists are refused (403) by the route
    const key = String(req.ctx.email).toLowerCase();
    await pool.query("INSERT INTO login_attempts (kind, email_lower, succeeded, at) VALUES ('customer_lookup', $1, true, $2)",
      [key, realNow()]);
    const { rows: [{ n }] } = await pool.query(
      `SELECT count(*)::int AS n FROM login_attempts WHERE kind = 'customer_lookup' AND email_lower = $1
          AND at > $2::timestamptz - $3::interval`, [key, realNow(), LOOKUP_WINDOW]);
    if (n > LOOKUP_LIMIT) return next(new ApiError(429, "429", "Too many customer lookups. Please wait 10 minutes."));
    next();
  } catch (e) { next(e); }
}

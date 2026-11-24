// Sign-in, sign-out, "who am I" (API contracts §2.1, architecture §2).
import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { ApiError, fail, unauthenticated } from "../lib/errors.js";
import { realNow } from "../services/clock.js";
import { loadContext } from "../services/context.js";

const r = Router();
// Same timing for unknown emails: compare against a fixed dummy hash (architecture §2)
const DUMMY_HASH = bcrypt.hashSync("dummy-password-never-used", 10);
const loginSchema = z.object({ email: z.string().email().max(200), password: z.string().min(1).max(200) }).strict();

r.post("/login", async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw fail("VALIDATION_FAILED", { fields: ["email", "password"] });
    const email = parsed.data.email.toLowerCase();
    // Write the attempt FIRST, then count including it (parallel tries can't slip past, audit round 3)
    const attempt = await pool.query(
      "INSERT INTO login_attempts (kind, email_lower, succeeded, at) VALUES ('sign_in', $1, false, $2) RETURNING id", [email, realNow()]);
    const { rows: [{ n }] } = await pool.query(
      `SELECT count(*)::int AS n FROM login_attempts WHERE kind='sign_in' AND email_lower=$1 AND NOT succeeded
          AND at > $2::timestamptz - interval '10 minutes'`, [email, realNow()]);
    if (n >= 5) throw new ApiError(429, "429", "Too many tries. Please wait 10 minutes.");
    const user = (await pool.query("SELECT id, password_hash FROM users WHERE email = $1", [email])).rows[0];
    const ok = await bcrypt.compare(parsed.data.password, user?.password_hash ?? DUMMY_HASH);
    const ctx = ok && user ? await loadContext(user.id) : null;
    if (!ctx) throw new ApiError(401, "401", "Email or password is not correct.");
    await pool.query("UPDATE login_attempts SET succeeded = true WHERE id = $1", [attempt.rows[0].id]);
    // New session id at sign-in (no fixation); the session holds ONLY the user id. The session row is SAVED before
    // anything is sent: express-session's automatic save at res.end sends the headers (with the cookie) first and
    // the store write after, so a client that moves on at the headers could be refused once (auth race, AI repro).
    await new Promise((resolve, reject) => req.session.regenerate((err) => (err ? reject(err) : resolve())));
    req.session.userId = ctx.userId;
    await new Promise((resolve, reject) => req.session.save((err) => (err ? reject(err) : resolve())));
    res.json(me(ctx));
  } catch (e) { next(e); }
});

r.post("/logout", (req, res, next) => {
  if (!req.session?.userId) return next(unauthenticated());
  req.session.destroy((err) => (err ? next(err) : res.status(204).end()));
});

r.get("/me", async (req, res, next) => {
  try {
    if (!req.ctx) throw unauthenticated();
    res.json(me(req.ctx));
  } catch (e) { next(e); }
});

export function me(ctx) {
  return {
    user: { id: ctx.userId, display_name: ctx.displayName, email: ctx.email },
    org_name: ctx.orgName, role: ctx.role, branch_ids: [...ctx.branchIds], must_change_password: ctx.mustChangePassword,
  };
}
export default r;

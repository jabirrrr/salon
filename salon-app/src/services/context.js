// Loads who is asking on EVERY request (architecture §5): the session holds only user_id;
// salon, role, active flag and branches are re-read from the database, so removed access works at once.
import { pool } from "../db/pool.js";
import { forbidden, notFound } from "../lib/errors.js";

export async function loadContext(userId) {
  const { rows } = await pool.query(
    `SELECT u.id AS user_id, u.display_name, u.email, u.must_change_password,
            m.id AS membership_id, m.org_id, m.role, m.active, m.chat_access, o.name AS org_name, s.id AS staff_id
       FROM users u JOIN memberships m ON m.user_id = u.id JOIN orgs o ON o.id = m.org_id
       LEFT JOIN staff s ON s.membership_id = m.id
      WHERE u.id = $1`, [userId]);
  const r = rows[0];
  if (!r || !r.active) return null;
  const branches = r.role === "owner"
    ? (await pool.query("SELECT id FROM branches WHERE org_id = $1 AND archived_at IS NULL ORDER BY name", [r.org_id])).rows
    : (await pool.query(
        `SELECT b.id FROM branch_access a JOIN branches b ON b.id = a.branch_id
          WHERE a.membership_id = $1 AND b.archived_at IS NULL ORDER BY b.name`, [r.membership_id])).rows;
  return {
    userId: r.user_id, membershipId: r.membership_id, orgId: r.org_id, orgName: r.org_name, role: r.role,
    displayName: r.display_name, email: r.email, staffId: r.staff_id, mustChangePassword: r.must_change_password,
    chatAccess: ["owner", "general_manager"].includes(r.role) || (r.chat_access === true && ["branch_manager", "receptionist"].includes(r.role)),   // 017, 018
    branchIds: new Set(branches.map((b) => b.id)),
  };
}

/** Log a refusal (PRD D3: 403 and 404 are both logged). */
export async function logDenied(ctx, req, code) {
  await pool.query("INSERT INTO access_denied_log (org_id, user_id, method, path, code) VALUES ($1,$2,$3,$4,$5)",
    [ctx?.orgId ?? null, ctx?.userId ?? null, req.method, req.originalUrl.slice(0, 200), code]).catch(() => {});
}

/**
 * The one place that decides branch access. A branch of another salon (or none) → 404;
 * the same salon but not one of the user's branches → 403. Both logged.
 */
export async function requireBranch(ctx, req, branchId, client = pool) {
  const { rows } = await client.query("SELECT * FROM branches WHERE id = $1 AND org_id = $2 AND archived_at IS NULL", [branchId, ctx.orgId]);
  if (!rows[0]) { await logDenied(ctx, req, 404); throw notFound(); }
  if (!ctx.branchIds.has(branchId)) { await logDenied(ctx, req, 403); throw forbidden(); }
  return rows[0];
}

export const isDesk = (ctx) => ["owner", "general_manager", "branch_manager", "receptionist"].includes(ctx.role);
// 018: a General manager does what a branch manager does at their branches, and also manages branch managers there
export const isGM = (ctx) => ctx.role === "general_manager";
export const isManagerRole = (ctx) => ["general_manager", "branch_manager"].includes(ctx.role);
export const OWNER_OR_MANAGER = ["owner", "general_manager", "branch_manager"];
export async function requireRole(ctx, req, roles) {
  if (!roles.includes(ctx.role)) { await logDenied(ctx, req, 403); throw forbidden(); }
}

// Owner edits services (decision SVC-1) and staff (decision STF-1). Owner only; every other role 403 (logged),
// another salon's id 404 (logged). Nothing is deleted: switching off sets active = false.
// Every changed field is written to admin_changes (who, when, field, old -> new) in the same transaction.
import { releaseChatsOf } from "./whatsapp-chats.js";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { pool, tx } from "../db/pool.js";
import { fail, forbidden, notFound } from "../lib/errors.js";
import { hhmm } from "../lib/time.js";
import { now, realNow } from "./clock.js";
import { logDenied, isGM, isManagerRole } from "./context.js";
import { parse } from "./booking.js";

async function ownerOnly(ctx, req) { if (ctx.role !== "owner") { await logDenied(ctx, req, 403); throw forbidden(); } }

// BM-2 (2026-11-27): a branch manager does what the owner does, for their own branch(es) only. What reaches another
// branch stays with the owner: salon-wide services, other branches' settings, and person-wide settings (switch off,
// services) of someone who also works at another branch.
// 018: a General manager has every branch-manager power at their branches, and may also manage branch managers there.
const isManager = (ctx) => isManagerRole(ctx);
/** Whose people a manager may edit: a branch manager edits stylists and receptionists; a GM also branch managers. */
const editableRoles = (ctx) => (isGM(ctx) ? ["stylist", "receptionist", "branch_manager"] : ["stylist", "receptionist"]);
const ownBranch = (ctx, branchId) => ctx.role === "owner" || (isManager(ctx) && ctx.branchIds.has(branchId));
async function ownerOrManager(ctx, req) { if (ctx.role !== "owner" && !isManager(ctx)) { await logDenied(ctx, req, 403); throw forbidden(); } }
async function deny(ctx, req) { await logDenied(ctx, req, 403); return forbidden(); }

async function audit(c, ctx, entity, entityId, field, oldValue, newValue) {
  await c.query(
    `INSERT INTO admin_changes (org_id, actor_membership_id, entity, entity_id, field, old_value, new_value, at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [ctx.orgId, ctx.membershipId, entity, entityId, field, JSON.stringify(oldValue ?? null), JSON.stringify(newValue ?? null), realNow()]);
}

// ---------- Services ----------
const money = z.number().finite().min(0).max(1000000)
  .refine((p) => Math.abs(Math.round(p * 100) - p * 100) < 1e-6, "at most 2 decimals");
const name = z.string().trim().min(1).max(60);
const minutes = z.number().int().min(5).max(600);
const buffer = z.number().int().min(0).max(60);
const audience = z.enum(["all", "men", "women"]);   // 011: who the service is for (filters the WhatsApp service list)
const createServiceSchema = z.object({
  name, duration_minutes: minutes, buffer_minutes: buffer, price: money, bookable_on_whatsapp: z.boolean().optional(),
  audience: audience.optional(),
  branch_id: z.string().min(1).max(64).nullable().optional(),   // BM-2: null/absent = every branch (owner); a branch = that branch only
}).strict();
const editServiceSchema = z.object({
  name: name.optional(), duration_minutes: minutes.optional(), buffer_minutes: buffer.optional(), price: money.optional(),
  bookable_on_whatsapp: z.boolean().optional(), active: z.boolean().optional(), audience: audience.optional(),
}).strict().refine((b) => Object.keys(b).length > 0, "send at least one field");
const SERVICE_COLUMNS = ["name", "duration_minutes", "buffer_minutes", "price", "bookable_on_whatsapp", "active", "audience"];

/** 23505 on either services name index -> SERVICE_NAME_TAKEN (our shape, no constraint names). */
const dupName = (e) => e?.code === "23505" && ["services_org_id_name_key", "services_org_lower_name"].includes(e.constraint);

async function nameTaken(c, orgId, svcName, exceptId = null) {
  return (await c.query("SELECT 1 FROM services WHERE org_id=$1 AND lower(name)=lower($2) AND id IS DISTINCT FROM $3",
    [orgId, svcName, exceptId])).rows.length > 0;
}

export const serviceOut = (s) => ({ id: s.id, name: s.name, duration_minutes: s.duration_minutes, buffer_minutes: s.buffer_minutes,
  price: s.price, bookable_on_whatsapp: s.bookable_on_whatsapp, active: s.active, audience: s.audience, branch_id: s.branch_id ?? null });

/** POST /api/services -> 201 { id } — owner (any branch or salon-wide); branch manager: a service for their own branch only. */
export async function createService(ctx, req, body) {
  await ownerOrManager(ctx, req);
  const b = parse(createServiceSchema, body);
  let branchId = b.branch_id ?? null;
  if (isManager(ctx)) {
    if (branchId === null && ctx.branchIds.size === 1) branchId = [...ctx.branchIds][0];   // their one branch
    if (branchId === null) throw fail("VALIDATION_FAILED", { fields: ["branch_id"], rule: "choose one of your branches" });
    if (!ownBranch(ctx, branchId)) throw await deny(ctx, req);
  }
  try {
    return await tx(async (c) => {
      if (branchId !== null && !(await c.query("SELECT 1 FROM branches WHERE id=$1 AND org_id=$2 AND archived_at IS NULL", [branchId, ctx.orgId])).rows.length)
        throw fail("UNKNOWN_BRANCH", { fields: ["branch_id"] });
      if (await nameTaken(c, ctx.orgId, b.name)) throw fail("SERVICE_NAME_TAKEN");
      const wa = b.bookable_on_whatsapp ?? true;
      const aud = b.audience ?? "all";
      const { rows: [{ id }] } = await c.query(
        `INSERT INTO services (org_id, name, duration_minutes, buffer_minutes, price, bookable_on_whatsapp, active, audience, branch_id)
         VALUES ($1,$2,$3,$4,$5,$6,true,$7,$8) RETURNING id`,
        [ctx.orgId, b.name, b.duration_minutes, b.buffer_minutes, b.price, wa, aud, branchId]);
      await audit(c, ctx, "service", id, "created", null,
        { name: b.name, duration_minutes: b.duration_minutes, buffer_minutes: b.buffer_minutes, price: b.price, bookable_on_whatsapp: wa, active: true, audience: aud, branch_id: branchId });
      return { id };
    });
  } catch (e) { if (dupName(e)) throw fail("SERVICE_NAME_TAKEN"); throw e; }
}

/** PUT /api/services/:id -> 200 { ok: true, service } — any of the fields; existing bookings never change. */
export async function editService(ctx, req, id, body) {
  await ownerOrManager(ctx, req);
  const b = parse(editServiceSchema, body);
  try {
    return await tx(async (c) => {
      const old = (await c.query("SELECT * FROM services WHERE id=$1 AND org_id=$2 FOR UPDATE", [id, ctx.orgId])).rows[0];
      if (!old) { await logDenied(ctx, req, 404); throw notFound(); }
      // BM-2: a manager edits only their own branch's services; salon-wide ones are switched per branch instead
      if (isManager(ctx) && !(old.branch_id && ownBranch(ctx, old.branch_id))) throw await deny(ctx, req);
      if (b.name !== undefined && await nameTaken(c, ctx.orgId, b.name, id)) throw fail("SERVICE_NAME_TAKEN");
      const changed = SERVICE_COLUMNS.filter((k) => b[k] !== undefined && b[k] !== old[k]);
      if (changed.length) {
        await c.query(`UPDATE services SET ${changed.map((k, i) => `${k}=$${i + 3}`).join(", ")} WHERE id=$1 AND org_id=$2`,
          [id, ctx.orgId, ...changed.map((k) => b[k])]);
        for (const k of changed) await audit(c, ctx, "service", id, k, old[k], b[k]);
      }
      const s = (await c.query("SELECT * FROM services WHERE id=$1 AND org_id=$2", [id, ctx.orgId])).rows[0];
      return { ok: true, service: serviceOut(s) };
    });
  } catch (e) { if (dupName(e)) throw fail("SERVICE_NAME_TAKEN"); throw e; }
}

/**
 * PUT /api/branches/:id/services/:serviceId { offered } — BM-2: a salon-wide service offered or not at one branch.
 * Owner, or that branch's manager. Existing bookings stay; new ones at that branch are refused (SERVICE_NOT_AT_BRANCH).
 * A branch's own service is switched with its own "active" instead.
 */
export async function setServiceOffered(ctx, req, branchId, serviceId, body) {
  await ownerOrManager(ctx, req);
  const b = parse(z.object({ offered: z.boolean() }).strict(), body);
  return tx(async (c) => {
    const br = (await c.query("SELECT id FROM branches WHERE id=$1 AND org_id=$2 AND archived_at IS NULL", [branchId, ctx.orgId])).rows[0];
    const svc = (await c.query("SELECT id, branch_id FROM services WHERE id=$1 AND org_id=$2", [serviceId, ctx.orgId])).rows[0];
    if (!br || !svc) { await logDenied(ctx, req, 404); throw notFound(); }
    if (!ownBranch(ctx, branchId)) throw await deny(ctx, req);
    if (svc.branch_id) throw fail("VALIDATION_FAILED", { fields: ["offered"], rule: "a branch's own service is switched off with Edit, not per branch" });
    const wasOff = (await c.query("SELECT 1 FROM branch_services_off WHERE org_id=$1 AND branch_id=$2 AND service_id=$3 FOR UPDATE",
      [ctx.orgId, branchId, serviceId])).rows.length > 0;
    if (wasOff === b.offered) {
      if (b.offered) await c.query("DELETE FROM branch_services_off WHERE org_id=$1 AND branch_id=$2 AND service_id=$3", [ctx.orgId, branchId, serviceId]);
      else await c.query("INSERT INTO branch_services_off (org_id, branch_id, service_id) VALUES ($1,$2,$3)", [ctx.orgId, branchId, serviceId]);
      await audit(c, ctx, "service", serviceId, `offered_at:${branchId}`, !wasOff, b.offered);
    }
    return { ok: true, branch_id: branchId, service_id: serviceId, offered: b.offered };
  });
}

// ---------- Staff ----------
const HHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const shiftSchema = z.object({ branch_id: z.string().min(1).max(64), weekday: z.number().int().min(1).max(7), start: HHMM, end: HHMM }).strict();
const editStaffSchema = z.object({
  active: z.boolean().optional(),
  branch_ids: z.array(z.string().min(1).max(64)).min(1).max(50).optional(),
  shifts: z.array(shiftSchema).max(100).optional(),
  // SWAP-1: the services this stylist can do; [] = every service
  service_ids: z.array(z.string().min(1).max(64)).max(100).optional(),
}).strict().refine((b) => Object.keys(b).length > 0, "send at least one field");

const sortShifts = (list) => [...list].sort((x, y) => x.weekday - y.weekday || x.start.localeCompare(y.start) || x.branch_id.localeCompare(y.branch_id));
async function shiftsOf(c, orgId, staffId) {
  const { rows } = await c.query("SELECT branch_id, weekday, start_time, end_time FROM shifts WHERE org_id=$1 AND staff_id=$2", [orgId, staffId]);
  return sortShifts(rows.map((r) => ({ branch_id: r.branch_id, weekday: r.weekday, start: hhmm(r.start_time), end: hhmm(r.end_time) })));
}

/** Future 'booked' bookings of this stylist not fully inside one shift at that branch (stored start/end), per branch. */
async function outsideShifts(c, orgId, staffId) {
  const { rows } = await c.query(
    `SELECT a.branch_id, count(*)::int AS n
       FROM appointments a JOIN branches br ON br.id = a.branch_id AND br.org_id = a.org_id
      WHERE a.org_id=$1 AND a.staff_id=$2 AND a.status='booked' AND a.start_at >= $3
        AND NOT EXISTS (
          SELECT 1 FROM shifts s
           WHERE s.org_id = a.org_id AND s.staff_id = a.staff_id AND s.branch_id = a.branch_id
             AND s.weekday = extract(isodow FROM a.start_at AT TIME ZONE br.timezone)
             AND s.start_time <= (a.start_at AT TIME ZONE br.timezone)::time
             AND s.end_time >= (a.end_at AT TIME ZONE br.timezone)::time
             AND (a.end_at AT TIME ZONE br.timezone)::date = (a.start_at AT TIME ZONE br.timezone)::date)
      GROUP BY a.branch_id ORDER BY a.branch_id`, [orgId, staffId, now()]);
  return rows;
}

/**
 * PUT /api/staff/:id — :id is the stylist id (staff.id) or, for people without a staff row, the membership id.
 * -> 200 { ok: true, staff: { id, role, active, branch_ids, shifts }, affected_bookings: [{ branch_id, n }], affected_total }
 * affected_bookings = this stylist's future 'booked' bookings that are not inside one of their shifts at that branch
 * after the change (they show in Needs action as "not on shift"). Nothing is ever cancelled.
 */
export async function editStaff(ctx, req, id, body) {
  await ownerOrManager(ctx, req);
  const b = parse(editStaffSchema, body);
  return tx(async (c) => {
    // Switching someone off: lock every owner row FIRST, always in the same order, so two owners switching each other
    // off at the same moment queue up (no deadlock) and the second one sees LAST_ACTIVE_OWNER.
    if (b.active === false) await c.query("SELECT id FROM memberships WHERE org_id=$1 AND role='owner' ORDER BY id FOR UPDATE", [ctx.orgId]);
    // Lock the person: parallel edits of the same person wait for each other (all or nothing).
    const p = (await c.query(
      `SELECT m.id AS membership_id, m.role, m.active, s.id AS staff_id
         FROM memberships m LEFT JOIN staff s ON s.membership_id = m.id AND s.org_id = m.org_id
        WHERE m.org_id=$1 AND (s.id = $2 OR m.id = $2) FOR UPDATE OF m`, [ctx.orgId, id])).rows[0];
    if (!p) { await logDenied(ctx, req, 404); throw notFound(); }
    const who = p.staff_id ?? p.membership_id;   // one id per person in the change trail
    const oldBranches = (await c.query("SELECT branch_id FROM branch_access WHERE org_id=$1 AND membership_id=$2 ORDER BY branch_id",
      [ctx.orgId, p.membership_id])).rows.map((r) => r.branch_id);
    const oldShifts = p.staff_id ? await shiftsOf(c, ctx.orgId, p.staff_id) : [];

    // --- BM-2: a manager edits stylists and receptionists who work at one of their branches
    const managerLimits = isManager(ctx);
    const shared = managerLimits && oldBranches.some((br) => !ctx.branchIds.has(br));   // also works at another branch
    if (managerLimits) {
      if (!editableRoles(ctx).includes(p.role) || !oldBranches.some((br) => ctx.branchIds.has(br))) throw await deny(ctx, req);
      if (shared && (b.active !== undefined || b.service_ids !== undefined)) throw fail("SHARED_STAFF_OWNER_ONLY");
    }

    // --- active
    if (b.active === false && p.active) {
      if (p.membership_id === ctx.membershipId) throw fail("CANNOT_SWITCH_OFF_SELF");
      if (p.role === "owner") {
        const owners = (await c.query("SELECT id, active FROM memberships WHERE org_id=$1 AND role='owner'", [ctx.orgId])).rows;   // locked above
        if (!owners.some((o) => o.active && o.id !== p.membership_id)) throw fail("LAST_ACTIVE_OWNER");
      }
    }

    // --- branches
    let branches = oldBranches;
    if (b.branch_ids !== undefined) {
      if (p.role === "owner") throw fail("VALIDATION_FAILED", { fields: ["branch_ids"], rule: "the owner works at every branch" });
      const wanted = [...new Set(b.branch_ids)].sort();
      if (wanted.length !== b.branch_ids.length) throw fail("VALIDATION_FAILED", { fields: ["branch_ids"], rule: "listed twice" });
      const known = (await c.query("SELECT id FROM branches WHERE org_id=$1 AND archived_at IS NULL AND id = ANY($2)", [ctx.orgId, wanted])).rows;
      if (known.length !== wanted.length) throw fail("UNKNOWN_BRANCH", { fields: ["branch_ids"] });
      branches = wanted;
    }

    // --- shifts (stylists only), checked against the branches AFTER this change
    let shifts = oldShifts;
    if (b.shifts !== undefined) {
      if (!p.staff_id) throw fail("VALIDATION_FAILED", { fields: ["shifts"], rule: "only stylists have shifts" });
      shifts = sortShifts(b.shifts);
      b.shifts.forEach((s, i) => {
        const bad = (rule) => { throw fail("VALIDATION_FAILED", { fields: [`shifts.${i}`], rule }); };
        if (toMin(s.start) % 15 || toMin(s.end) % 15) bad("15-minute grid");
        if (toMin(s.end) <= toMin(s.start)) bad("end must be after start");
        if (!branches.includes(s.branch_id)) bad("branch is not one of this person's branches");
        b.shifts.slice(0, i).forEach((o) => {
          if (o.weekday === s.weekday && toMin(s.start) < toMin(o.end) && toMin(o.start) < toMin(s.end)) throw fail("SHIFT_OVERLAP", { fields: [`shifts.${i}`] });
        });
      });
    } else if (b.branch_ids !== undefined && shifts.some((s) => !branches.includes(s.branch_id))) {
      throw fail("VALIDATION_FAILED", { fields: ["shifts"], rule: "some shifts are at a removed branch: send the new shifts too" });
    }

    // --- BM-2: everything at branches that are not the manager's must stay exactly as it was
    if (managerLimits) {
      const others = (list) => list.filter((x) => !ctx.branchIds.has(typeof x === "string" ? x : x.branch_id));
      if (others(branches).join() !== others(oldBranches).join()
        || JSON.stringify(sortShifts(others(shifts))) !== JSON.stringify(sortShifts(others(oldShifts)))) throw fail("OTHER_BRANCH_OWNER_ONLY");
    }

    // --- write (one transaction: any error leaves everything as it was)
    if (b.active !== undefined && b.active !== p.active) {
      await c.query("UPDATE memberships SET active=$3 WHERE id=$1 AND org_id=$2", [p.membership_id, ctx.orgId, b.active]);
      await audit(c, ctx, "staff", who, "active", p.active, b.active);
    }
    if (b.branch_ids !== undefined && branches.join() !== oldBranches.join()) {
      await c.query("DELETE FROM branch_access WHERE org_id=$1 AND membership_id=$2 AND NOT (branch_id = ANY($3))", [ctx.orgId, p.membership_id, branches]);
      await c.query(
        `INSERT INTO branch_access (org_id, membership_id, branch_id) SELECT $1, $2, x FROM unnest($3::text[]) x
         ON CONFLICT (membership_id, branch_id) DO NOTHING`, [ctx.orgId, p.membership_id, branches]);
      await audit(c, ctx, "staff", who, "branch_ids", oldBranches, branches);
    }
    if (b.shifts !== undefined && JSON.stringify(shifts) !== JSON.stringify(oldShifts)) {
      await c.query("DELETE FROM shifts WHERE org_id=$1 AND staff_id=$2", [ctx.orgId, p.staff_id]);
      for (const s of shifts)
        await c.query("INSERT INTO shifts (org_id, staff_id, branch_id, weekday, start_time, end_time) VALUES ($1,$2,$3,$4,$5,$6)",
          [ctx.orgId, p.staff_id, s.branch_id, s.weekday, s.start, s.end]);
      await audit(c, ctx, "staff", who, "shifts", oldShifts, shifts);
    }

    if (b.service_ids !== undefined) {
      if (!p.staff_id) throw fail("VALIDATION_FAILED", { fields: ["service_ids"], rule: "only stylists do services" });
      const wanted = [...new Set(b.service_ids)].sort();
      const known = (await c.query("SELECT id FROM services WHERE org_id=$1 AND id = ANY($2)", [ctx.orgId, wanted])).rows;
      if (known.length !== wanted.length) throw fail("VALIDATION_FAILED", { fields: ["service_ids"], rule: "unknown service" });
      const before = (await c.query("SELECT service_id FROM staff_services WHERE org_id=$1 AND staff_id=$2 ORDER BY service_id", [ctx.orgId, p.staff_id])).rows.map((r) => r.service_id);
      if (before.join() !== wanted.join()) {
        await c.query("DELETE FROM staff_services WHERE org_id=$1 AND staff_id=$2", [ctx.orgId, p.staff_id]);
        for (const sid of wanted) await c.query("INSERT INTO staff_services (org_id, staff_id, service_id) VALUES ($1,$2,$3)", [ctx.orgId, p.staff_id, sid]);
        await audit(c, ctx, "staff", who, "service_ids", before, wanted);
      }
    }

    const affected = p.staff_id ? await outsideShifts(c, ctx.orgId, p.staff_id) : [];
    return {
      ok: true,
      staff: { id: who, role: p.role, active: b.active ?? p.active, branch_ids: p.role === "owner" ? "all" : branches,
        shifts: p.staff_id ? await shiftsOf(c, ctx.orgId, p.staff_id) : [] },
      affected_bookings: affected,
      affected_total: affected.reduce((n, x) => n + x.n, 0),
    };
  });
}

// ---------- Add a person (STF-2, after the first-sign-in password change, architecture M10) ----------
const addStaffSchema = z.object({
  name: z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,29}$/, "2–30 letters, digits, spaces, dots, hyphens").min(2),
  role: z.enum(["stylist", "receptionist", "branch_manager", "general_manager"]),   // 018: general_manager by the owner only
  email: z.string().trim().toLowerCase().email().max(200),
  branch_ids: z.array(z.string().min(1).max(64)).min(1).max(50),
  chat_access: z.boolean().optional(),   // 017: owner only; managers and receptionists; default off
}).strict();
// No look-alike characters (0/O, 1/l/I): the owner reads it out or writes it down for the new person.
const TEMP_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function temporaryPassword() {
  const bytes = randomBytes(12);
  const chars = [...bytes].map((b) => TEMP_ALPHABET[b % TEMP_ALPHABET.length]).join("");
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

/**
 * POST /api/staff -> 201 { id, temporary_password } — owner only. The new person signs in with the temporary password
 * and must choose their own before anything else (users.must_change_password). The temporary password is returned
 * ONCE, never stored in plain text, never logged. Stylists get their shifts afterwards with PUT /api/staff/:id.
 */
export async function addStaff(ctx, req, body) {
  await ownerOrManager(ctx, req);
  const b = parse(addStaffSchema, body);
  const wanted = [...new Set(b.branch_ids)].sort();
  // BM-2: a manager adds stylists and receptionists to their own branch(es) only
  if (b.role === "general_manager" && ctx.role !== "owner") throw await deny(ctx, req);   // 018
  // 017: WhatsApp chats switch: owner, or a GM for people at their branches (checked below); never stylists
  if (b.chat_access && ((ctx.role !== "owner" && !isGM(ctx)) || b.role === "stylist")) throw await deny(ctx, req);
  if (isManager(ctx)) {
    if (!editableRoles(ctx).includes(b.role)) throw await deny(ctx, req);
    if (wanted.some((br) => !ctx.branchIds.has(br))) throw fail("OTHER_BRANCH_OWNER_ONLY");
  }
  const temp = temporaryPassword();
  const hash = await bcrypt.hash(temp, 12);
  try {
    return await tx(async (c) => {
      const known = (await c.query("SELECT id FROM branches WHERE org_id=$1 AND archived_at IS NULL AND id = ANY($2)", [ctx.orgId, wanted])).rows;
      if (known.length !== wanted.length) throw fail("UNKNOWN_BRANCH", { fields: ["branch_ids"] });
      // the name is how the app shows and finds this person (like "ST1"): unique in the salon, and as a stylist id
      const taken = (await c.query(
        `SELECT 1 FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.org_id=$1 AND lower(u.display_name)=lower($2)
         UNION ALL SELECT 1 FROM staff WHERE lower(id)=lower($2)`, [ctx.orgId, b.name])).rows.length > 0;
      if (taken) throw fail("STAFF_NAME_TAKEN", { fields: ["name"] });
      if ((await c.query("SELECT 1 FROM users WHERE email=$1", [b.email])).rows.length) throw fail("EMAIL_TAKEN", { fields: ["email"] });
      const { rows: [u] } = await c.query(
        "INSERT INTO users (email, password_hash, display_name, must_change_password) VALUES ($1,$2,$3,true) RETURNING id", [b.email, hash, b.name]);
      const { rows: [m] } = await c.query(
        "INSERT INTO memberships (org_id, user_id, role, active, chat_access) VALUES ($1,$2,$3,true,$4) RETURNING id",
        [ctx.orgId, u.id, b.role, b.chat_access === true || b.role === "general_manager"]);
      await c.query(
        "INSERT INTO branch_access (org_id, membership_id, branch_id) SELECT $1, $2, x FROM unnest($3::text[]) x", [ctx.orgId, m.id, wanted]);
      if (b.role === "stylist")
        await c.query("INSERT INTO staff (id, org_id, membership_id, display_name) VALUES ($1,$2,$3,$1)", [b.name, ctx.orgId, m.id]);
      const who = b.role === "stylist" ? b.name : m.id;
      await audit(c, ctx, "staff", who, "created", null, { name: b.name, role: b.role, email: b.email, branch_ids: wanted });
      return { id: who, name: b.name, temporary_password: temp };
    });
  } catch (e) {
    if (e?.code === "23505" && e.constraint === "users_email_key") throw fail("EMAIL_TAKEN", { fields: ["email"] });
    if (e?.code === "23505" && e.constraint === "staff_pkey") throw fail("STAFF_NAME_TAKEN", { fields: ["name"] });
    throw e;
  }
}

// ---------- Branch Google review link (D13-G) ----------
// Only Google's own addresses: the link goes out to every customer on WhatsApp, so it must not point anywhere else.
const GOOGLE_HOSTS = new Set(["g.page", "maps.app.goo.gl", "goo.gl", "search.google.com", "www.google.com", "google.com", "maps.google.com", "g.co"]);
export function cleanReviewUrl(raw) {
  if (raw === null || raw === undefined || String(raw).trim() === "") return null;
  let u;
  try { u = new URL(String(raw).trim()); } catch { throw fail("VALIDATION_FAILED", { fields: ["url"], rule: "not a web address" }); }
  if (u.protocol !== "https:" || !GOOGLE_HOSTS.has(u.hostname.toLowerCase()) || u.username || u.password)
    throw fail("VALIDATION_FAILED", { fields: ["url"], rule: "must be an https Google review link" });
  const s = u.toString();
  if (s.length > 300) throw fail("VALIDATION_FAILED", { fields: ["url"], rule: "too long" });
  return s;
}

/** PUT /api/branches/:id/review-link { url | null } — owner, or that branch's manager (BM-2; was owner only, R-1). */
export async function setReviewLink(ctx, req, branchId, body) {
  await ownerOrManager(ctx, req);
  const b = parse(z.object({ url: z.string().max(400).nullable() }).strict(), body);
  const url = cleanReviewUrl(b.url);
  return tx(async (c) => {
    const old = (await c.query("SELECT google_review_url FROM branches WHERE id=$1 AND org_id=$2 FOR UPDATE", [branchId, ctx.orgId])).rows[0];
    if (!old) { await logDenied(ctx, req, 404); throw notFound(); }
    if (!ownBranch(ctx, branchId)) throw await deny(ctx, req);
    if (old.google_review_url !== url) {
      await c.query("UPDATE branches SET google_review_url=$3 WHERE id=$1 AND org_id=$2", [branchId, ctx.orgId, url]);
      await audit(c, ctx, "branch", branchId, "google_review_url", old.google_review_url, url);
    }
    return { ok: true, url };
  });
}

// ---------- Areas a branch serves (WhatsApp flow v2, migration 011) ----------
// The customer types an area on WhatsApp; the chat matches it against these to find the nearest branch.
const areaSchema = z.object({
  areas: z.array(z.string().trim().min(2).max(40).regex(/^[\p{L}\p{N}][\p{L}\p{N} .'’-]*$/u, "letters, digits, spaces, dots, hyphens")).max(30),
}).strict();

/** PUT /api/branches/:id/areas { areas: [text] } — owner, or that branch's manager (BM-2). Replaces the list. */
export async function setBranchAreas(ctx, req, branchId, body) {
  await ownerOrManager(ctx, req);
  const b = parse(areaSchema, body);
  const areas = [];
  for (const a of b.areas.map((x) => x.replace(/\s+/g, " "))) if (!areas.some((x) => x.toLowerCase() === a.toLowerCase())) areas.push(a);
  return tx(async (c) => {
    const br = (await c.query("SELECT id FROM branches WHERE id=$1 AND org_id=$2 AND archived_at IS NULL FOR UPDATE", [branchId, ctx.orgId])).rows[0];
    if (!br) { await logDenied(ctx, req, 404); throw notFound(); }
    if (!ownBranch(ctx, branchId)) throw await deny(ctx, req);
    const old = (await c.query("SELECT area FROM branch_areas WHERE org_id=$1 AND branch_id=$2 ORDER BY id", [ctx.orgId, branchId])).rows.map((r) => r.area);
    if (JSON.stringify(old) !== JSON.stringify(areas)) {
      await c.query("DELETE FROM branch_areas WHERE org_id=$1 AND branch_id=$2", [ctx.orgId, branchId]);
      for (const a of areas) await c.query("INSERT INTO branch_areas (org_id, branch_id, area) VALUES ($1,$2,$3)", [ctx.orgId, branchId, a]);
      await audit(c, ctx, "branch", branchId, "areas", old, areas);
    }
    return { ok: true, areas };
  });
}

/** PUT /api/staff/:id/chat-access {on} — 017: may this branch manager or receptionist use WhatsApp chats? Owner, or
 *  (018) a General manager for someone who works only at the GM's branches. Switching off sends the chats they were
 *  handling back to the bot at once. */
export async function setChatAccess(ctx, req, id, body) {
  if (!isGM(ctx)) await ownerOnly(ctx, req);
  const { on } = parse(z.object({ on: z.boolean() }).strict(), body);
  return tx(async (c) => {
    const p = (await c.query(
      `SELECT m.id AS membership_id, m.role, m.chat_access, s.id AS staff_id
         FROM memberships m LEFT JOIN staff s ON s.membership_id = m.id AND s.org_id = m.org_id
        WHERE m.org_id=$1 AND (s.id = $2 OR m.id = $2) FOR UPDATE OF m`, [ctx.orgId, String(id).slice(0, 64)])).rows[0];
    if (!p) { await logDenied(ctx, req, 404); throw notFound(); }
    if (isGM(ctx)) {
      const theirs = (await c.query("SELECT branch_id FROM branch_access WHERE org_id=$1 AND membership_id=$2", [ctx.orgId, p.membership_id])).rows.map((r) => r.branch_id);
      if (!theirs.some((br) => ctx.branchIds.has(br))) throw await deny(ctx, req);
      if (theirs.some((br) => !ctx.branchIds.has(br))) throw fail("SHARED_STAFF_OWNER_ONLY");   // also works at another branch
    }
    if (!["branch_manager", "receptionist"].includes(p.role)) throw fail("VALIDATION_FAILED", { chat_access: "Only branch managers and receptionists have this switch." });
    let released = 0;
    if (p.chat_access !== on) {
      await c.query("UPDATE memberships SET chat_access=$3 WHERE id=$1 AND org_id=$2", [p.membership_id, ctx.orgId, on]);
      await audit(c, ctx, "staff", p.staff_id ?? p.membership_id, "chat_access", p.chat_access, on);
      if (!on) released = await releaseChatsOf(c, ctx.orgId, p.membership_id);
    }
    return { ok: true, on, chats_handed_back: released };
  });
}

/** PUT /api/branches/:id/map — the branch's map point and the km it serves (016). Owner; a manager for their own branch. */
const mapSchema = z.object({
  lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180),
  range_km: z.number().min(0.5).max(50).refine((v) => Number.isInteger(v * 2), "steps of 0.5 km"),
}).strict().refine((b) => !(b.lat === 0 && b.lng === 0), "not a real point");
export async function setBranchMap(ctx, req, branchId, body) {
  await ownerOrManager(ctx, req);
  const b = parse(mapSchema, body);
  const point = { lat: Math.round(b.lat * 1e6) / 1e6, lng: Math.round(b.lng * 1e6) / 1e6 };
  return tx(async (c) => {
    const br = (await c.query("SELECT id, lat, lng, range_km FROM branches WHERE id=$1 AND org_id=$2 AND archived_at IS NULL FOR UPDATE", [branchId, ctx.orgId])).rows[0];
    if (!br) { await logDenied(ctx, req, 404); throw notFound(); }
    if (!ownBranch(ctx, branchId)) throw await deny(ctx, req);
    const old = { lat: br.lat, lng: br.lng, range_km: br.range_km == null ? null : Number(br.range_km) };
    const now = { ...point, range_km: b.range_km };
    if (JSON.stringify(old) !== JSON.stringify(now)) {
      await c.query("UPDATE branches SET lat=$3, lng=$4, range_km=$5 WHERE id=$1 AND org_id=$2", [branchId, ctx.orgId, point.lat, point.lng, b.range_km]);
      await audit(c, ctx, "branch", branchId, "map", old, now);
    }
    return { ok: true, ...now };
  });
}

/** GET /api/changes?entity=service|staff&id=… — the change trail of one service or person, newest first.
 *  Owner: any. Branch manager (BM-2): their branch's own services, and people who work at one of their branches. */
export async function changesFor(ctx, req, query) {
  await ownerOrManager(ctx, req);
  const q = parse(z.object({ entity: z.enum(["service", "staff"]), id: z.string().min(1).max(64) }).strict(), query);
  if (isManager(ctx)) {
    const branches = q.entity === "service"
      ? (await pool.query("SELECT branch_id FROM services WHERE id=$1 AND org_id=$2", [q.id, ctx.orgId])).rows.map((r) => r.branch_id)
      : (await pool.query(
        `SELECT a.branch_id FROM memberships m LEFT JOIN staff s ON s.membership_id = m.id AND s.org_id = m.org_id
           JOIN branch_access a ON a.membership_id = m.id WHERE m.org_id=$1 AND (s.id = $2 OR m.id = $2)`, [ctx.orgId, q.id])).rows.map((r) => r.branch_id);
    if (!branches.some((br) => br && ctx.branchIds.has(br))) throw await deny(ctx, req);
  }
  const { rows } = await pool.query(
    `SELECT c.field, c.old_value, c.new_value, c.at, coalesce(s.id, m.id) AS by
       FROM admin_changes c JOIN memberships m ON m.id = c.actor_membership_id AND m.org_id = c.org_id
       LEFT JOIN staff s ON s.membership_id = m.id
      WHERE c.org_id=$1 AND c.entity=$2 AND c.entity_id=$3 ORDER BY c.id DESC LIMIT 200`, [ctx.orgId, q.entity, q.id]);
  return rows.map((r) => ({ field: r.field, old: r.old_value, new: r.new_value, at: r.at, by: r.by }));
}

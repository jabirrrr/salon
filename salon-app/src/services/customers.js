// Remove a customer's personal details on request (021, go-live checklist step 1, developer 2026-12-09).
// The privacy notice promises "to see or delete your details, tell us at the desk"; this is how the salon keeps it.
// - Who: the owner (any customer), a general or branch manager (customers with a booking at, or added at, their
//   branches). Receptionists and stylists: never (403). Another salon's customer: 404.
// - Not while a booking is still open ('booked', upcoming or not yet marked): cancel or mark it first.
// - Erased: name ("Removed customer"), phone, gender, style note, photo consent, style photos, the WhatsApp chat and
//   its messages, the bot's place in the conversation, and the customer's own words in rating comments.
// - Kept, with nothing that identifies the person: past bookings (date, service, stylist, price, status, star
//   rating) and payments, so the salon's counts and "collected" stay right. Who removed them, when and the reason
//   go to admin_changes. All in one transaction: everything or nothing.
// If the same number writes on WhatsApp again later, the bot meets a new customer.
import { z } from "zod";
import { tx } from "../db/pool.js";
import { fail, forbidden, notFound } from "../lib/errors.js";
import { realNow } from "./clock.js";
import { logDenied, OWNER_OR_MANAGER } from "./context.js";
import { parse } from "./booking.js";

const schema = z.object({ reason: z.string().trim().min(3).max(200) }).strict();
export const REMOVED_NAME = "Removed customer";

/** POST /api/customers/:id/remove {reason} -> { ok: true } */
export async function removeCustomer(ctx, req, id, body) {
  if (!OWNER_OR_MANAGER.includes(ctx.role)) { await logDenied(ctx, req, 403); throw forbidden(); }
  const { reason } = parse(schema, body);
  let denied = null;
  const out = await tx(async (c) => {
    const cu = (await c.query("SELECT id, phone_e164, created_branch_id, removed_at FROM customers WHERE id=$1 AND org_id=$2 FOR UPDATE",
      [String(id), ctx.orgId])).rows[0];
    if (!cu) { denied = 404; return null; }
    if (ctx.role !== "owner") {                                  // F1: managers only for customers of their branches
      const mine = [...ctx.branchIds];
      const seen = (cu.created_branch_id && ctx.branchIds.has(cu.created_branch_id))
        || (await c.query("SELECT 1 FROM appointments WHERE org_id=$1 AND customer_id=$2 AND branch_id = ANY($3) LIMIT 1",
          [ctx.orgId, cu.id, mine])).rowCount > 0;
      if (!seen) { denied = 403; return null; }
    }
    if (cu.removed_at) throw fail("CUSTOMER_ALREADY_REMOVED");
    const open = (await c.query("SELECT count(*)::int AS n FROM appointments WHERE org_id=$1 AND customer_id=$2 AND status='booked'",
      [ctx.orgId, cu.id])).rows[0].n;
    if (open) throw fail("CUSTOMER_HAS_OPEN_BOOKINGS", { open_bookings: open });

    // WhatsApp: the chat (found by customer or by number), its messages, and the bot's place in the conversation
    const chatIds = (await c.query("SELECT id FROM whatsapp_chats WHERE org_id=$1 AND (customer_id=$2 OR sender_e164=$3)",
      [ctx.orgId, cu.id, cu.phone_e164])).rows.map((r) => r.id);
    await c.query("DELETE FROM whatsapp_messages WHERE org_id=$1 AND (customer_id=$2 OR chat_id = ANY($3::bigint[]))", [ctx.orgId, cu.id, chatIds]);
    await c.query("DELETE FROM whatsapp_chats WHERE org_id=$1 AND id = ANY($2::bigint[])", [ctx.orgId, chatIds]);
    if (cu.phone_e164) await c.query("DELETE FROM whatsapp_sessions WHERE org_id=$1 AND sender_e164=$2", [ctx.orgId, cu.phone_e164]);
    // style photos: the picture files and their records
    const keys = (await c.query("SELECT file_key FROM style_photos WHERE org_id=$1 AND customer_id=$2", [ctx.orgId, cu.id])).rows.map((r) => r.file_key);
    await c.query("DELETE FROM style_photos WHERE org_id=$1 AND customer_id=$2", [ctx.orgId, cu.id]);
    if (keys.length) await c.query("DELETE FROM style_photo_files WHERE org_id=$1 AND file_key = ANY($2)", [ctx.orgId, keys]);
    // the customer's own words after a visit (the star number stays)
    await c.query("UPDATE appointments SET rating_comment=NULL WHERE org_id=$1 AND customer_id=$2 AND rating_comment IS NOT NULL", [ctx.orgId, cu.id]);
    const at = realNow();
    await c.query(
      `UPDATE customers SET display_name=$3, phone_e164=NULL, gender=NULL, style_note=NULL, style_note_by=NULL,
              photo_consent=false, photo_consent_at=NULL, photo_consent_by=NULL, photo_consent_via=NULL,
              removed_at=$4, removed_by=$5
        WHERE id=$1 AND org_id=$2`, [cu.id, ctx.orgId, REMOVED_NAME, at, ctx.membershipId]);
    await c.query(
      `INSERT INTO admin_changes (org_id, actor_membership_id, entity, entity_id, field, old_value, new_value, at)
       VALUES ($1,$2,'customer',$3,'removed',NULL,$4,$5)`, [ctx.orgId, ctx.membershipId, cu.id, JSON.stringify({ reason }), at]);
    return { ok: true };
  });
  if (denied) { await logDenied(ctx, req, denied); throw denied === 404 ? notFound() : forbidden(); }
  return out;
}

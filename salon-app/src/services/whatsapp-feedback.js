// After-visit message on WhatsApp (decision D13-G, replaces the star rating of D13-W, developer 2026-11-26).
// Called right after staff mark a visit completed. Sends ONE thank-you per visit with the branch's Google review link
// (if the owner set one), the same for every customer: no rating first, so nobody is filtered ("review gating").
// Only to a customer who may chat (allow-list, or the W-LIVE switch), through the number the salon is linked to.
// A failure never undoes "completed". Never logged: phone numbers, names, message text.
import { pool } from "../db/pool.js";
import { config } from "../config.js";
import { sendText } from "./whatsapp-sender.js";
import { senderAllowed } from "./whatsapp-db.js";
import { isDemoNumber } from "./whatsapp-demo-numbers.js";

/** Which provider carries the salon's linked number: Kapso or Meta, or null if the number is neither. */
export function doorFor(phoneNumberId) {
  const w = config.whatsapp;
  if (phoneNumberId && phoneNumberId === w.kapsoPhoneNumberId) return "kapso";
  if (phoneNumberId && phoneNumberId === w.phoneNumberId) return "meta";
  return null;
}

/** @returns {Promise<"sent"|"skipped"|"failed">} */
export async function requestFeedback(orgId, appointmentId) {
  try {
    const a = (await pool.query(
      `SELECT a.id, a.customer_id, c.phone_e164, c.display_name AS customer, b.name AS branch, b.google_review_url, s.name AS service,
              st.display_name AS stylist, o.whatsapp_phone_number_id AS pnid
         FROM appointments a
         JOIN customers c ON c.id = a.customer_id AND c.org_id = a.org_id
         JOIN branches b ON b.id = a.branch_id AND b.org_id = a.org_id
         JOIN services s ON s.id = a.service_id AND s.org_id = a.org_id
         JOIN staff st ON st.id = a.staff_id AND st.org_id = a.org_id
         JOIN orgs o ON o.id = a.org_id
        WHERE a.id = $1 AND a.org_id = $2 AND a.status = 'completed' AND a.feedback_requested_at IS NULL`,
      [appointmentId, orgId])).rows[0];
    if (!a) return "skipped";                                           // not completed, or already asked
    const provider = doorFor(a.pnid);
    const demo = isDemoNumber(a.phone_e164);   // WhatsApp demo: the thank-you shows on the demo phone, nothing is sent
    if (!demo && (!provider || !senderAllowed(a.phone_e164))) return "skipped";    // salon not on WhatsApp, or customer may not chat

    // claim the ONE request atomically: two clicks at once still send once (BR-111)
    const claimed = await pool.query(
      "UPDATE appointments SET feedback_requested_at = now() WHERE id=$1 AND org_id=$2 AND feedback_requested_at IS NULL",
      [appointmentId, orgId]);
    if (claimed.rowCount !== 1) return "skipped";

    const text = `Thanks for visiting ${a.branch}, ${a.customer}! We hope you loved your ${a.service} with ${a.stylist}. 💇` +
      (a.google_review_url ? `\nIf you have a minute, please review us on Google: ${a.google_review_url}` : "");
    if (!demo) await sendText(a.pnid, a.phone_e164, text, provider);
    await pool.query(
      `INSERT INTO whatsapp_messages (org_id, direction, kind, customer_id, body, chat_id)
       VALUES ($1,'out','thank_you',$2,$3,(SELECT id FROM whatsapp_chats WHERE org_id=$1 AND sender_e164=$4))`,
      [orgId, a.customer_id, text, a.phone_e164]);
    return "sent";
  } catch (e) {
    console.error(`[whatsapp] feedback request failed: ${e?.name ?? "Error"} ${String(e?.message ?? "").slice(0, 40)}`);
    return "failed";
  }
}

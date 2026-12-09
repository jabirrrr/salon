// After-visit message on WhatsApp. Called right after staff mark a visit completed; ONE per visit.
// A3 (developer 2026-12-04): the thank-you, then "How would you rate <stylist>?" (1 ★★★★★ Excellent … 5 ★ Bad, 6 Skip)
// in the same message, and the chat waits in the "feedback" step (whatsapp-chat.js). The branch's Google review link
// comes in the closing message, the SAME for every star value and for Skip, so nobody is filtered ("review gating").
// (Before: D13-G sent the link in the thank-you, with no rating.) Real WhatsApp allows free text only within 24 hours
// of the customer's last message; templates are a later step.
// Only to a customer who may chat (allow-list, or the W-LIVE switch), through the number the salon is linked to.
// A failure never undoes "completed". Never logged: phone numbers, names, message text.
import { pool } from "../db/pool.js";
import { config } from "../config.js";
import { sendText } from "./whatsapp-sender.js";
import { senderAllowed, makeDeps } from "./whatsapp-db.js";
import { ratingQuestion } from "./whatsapp-chat.js";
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
      `SELECT a.id, a.customer_id, c.phone_e164, c.display_name AS customer, b.name AS branch, s.name AS service,
              st.display_name AS stylist, o.whatsapp_phone_number_id AS pnid
         FROM appointments a
         JOIN customers c ON c.id = a.customer_id AND c.org_id = a.org_id
         JOIN branches b ON b.id = a.branch_id AND b.org_id = a.org_id
         JOIN services s ON s.id = a.service_id AND s.org_id = a.org_id
         JOIN staff st ON st.id = a.staff_id AND st.org_id = a.org_id
         JOIN orgs o ON o.id = a.org_id
        WHERE a.id = $1 AND a.org_id = $2 AND a.status = 'completed' AND a.feedback_requested_at IS NULL
          AND c.removed_at IS NULL`,   // 021: a removed customer has no number and gets nothing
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

    const text = `Thanks for visiting ${a.branch}, ${a.customer}! We hope you loved your ${a.service} with ${a.stylist}. 💇\n` +
      ratingQuestion(a.stylist);
    if (!demo) await sendText(a.pnid, a.phone_e164, text, provider);
    await pool.query(
      `INSERT INTO whatsapp_messages (org_id, direction, kind, customer_id, body, chat_id)
       VALUES ($1,'out','feedback_request',$2,$3,(SELECT id FROM whatsapp_chats WHERE org_id=$1 AND sender_e164=$4))`,
      [orgId, a.customer_id, text, a.phone_e164]);
    // the chat now waits for the stars (any other message is answered normally and the question lapses)
    await makeDeps({ id: orgId }).saveSession(a.phone_e164, "feedback", { appointmentId: a.id, stylist: a.stylist });
    return "sent";
  } catch (e) {
    console.error(`[whatsapp] feedback request failed: ${e?.name ?? "Error"} ${String(e?.message ?? "").slice(0, 40)}`);
    return "failed";
  }
}

// WhatsApp takeover (developer decision 2026-12-01, migration 015).
// Every allow-listed chat is kept as a "chat": the customer's messages (text erased after 30 days), the bot's replies
// and staff replies. Staff (owner, branch manager, receptionist) can take over: the bot is quiet until they hand back,
// or until 30 minutes pass with no staff reply. A customer can ask for a person ("talk to a person"): the chat is
// flagged and the bot stays quiet for 30 minutes. Staff may send free text only within WhatsApp's 24-hour window.
// Never logged: phone numbers, names, message text.
import { pool } from "../db/pool.js";
import { fail, forbidden, notFound } from "../lib/errors.js";
import { logDenied } from "./context.js";
import { sendText } from "./whatsapp-sender.js";
import { senderAllowed } from "./whatsapp-db.js";
import { doorFor } from "./whatsapp-feedback.js";
import { isDemoNumber } from "./whatsapp-demo-numbers.js";

export const QUIET_MINUTES = 30;
export const KEEP_DAYS = 30;
export const PERSON_REPLY = "Someone from the salon will reply here shortly. You can keep writing here.";

/** "talk to a person", "speak with someone", "human", "staff" … (the whole message, or a clear request inside it). */
export function asksForPerson(text) {
  const t = String(text ?? "").trim().toLowerCase().replace(/[!.?]+$/g, "");
  if (/^(a )?(human|person|agent|staff|real person|representative|receptionist)( please)?$/.test(t)) return true;
  return /\b(talk|speak|chat)\s+(to|with)\s+(a |an |the |some )?(person|human|someone|somebody|staff|agent|receptionist|real person)\b/.test(t);
}

/** What the customer's message says, for staff to read: the typed text, or the title of a tapped button / list row. */
export function displayText(m) {
  const t = m?.type === "text" ? m.text?.body
    : m?.type === "interactive" ? (m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title
      ?? m.interactive?.button_reply?.id ?? m.interactive?.list_reply?.id)
    : m?.type === "button" ? (m.button?.text ?? m.button?.payload)
    : m?.type === "location" ? "📍 Location shared"                    // the point itself is never stored (016)
    : null;
  return typeof t === "string" && t.trim() ? t.slice(0, 1000) : `(${String(m?.type ?? "message").slice(0, 20)})`;
}

/** 30-day rule: the customer's message text is erased (the row stays, for counts and the once-only check). */
export async function eraseOldText(orgId) {
  await pool.query(
    `UPDATE whatsapp_messages SET body = NULL
      WHERE org_id=$1 AND direction='in' AND body IS NOT NULL AND created_at < now() - make_interval(days => $2)`, [orgId, KEEP_DAYS]);
}

// Status from the row, using the database clock: person = staff have it; waiting = asked for a person; bot.
const STATUS_SQL = `
  CASE WHEN c.handled_by IS NOT NULL AND greatest(c.handled_at, c.last_staff_at) > now() - make_interval(mins => ${QUIET_MINUTES}) THEN 'person'
       WHEN c.needs_person_at IS NOT NULL THEN 'waiting'
       ELSE 'bot' END`;

/**
 * A customer's message arrived (already de-duplicated by Meta's id). Saves it in the chat and says whether the bot answers.
 * @returns {{ chat: object, bot: boolean, askedForPerson: boolean }}
 */
export async function noteInbound(orgId, sender, messageRowId, text, rawText) {
  const chat = (await pool.query(
    `INSERT INTO whatsapp_chats (org_id, sender_e164, customer_id, last_in_at, last_message_at)
     VALUES ($1, $2, (SELECT id FROM customers WHERE org_id=$1 AND phone_e164=$2), now(), now())
     ON CONFLICT (org_id, sender_e164) DO UPDATE
       SET last_in_at = now(), last_message_at = now(),
           customer_id = COALESCE((SELECT id FROM customers WHERE org_id=$1 AND phone_e164=$2), whatsapp_chats.customer_id)
     RETURNING *, (handled_by IS NOT NULL AND greatest(handled_at, last_staff_at) > now() - make_interval(mins => ${QUIET_MINUTES})) AS staff_active,
               (needs_person_at IS NOT NULL AND needs_person_at > now() - make_interval(mins => ${QUIET_MINUTES})
                 AND (last_staff_at IS NULL OR last_staff_at < needs_person_at)) AS person_pending`, [orgId, sender])).rows[0];
  await pool.query("UPDATE whatsapp_messages SET chat_id=$3, body=$4, customer_id=$5 WHERE id=$1 AND org_id=$2",
    [messageRowId, orgId, chat.id, text, chat.customer_id]);
  await eraseOldText(orgId);

  if (chat.staff_active) return { chat, bot: false, askedForPerson: false };
  if (chat.handled_by) await handBackToBot(orgId, chat.id, sender);   // 30 quiet minutes: the bot answers again, from the start
  if (asksForPerson(rawText)) {
    await pool.query("UPDATE whatsapp_chats SET needs_person_at = now() WHERE id=$1 AND org_id=$2", [chat.id, orgId]);
    return { chat, bot: false, askedForPerson: true };
  }
  if (chat.person_pending) return { chat, bot: false, askedForPerson: false };   // asked for a person: wait for staff, for 30 minutes
  return { chat, bot: true, askedForPerson: false };
}

/** The bot or a staff member sent a message in this chat. */
export async function noteOutbound(orgId, chatId, { kind, customerId, body, sentBy = null }) {
  await pool.query(
    "INSERT INTO whatsapp_messages (org_id, direction, kind, customer_id, body, chat_id, sent_by) VALUES ($1,'out',$2,$3,$4,$5,$6)",
    [orgId, kind, customerId ?? null, body, chatId, sentBy]);
  await pool.query("UPDATE whatsapp_chats SET last_message_at = now() WHERE id=$1 AND org_id=$2", [chatId, orgId]);
}

/** After the bot answered: remember the customer and the branch they chose (it decides which branch's staff see the chat). */
export async function afterBot(orgId, chatId, sender, customerId) {
  await pool.query(
    `UPDATE whatsapp_chats c SET customer_id = COALESCE($3, c.customer_id),
            branch_id = COALESCE((SELECT b.id FROM whatsapp_sessions s JOIN branches b ON b.org_id = s.org_id AND b.id = s.context->'branch'->>'id'
                                   WHERE s.org_id = c.org_id AND s.sender_e164 = $4), c.branch_id)
      WHERE c.id=$1 AND c.org_id=$2`, [chatId, orgId, customerId ?? null, sender]);
}

/** CHG-1: the customer asked to change a booking: "Needs a person" for that booking's branch; the bot waits 30 minutes. */
export async function needPersonFor(orgId, chatId, branchId) {
  await pool.query("UPDATE whatsapp_chats SET needs_person_at = now(), branch_id = COALESCE($3, branch_id) WHERE id=$1 AND org_id=$2",
    [chatId, orgId, branchId ?? null]);
}

async function handBackToBot(orgId, chatId, sender) {
  await pool.query("UPDATE whatsapp_chats SET handled_by=NULL, handled_at=NULL, needs_person_at=NULL WHERE id=$1 AND org_id=$2", [chatId, orgId]);
  // the bot starts again from the menu, not from the middle of an old booking
  await pool.query("DELETE FROM whatsapp_sessions WHERE org_id=$1 AND sender_e164=$2", [orgId, sender]);
}

// ---------------- staff side ----------------

const DESK = ["owner", "general_manager", "branch_manager", "receptionist"];
// 017: and only people the owner allowed (the owner always)
async function deskOnly(ctx, req) { if (!DESK.includes(ctx.role) || !ctx.chatAccess) { await logDenied(ctx, req, 403); throw forbidden(); } }

/** 017: someone lost access — the chats they were handling go back to the bot at once (from the menu). */
export async function releaseChatsOf(c, orgId, membershipId) {
  const rows = (await c.query(
    "UPDATE whatsapp_chats SET handled_by=NULL, handled_at=NULL WHERE org_id=$1 AND handled_by=$2 RETURNING sender_e164", [orgId, membershipId])).rows;
  for (const r of rows) await c.query("DELETE FROM whatsapp_sessions WHERE org_id=$1 AND sender_e164=$2", [orgId, r.sender_e164]);
  return rows.length;
}

// The chat's branch: the one chosen in the chat, else the branch of the customer's latest booking (null = not known yet)
const BRANCH_SQL = `COALESCE(c.branch_id, (SELECT a.branch_id FROM appointments a WHERE a.org_id = c.org_id AND a.customer_id = c.customer_id
                                          ORDER BY a.start_at DESC LIMIT 1))`;
// Owner: every chat. Manager / receptionist: their branches' chats and chats with no branch yet.
const mayOpen = (ctx, branchId) => ctx.role === "owner" || !branchId || ctx.branchIds.has(branchId);

const CHAT_SELECT = `
  SELECT c.id, c.sender_e164, c.customer_id, cu.display_name AS customer, ${BRANCH_SQL} AS branch_id, c.last_in_at, c.last_message_at,
         c.handled_by, mu.display_name AS handled_by_name, c.needs_person_at, ${STATUS_SQL} AS status,
         (c.last_in_at IS NOT NULL AND c.last_in_at > now() - interval '24 hours') AS can_reply,
         (SELECT json_build_object('direction', x.direction, 'body', x.body, 'kind', x.kind, 'at', x.created_at)
            FROM whatsapp_messages x WHERE x.chat_id = c.id AND x.org_id = c.org_id ORDER BY x.created_at DESC, x.id DESC LIMIT 1) AS last
    FROM whatsapp_chats c
    LEFT JOIN customers cu ON cu.org_id = c.org_id AND cu.id = c.customer_id
    LEFT JOIN memberships m ON m.org_id = c.org_id AND m.id = c.handled_by
    LEFT JOIN users mu ON mu.id = m.user_id`;

const shape = (r) => ({
  id: String(r.id), phone: r.sender_e164, customerId: r.customer_id, customer: r.customer ?? null, branch: r.branch_id ?? null,
  demo: isDemoNumber(r.sender_e164),   // WhatsApp demo page (nothing reaches a phone)
  status: r.status, handledBy: r.handled_by_name ?? null, handledByMe: false, canReply: r.can_reply,
  lastInAt: r.last_in_at, lastAt: r.last_message_at, last: r.last ?? null, needsPersonAt: r.needs_person_at,
});

export async function listChats(ctx, req) {
  await deskOnly(ctx, req);
  await eraseOldText(ctx.orgId);
  const rows = (await pool.query(`${CHAT_SELECT} WHERE c.org_id=$1 ORDER BY c.last_message_at DESC LIMIT 100`, [ctx.orgId])).rows;
  const chats = rows.filter((r) => mayOpen(ctx, r.branch_id)).map((r) => ({ ...shape(r), handledByMe: r.handled_by === ctx.membershipId }));
  return { chats, waiting: chats.filter((c) => c.status === "waiting").length };
}

/** One chat this person may open: another salon's chat is 404, another branch's is 403 (both logged). */
async function loadChat(ctx, req, id) {
  await deskOnly(ctx, req);
  const r = /^\d{1,18}$/.test(String(id)) ? (await pool.query(`${CHAT_SELECT} WHERE c.org_id=$1 AND c.id=$2`, [ctx.orgId, id])).rows[0] : null;
  if (!r) { await logDenied(ctx, req, 404); throw notFound(); }
  if (!mayOpen(ctx, r.branch_id)) { await logDenied(ctx, req, 403); throw forbidden(); }
  return r;
}

export async function openChat(ctx, req, id) {
  const r = await loadChat(ctx, req, id);
  await eraseOldText(ctx.orgId);
  const messages = (await pool.query(
    `SELECT x.id, x.direction, x.kind, x.body, x.created_at, mu.display_name AS sent_by
       FROM whatsapp_messages x LEFT JOIN memberships m ON m.org_id = x.org_id AND m.id = x.sent_by
       LEFT JOIN users mu ON mu.id = m.user_id
      WHERE x.org_id=$1 AND x.chat_id=$2 ORDER BY x.created_at DESC, x.id DESC LIMIT 200`, [ctx.orgId, r.id])).rows.reverse();
  return {
    chat: { ...shape(r), handledByMe: r.handled_by === ctx.membershipId },
    messages: messages.map((x) => ({ id: String(x.id), from: x.direction === "in" ? "customer" : x.sent_by ? "staff" : "bot",
      by: x.sent_by ?? null, text: x.body, at: x.created_at })),
  };
}

export async function takeOver(ctx, req, id) {
  const r = await loadChat(ctx, req, id);
  await pool.query("UPDATE whatsapp_chats SET handled_by=$3, handled_at=now(), last_staff_at=now(), needs_person_at=NULL WHERE id=$1 AND org_id=$2",
    [r.id, ctx.orgId, ctx.membershipId]);
  return openChat(ctx, req, id);
}

export async function handBack(ctx, req, id) {
  const r = await loadChat(ctx, req, id);
  await handBackToBot(ctx.orgId, r.id, r.sender_e164);
  return openChat(ctx, req, id);
}

export async function staffReply(ctx, req, id, text) {
  const r = await loadChat(ctx, req, id);
  if (!r.can_reply) throw fail("CHAT_WINDOW_CLOSED");
  const pnid = (await pool.query("SELECT whatsapp_phone_number_id AS pnid FROM orgs WHERE id=$1", [ctx.orgId])).rows[0]?.pnid;
  const provider = doorFor(pnid);
  const demo = isDemoNumber(r.sender_e164);   // demo chat: the reply shows on the demo page only
  if (!demo && (!provider || !senderAllowed(r.sender_e164))) throw fail("CHAT_NOT_ALLOWED");
  // taking over first: the bot is quiet before the message leaves
  await pool.query("UPDATE whatsapp_chats SET handled_by=$3, handled_at=CASE WHEN handled_by=$3 THEN handled_at ELSE now() END, last_staff_at=now(), needs_person_at=NULL WHERE id=$1 AND org_id=$2",
    [r.id, ctx.orgId, ctx.membershipId]);
  if (!demo) try { await sendText(pnid, r.sender_e164, text, provider); }
  catch (e) { console.error(`[whatsapp] staff reply failed: ${String(e.message).slice(0, 40)}`); throw fail("CHAT_SEND_FAILED"); }
  await noteOutbound(ctx.orgId, r.id, { kind: "staff", customerId: r.customer_id, body: text, sentBy: ctx.membershipId });
  return openChat(ctx, req, id);
}

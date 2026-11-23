// Meta's WhatsApp webhook (API contracts §2.7, decision WA-1). Mounted by mountWhatsappDoor(app) in src/app.js
// BEFORE the Origin check and BEFORE express.json: Meta is not a browser and we need the RAW bytes to verify the signature.
//
// Order of trust: signature valid -> phone_number_id picks the salon -> sender must be on WHATSAPP_ALLOWED_SENDERS
//                 -> message id handled once -> chat engine -> reply. Nothing is read from the body before the signature.
// Never logged or returned: tokens, secrets, message text, phone numbers.
import express from "express";
import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { config } from "../config.js";
import { pool } from "../db/pool.js";
import { handleMessage } from "../services/whatsapp-chat.js";
import { makeDeps, orgByPhoneNumberId } from "../services/whatsapp-db.js";
import { sendText } from "../services/whatsapp-sender.js";

// ---- constant-time helpers ----
const sha = (s) => createHash("sha256").update(String(s)).digest();
const safeEqual = (a, b) => timingSafeEqual(sha(a), sha(b));   // hashing first: equal length, so the compare never leaks a length

/** Settings the door cannot work without. Names only, never values. */
export function missingSettings() {
  const w = config.whatsapp;
  const need = { META_VERIFY_TOKEN: w.verifyToken, META_APP_SECRET: w.appSecret, META_PHONE_NUMBER_ID: w.phoneNumberId };
  if (!config.isTest) need.META_ACCESS_TOKEN = w.accessToken;
  return Object.keys(need).filter((k) => !need[k]);
}
let warnedMissing = false;
const refuseWhenUnset = (req, res, next) => {
  const missing = missingSettings();
  if (!missing.length) return next();
  if (!warnedMissing) { warnedMissing = true; console.error(`[whatsapp] door is OFF: missing setting(s) ${missing.join(", ")}`); }
  res.status(503).json({ error: "503", message: "WhatsApp is not set up on this server." });
};

// ---- bad-signature limiter: 20 per 10 minutes per address, then 429; log at most once a minute ----
const bad = new Map();
const WINDOW_MS = 10 * 60 * 1000, MAX_BAD = 20;
let lastLog = 0, suppressed = 0;
const tooMany = (ip) => { const e = bad.get(ip); return !!e && e.resetAt > Date.now() && e.count >= MAX_BAD; };
function noteBad(ip) {
  if (bad.size > 1000) bad.clear();
  const e = bad.get(ip);
  if (!e || e.resetAt <= Date.now()) bad.set(ip, { count: 1, resetAt: Date.now() + WINDOW_MS }); else e.count++;
  suppressed++;
  if (Date.now() - lastLog > 60_000) {
    console.warn(`[whatsapp] webhook rejected: missing or wrong signature (${suppressed} since last log)`);   // no body, no header value
    lastLog = Date.now(); suppressed = 0;
  }
}
/** Tests only */
export const resetLimiter = () => { bad.clear(); lastLog = 0; suppressed = 0; };

function signatureOk(raw, header) {
  const m = /^sha256=([0-9a-f]{64})$/i.exec(String(header ?? ""));
  if (!m || !Buffer.isBuffer(raw)) return false;
  const expected = createHmac("sha256", config.whatsapp.appSecret).update(raw).digest();
  const given = Buffer.from(m[1], "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

// ---- GET: Meta's set-up check ----
function verify(req, res) {
  const { "hub.mode": mode, "hub.verify_token": token, "hub.challenge": challenge } = req.query;
  if (mode === "subscribe" && typeof token === "string" && typeof challenge === "string" && challenge.length <= 200
      && safeEqual(token, config.whatsapp.verifyToken)) {
    return res.status(200).type("text/plain").send(challenge);
  }
  res.status(403).json({ error: "403", message: "Not allowed." });
}

// ---- POST: a message from Meta ----
const digitsToE164 = (from) => (/^\d{8,15}$/.test(String(from ?? "")) ? `+${from}` : null);
function textOf(m) {
  const t = m?.type === "text" ? m.text?.body
    : m?.type === "interactive" ? (m.interactive?.button_reply?.id ?? m.interactive?.list_reply?.id)
    : m?.type === "button" ? m.button?.payload : "";
  return typeof t === "string" ? t.slice(0, 500) : "";
}

async function processMessage(org, m) {
  const sender = digitsToE164(m?.from);
  if (typeof m?.id !== "string" || m.id.length > 200) return;
  if (!sender || !config.whatsapp.allowedSenders.includes(sender)) {
    console.warn("[whatsapp] sender not allowed");           // no number, no text, nothing stored (APP-15)
    return;
  }
  // each Meta message id once per salon (audit S2): the second insert does nothing
  const first = await pool.query(
    `INSERT INTO whatsapp_messages (org_id, direction, wamid, kind) VALUES ($1,'in',$2,$3)
     ON CONFLICT (org_id, wamid) WHERE direction = 'in' DO NOTHING`, [org.id, m.id, String(m.type ?? "").slice(0, 20)]);
  if (first.rowCount === 0) return;

  const phoneNumberId = config.whatsapp.phoneNumberId;
  try {
    const { replies, customerId } = await handleMessage(makeDeps(org), sender, textOf(m));
    for (const r of replies) {
      try { await sendText(phoneNumberId, sender, r.text); }
      catch (e) { console.error(`[whatsapp] send failed: ${String(e.message).slice(0, 60)}`); continue; }
      await pool.query("INSERT INTO whatsapp_messages (org_id, direction, kind, customer_id, body) VALUES ($1,'out',$2,$3,$4)",
        [org.id, r.kind, customerId ?? null, r.text]);
    }
  } catch (e) {
    // a bug or a database blip: log the kind only (a database message can contain a phone number), then a polite note
    console.error(`[whatsapp] handling failed: ${e?.name ?? "Error"} ${e?.code ?? ""}`);
    await sendText(phoneNumberId, sender, "Sorry, something went wrong. Please try again in a moment.").catch(() => {});
  }
}

async function receive(req, res) {
  if (tooMany(req.ip)) return res.status(429).json({ error: "429", message: "Too many requests." });
  if (!signatureOk(req.body, req.get("X-Hub-Signature-256"))) {
    noteBad(req.ip);
    return res.status(401).json({ error: "401", message: "Not allowed." });          // nothing parsed, nothing stored
  }
  let payload;
  try { payload = JSON.parse(req.body.toString("utf8")); } catch { return res.status(400).json({ error: "VALIDATION_FAILED", message: "Please send valid JSON." }); }

  for (const entry of Array.isArray(payload?.entry) ? payload.entry : []) {
    for (const change of Array.isArray(entry?.changes) ? entry.changes : []) {
      const v = change?.value;
      if (!Array.isArray(v?.messages)) continue;                                    // status updates (sent/delivered/read) are ignored
      // the salon comes from Meta's phone_number_id (only now that the signature is valid), never from a name or number in the text
      if (!v.metadata || v.metadata.phone_number_id !== config.whatsapp.phoneNumberId) { console.warn("[whatsapp] unknown phone_number_id"); continue; }
      const org = await orgByPhoneNumberId(v.metadata.phone_number_id);
      if (!org) { console.warn("[whatsapp] no salon is linked to this phone_number_id"); continue; }
      for (const m of v.messages) await processMessage(org, m);
    }
  }
  res.sendStatus(200);                                                              // after the work: on serverless, work after the reply may never run
}

/** The ONE wiring point. Call it in app.js right after the noStore line, before the Origin check and express.json. */
export function mountWhatsappDoor(app) {
  const router = express.Router();
  router.get("/webhook", refuseWhenUnset, verify);
  router.post("/webhook", refuseWhenUnset, express.raw({ type: "application/json", limit: "100kb" }), (req, res, next) => receive(req, res).catch(next));
  // body too large / unreadable: a clear 4xx, not a logged 500
  // eslint-disable-next-line no-unused-vars
  router.use((err, req, res, next) => res.status(err?.status >= 400 && err.status < 500 ? err.status : 500).json({ error: String(err?.status ?? 500), message: "Request not accepted." }));
  app.use("/api/whatsapp", router);
}

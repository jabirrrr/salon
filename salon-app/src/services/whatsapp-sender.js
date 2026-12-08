// Sends one WhatsApp text through Meta's Graph API. In tests (NODE_ENV=test) a fake records the messages: no network.
// The access token is read here only to build the request header; it is never logged or returned.
import { config } from "../config.js";
import { isDemoNumber } from "./whatsapp-demo-numbers.js";

const sentInTests = [];
/** Tests only: what the fake sender "sent". */
export const fakeOutbox = {
  all: () => sentInTests.slice(),
  clear: () => { sentInTests.length = 0; },
};
let failNext = false;
/** Tests only: make the next send fail, to prove a failed send is survivable. */
export const fakeFailNext = () => { failNext = true; };

/** Where to send and how to sign in. Kapso (decision KAP-1) takes Meta's exact body at its own address, with X-API-Key. */
export function route(phoneNumberId, provider = config.whatsapp.provider) {
  const w = config.whatsapp;
  if (provider === "kapso") {
    if (!w.kapsoApiKey) throw new Error("send failed: KAPSO_API_KEY not set");
    return { url: `https://api.kapso.ai/meta/whatsapp/v24.0/${encodeURIComponent(phoneNumberId)}/messages`, headers: { "X-API-Key": w.kapsoApiKey } };
  }
  if (provider !== "meta") throw new Error("send failed: WHATSAPP_PROVIDER must be meta or kapso");
  if (!w.accessToken) throw new Error("send failed: access token not set");
  return { url: `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`, headers: { Authorization: `Bearer ${w.accessToken}` } };
}

/**
 * Buttons (decision KAP-2): the chat engine ends a reply with numbered choices ("1 Book\n2 My bookings").
 * Turn them into WhatsApp interactive messages whose ids are those same numbers, so a tap = typing the number
 * and the chat engine needs no change. 1–3 short choices -> reply buttons; up to 10 -> a list; else null (plain text).
 */
const clip = (s, n) => (s.length <= n ? s : s.slice(0, n - 1) + "…");
export function toInteractive(text) {
  const lines = String(text).split("\n").filter((l) => !/^\(Reply with a number\)$/.test(l.trim()));
  const options = [];
  while (lines.length) {
    const m = /^(\d{1,2}) (.+)$/.exec(lines[lines.length - 1].trim());
    if (!m) break;
    options.unshift({ id: m[1], label: m[2].trim() });
    lines.pop();
  }
  if (!options.length || options.length > 10 || options.some((o, i) => o.id !== String(i + 1))) return null;
  const body = lines.join("\n").trim() || "Please choose:";
  if (body.length > 1024) return null;
  if (options.length <= 3 && options.every((o) => o.label.length <= 20)) {
    return { type: "button", body: { text: body },
      action: { buttons: options.map((o) => ({ type: "reply", reply: { id: o.id, title: o.label } })) } };
  }
  return { type: "list", body: { text: body },
    action: { button: "Choose", sections: [{ title: "Options", rows: options.map((o) => ({ id: o.id, ...row(o.label) })) }] } };
}
// a list row: title max 24, description max 72. "Chrompet (2 Sample Road, Chrompet)" -> title "Chrompet", description the address
function row(label) {
  if (label.length <= 24) return { title: label };
  const m = /^(.+?) \((.+)\)$/.exec(label);
  if (m) return { title: clip(m[1], 24), description: clip(m[2], 72) };
  // "Sun 29 Nov · 6:30 PM · ST3" (v2 time list) -> title "Sun 29 Nov · 6:30 PM", description "ST3"
  const parts = label.split(" · ");
  let n = 0;
  while (n < parts.length && parts.slice(0, n + 1).join(" · ").length <= 24) n++;
  if (n > 0 && n < parts.length) return { title: parts.slice(0, n).join(" · "), description: clip(parts.slice(n).join(" · "), 72) };
  return { title: clip(label, 24), description: clip(label, 72) };
}

/**
 * A link button (payments, developer 2026-12-08: "like buttons in the chats"): a message whose last two lines are a
 * short label (at most 20 characters, WhatsApp's limit) and an https link becomes WhatsApp's "cta_url" message: the
 * text above, with one button that opens the link. Only when the sender asks for it (sendText … { linkButton: true }).
 * If WhatsApp refuses it, the same text goes as plain text, label and link on their own lines, so nothing is lost.
 */
export function toLinkButton(text) {
  const lines = String(text).split("\n");
  if (lines.length < 3) return null;
  const url = lines[lines.length - 1].trim();
  const label = lines[lines.length - 2].trim();
  if (!/^https:\/\/\S+$/.test(url) || !label || label.length > 20) return null;
  const body = lines.slice(0, -2).join("\n").trim();
  if (!body || body.length > 1024) return null;
  return { type: "cta_url", body: { text: body }, action: { name: "cta_url", parameters: { display_text: label, url } } };
}

async function post(phoneNumberId, provider, payload) {
  const { url, headers } = route(phoneNumberId, provider);
  const res = await fetch(url, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    // Meta's error CODE numbers only (e.g. 190 token expired, 131042 payment method, 131030 number not allowed,
    // 100 wrong id / permission) so the log says what to fix. Never its message text, a phone number or the token.
    const e = (await res.json().catch(() => ({})))?.error ?? {};
    const num = (x) => (Number.isInteger(x) ? x : null);
    const code = [num(e.code), num(e.error_subcode)].filter((x) => x !== null).join("/");
    throw new Error(`send failed ${res.status}${code ? ` code ${code}` : ""}`);
  }
  const j = await res.json().catch(() => ({}));
  return { id: j?.messages?.[0]?.id ?? null };
}

/**
 * @param {{ linkButton?: boolean }} [opts] linkButton: send the last two lines (label, https link) as a button (toLinkButton)
 * @returns {Promise<{ id: string|null }>} Meta's message id when known. Throws Error("send failed <status>") — no body, no token.
 */
export async function sendText(phoneNumberId, toE164, body, provider, { linkButton = false } = {}) {
  const to = String(toE164).replace(/\D/g, "");
  if (isDemoNumber(to)) return { id: null };   // WhatsApp demo: its fake numbers never leave the server
  if (config.isTest) {
    if (failNext) { failNext = false; throw new Error("send failed (fake)"); }
    sentInTests.push({ phoneNumberId, to: `+${to}`, body, provider: provider ?? config.whatsapp.provider,
      interactive: linkButton ? toLinkButton(body) : toInteractive(body) });
    return { id: null };
  }
  const text = { messaging_product: "whatsapp", to, type: "text", text: { body, preview_url: false } };
  const interactive = linkButton ? toLinkButton(body) : toInteractive(body);
  if (interactive) {
    try { return await post(phoneNumberId, provider, { messaging_product: "whatsapp", to, type: "interactive", interactive }); }
    catch (e) { console.warn(`[whatsapp] buttons refused, sending plain text: ${String(e.message).slice(0, 40)}`); }
  }
  return post(phoneNumberId, provider, text);
}

// Sends one WhatsApp text through Meta's Graph API. In tests (NODE_ENV=test) a fake records the messages: no network.
// The access token is read here only to build the request header; it is never logged or returned.
import { config } from "../config.js";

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
export function route(phoneNumberId) {
  const w = config.whatsapp;
  if (w.provider === "kapso") {
    if (!w.kapsoApiKey) throw new Error("send failed: KAPSO_API_KEY not set");
    return { url: `https://api.kapso.ai/meta/whatsapp/v24.0/${encodeURIComponent(phoneNumberId)}/messages`, headers: { "X-API-Key": w.kapsoApiKey } };
  }
  if (w.provider !== "meta") throw new Error("send failed: WHATSAPP_PROVIDER must be meta or kapso");
  if (!w.accessToken) throw new Error("send failed: access token not set");
  return { url: `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`, headers: { Authorization: `Bearer ${w.accessToken}` } };
}

/** @returns {Promise<{ id: string|null }>} Meta's message id when known. Throws Error("send failed <status>") — no body, no token. */
export async function sendText(phoneNumberId, toE164, body) {
  const to = String(toE164).replace(/\D/g, "");
  if (config.isTest) {
    if (failNext) { failNext = false; throw new Error("send failed (fake)"); }
    sentInTests.push({ phoneNumberId, to: `+${to}`, body });
    return { id: null };
  }
  const { url, headers } = route(phoneNumberId);
  const res = await fetch(url, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body, preview_url: false } }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`send failed ${res.status}`);
  const j = await res.json().catch(() => ({}));
  return { id: j?.messages?.[0]?.id ?? null };
}

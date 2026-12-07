// Razorpay Payment Links (019, decision PAY-1). The only file that talks to Razorpay.
// API (razorpay.com/docs, read 2026-12-07): POST /v1/payment_links, GET /v1/payment_links/:id,
// POST /v1/payment_links/:id/cancel, Basic auth key_id:key_secret; amounts in paise (min 100); reference_id ≤ 40
// characters and unique per account; expire_by ≥ 15 minutes ahead. Webhooks: X-Razorpay-Signature = HMAC-SHA256 hex
// of the RAW body with the webhook secret; x-razorpay-event-id for de-duplication.
// Nothing personal is ever sent: no customer name, phone or email (Razorpay's page asks the payer itself).
// In tests (NODE_ENV=test) a fake answers instead: no network. Keys are never logged or returned.
import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "../config.js";

/** "ready" | "off" (no keys) | "live_locked" (a live key without PAYMENTS_LIVE=yes). */
export function onlineState() {
  const p = config.payments;
  if (!p.keyId || !p.keySecret) return "off";
  if (p.live && !p.liveAllowed) return "live_locked";
  return "ready";
}

// ---------- the fake (tests only) ----------
const fake = { links: new Map(), refs: new Set(), calls: [], n: 0, failNext: false };
export const fakeRazorpay = {
  calls: () => fake.calls.map((c) => structuredClone(c)),
  clear: () => { fake.calls.length = 0; },
  link: (id) => (fake.links.has(id) ? structuredClone(fake.links.get(id)) : null),
  failNext: () => { fake.failNext = true; },
  /** The customer pays the link on Razorpay's page. */
  pay(id, method = "upi") {
    const l = fake.links.get(id);
    l.status = "paid";
    l.payments = [{ payment_id: `pay_fake${++fake.n}`, method, amount: l.amount, status: "captured" }];
    return structuredClone(l);
  },
  expire(id) { fake.links.get(id).status = "expired"; },
};
function rzpError(status, description) { const e = new Error(`razorpay ${status}`); e.status = status; e.description = description; return e; }
function fakeCall(method, path, body) {
  fake.calls.push({ method, path, body: body ? structuredClone(body) : undefined });
  if (fake.failNext) { fake.failNext = false; throw rzpError(500, "fake failure"); }
  if (method === "POST" && path === "/payment_links") {
    if (fake.refs.has(body.reference_id)) throw rzpError(400, "payment link creation with reference ID already attempted");
    if (!Number.isInteger(body.amount) || body.amount < 100) throw rzpError(400, "amount");
    fake.refs.add(body.reference_id);
    const id = `plink_fake${++fake.n}`;
    fake.links.set(id, { id, short_url: `https://rzp.io/i/fake${fake.n}`, status: "created", amount: body.amount,
      reference_id: body.reference_id, payments: null });
    return structuredClone(fake.links.get(id));
  }
  const m = /^\/payment_links\/([^/]+)(\/cancel)?$/.exec(path);
  const l = m && fake.links.get(decodeURIComponent(m[1]));
  if (!l) throw rzpError(404, "not found");
  if (m[2]) {
    if (l.status !== "created") throw rzpError(400, "cannot cancel or expire an already paid/partially paid link");
    l.status = "cancelled";
  }
  return structuredClone(l);
}

// ---------- the real API ----------
async function call(method, path, body) {
  if (config.isTest) return fakeCall(method, path, body);
  const p = config.payments;
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method,
    headers: { Authorization: "Basic " + Buffer.from(`${p.keyId}:${p.keySecret}`).toString("base64"), "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8000),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw rzpError(res.status, String(j?.error?.description ?? "").slice(0, 120));
  return j;
}

/** A new link: amount in rupees (rounded to paise), a short description, our own reference. Never personal data. */
export function createLink({ amount, description, referenceId, expireBy }) {
  return call("POST", "/payment_links", {
    amount: Math.round(Number(amount) * 100), currency: "INR", accept_partial: false,
    description: String(description).slice(0, 200), reference_id: referenceId, expire_by: expireBy,
    notify: { sms: false, email: false }, reminder_enable: false,       // the salon sends the link itself (WhatsApp / desk)
  });
}
export const getLink = (id) => call("GET", `/payment_links/${encodeURIComponent(id)}`);
export const cancelLink = (id) => call("POST", `/payment_links/${encodeURIComponent(id)}/cancel`);

/** The captured payment of a paid link: { id, method } (null if none). */
export function capturedPayment(link) {
  const p = (link?.payments ?? []).find((x) => x.status === "captured") ?? (link?.payments ?? [])[0];
  return p ? { id: String(p.payment_id ?? p.id ?? ""), method: String(p.method ?? "").slice(0, 20) || null } : null;
}

/** Is this webhook really from Razorpay? HMAC-SHA256 (hex) of the raw body with our webhook secret. */
export function verifyWebhook(raw, signature) {
  const secret = config.payments.webhookSecret;
  if (!secret || !signature || !Buffer.isBuffer(raw)) return false;
  const want = Buffer.from(createHmac("sha256", secret).update(raw).digest("hex"));
  const got = Buffer.from(String(signature));
  return want.length === got.length && timingSafeEqual(want, got);
}

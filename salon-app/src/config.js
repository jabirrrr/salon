// Settings come only from the environment (.env locally). No secret is ever written in code.
import "dotenv/config";

const required = (name) => {
  const v = process.env[name];
  if (!v) throw new Error(`Missing setting ${name}. Copy .env.example to .env and fill it in.`);
  return v;
};

export const config = {
  isTest: process.env.NODE_ENV === "test",
  databaseUrl: process.env.NODE_ENV === "test" ? required("TEST_DATABASE_URL") : required("DATABASE_URL"),
  sessionSecret: process.env.SESSION_SECRET || (process.env.NODE_ENV === "test" ? "test-only-session-secret-0123456789" : required("SESSION_SECRET")),
  appOrigin: (process.env.APP_ORIGIN || "http://localhost:5173").split(",").map((s) => s.trim()),
  port: Number(process.env.PORT || 3000),
  appClock: process.env.APP_CLOCK || null,
  production: process.env.NODE_ENV === "production",
  // Style photos are files in salon-app/uploads (PHO-1). Vercel has no lasting disk, so online: PHOTO_STORAGE=off
  // (uploads answer 503 with a plain sentence) until object storage replaces the folder.
  photosEnabled: (process.env.PHOTO_STORAGE || "").trim().toLowerCase() !== "off",
  // PHOTO_STORAGE=db (decision PHO-4, online demo): the photo bytes live in the table style_photo_files (sample images
  // only) instead of the laptop folder. Empty = the folder (laptop); off = uploads refused.
  photosInDb: (process.env.PHOTO_STORAGE || "").trim().toLowerCase() === "db",
  // WhatsApp door (decision WA-1). Read lazily; the values are never printed or logged.
  get whatsapp() {
    const e = process.env;
    return {
      verifyToken: e.META_VERIFY_TOKEN || "", appSecret: e.META_APP_SECRET || "", accessToken: e.META_ACCESS_TOKEN || "",
      phoneNumberId: e.META_PHONE_NUMBER_ID || "",
      // Who carries outgoing messages: "meta" (default, Graph API) or "kapso" (Kapso's Meta-compatible API, same body).
      provider: (e.WHATSAPP_PROVIDER || "meta").trim().toLowerCase(),
      kapsoApiKey: e.KAPSO_API_KEY || "", kapsoPhoneNumberId: e.KAPSO_PHONE_NUMBER_ID || "",
      // the secret WE choose when creating the Kapso webhook; Kapso signs every delivery with it (X-Webhook-Signature)
      kapsoWebhookSecret: e.KAPSO_WEBHOOK_SECRET || "",
      // W-LIVE switch: OFF unless exactly "yes". On = anyone may chat (allow-list ignored) and new customers get the
      // privacy notice first. Turn on only after Razeen's written OK (project-docs/message-to-razeen-whatsapp-live.md).
      openToAll: (e.WHATSAPP_OPEN_TO_ALL || "").trim() === "yes",
      allowedSenders: (e.WHATSAPP_ALLOWED_SENDERS || "").split(",").map((x) => x.replace(/[\s-]/g, "")).filter((x) => /^\+[1-9][0-9]{7,14}$/.test(x)),
    };
  },
  // Payments (019, decision PAY-1): Razorpay Payment Links. Read lazily; the values are never printed, logged or sent
  // to the screens. A LIVE key (rzp_live_…) is refused unless PAYMENTS_LIVE=yes, which is set only after Razeen's
  // written OK. Without keys, online links are off and the desk can still mark cash, card or UPI.
  get payments() {
    const e = process.env;
    const keyId = (e.RAZORPAY_KEY_ID || "").trim();
    return {
      keyId, keySecret: (e.RAZORPAY_KEY_SECRET || "").trim(), webhookSecret: (e.RAZORPAY_WEBHOOK_SECRET || "").trim(),
      live: keyId.startsWith("rzp_live_"), liveAllowed: (e.PAYMENTS_LIVE || "").trim() === "yes",
    };
  },
};

// Sends ONE test WhatsApp text through the app's own sender: node src/db/send-test-whatsapp.js +91XXXXXXXXXX
// Uses WHATSAPP_PROVIDER from .env. With "kapso" it sends from KAPSO_PHONE_NUMBER_ID (the Kapso sandbox while testing).
// Refuses any number not in WHATSAPP_ALLOWED_SENDERS (team numbers only, project-docs/whatsapp-safety.md).
// Prints only the provider, the recipient and the message id. Never prints a key.
import { config } from "../config.js";
import { sendText } from "../services/whatsapp-sender.js";

const to = (process.argv[2] || "").replace(/[\s-]/g, "");
const w = config.whatsapp;
const from = w.provider === "kapso" ? w.kapsoPhoneNumberId : w.phoneNumberId;
if (!/^\+[1-9][0-9]{7,14}$/.test(to) || !from) {
  console.error("Usage: node src/db/send-test-whatsapp.js +91XXXXXXXXXX   (and set the sending number id in .env)");
  process.exit(1);
}
if (!w.allowedSenders.includes(to)) {
  console.error("Refused: that number is not in WHATSAPP_ALLOWED_SENDERS.");
  process.exit(1);
}
try {
  const r = await sendText(from, to, "Hello from the salon app. This is a test message sent through " + w.provider + ".");
  console.log(`Sent via ${w.provider} to ${to}. Message id: ${r.id ?? "(none returned)"}`);
} catch (e) {
  console.error("SEND FAILED:", e.message);
  process.exitCode = 1;
}

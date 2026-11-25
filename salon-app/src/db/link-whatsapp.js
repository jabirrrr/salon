// Links ONE salon to a WhatsApp number: node src/db/link-whatsapp.js <org_id> [--kapso]
// Default: META_PHONE_NUMBER_ID (Meta's test number). With --kapso: KAPSO_PHONE_NUMBER_ID (KAP-1).
// A salon has ONE linked number, so linking to Kapso unlinks it from Meta (and back again without --kapso).
// The salon is later found from this id, never from a message. Prints only the org id. Re-run after a re-seed.
import { config } from "../config.js";
import { pool } from "./pool.js";
import { assertAllowedDatabase } from "./guard.js";

const orgId = process.argv[2];
const kapso = process.argv.includes("--kapso");
const setting = kapso ? "KAPSO_PHONE_NUMBER_ID" : "META_PHONE_NUMBER_ID";
const id = kapso ? config.whatsapp.kapsoPhoneNumberId : config.whatsapp.phoneNumberId;
if (!orgId || orgId.startsWith("--") || !id) { console.error(`Usage: node src/db/link-whatsapp.js <org_id> [--kapso]   (and set ${setting} in .env)`); process.exit(1); }
const client = await pool.connect();
try {
  await assertAllowedDatabase(client, { demoConfirmed: process.argv.includes("--confirm-demo") });
  const r = await client.query("UPDATE orgs SET whatsapp_phone_number_id = $2 WHERE id = $1", [orgId, id]);
  if (!r.rowCount) { console.error(`No salon with id "${orgId}".`); process.exitCode = 1; }
  else console.log(`Linked salon "${orgId}" to the ${kapso ? "Kapso" : "Meta"} WhatsApp number.`);
} catch (e) { console.error("LINK FAILED:", e.code === "23505" ? "that phone number id is already linked to another salon" : e.message); process.exitCode = 1; }
finally { client.release(); await pool.end(); }

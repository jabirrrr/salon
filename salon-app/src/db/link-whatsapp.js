// Links ONE salon to Meta's test number: node src/db/link-whatsapp.js <org_id>
// Reads META_PHONE_NUMBER_ID from .env and stores it on that org (the salon is later found from it, never from a message).
// Prints only the org id. Re-run after a re-seed (the seed empties the orgs table).
import { config } from "../config.js";
import { pool } from "./pool.js";
import { assertAllowedDatabase } from "./guard.js";

const orgId = process.argv[2];
const id = config.whatsapp.phoneNumberId;
if (!orgId || !id) { console.error("Usage: node src/db/link-whatsapp.js <org_id>   (and set META_PHONE_NUMBER_ID in .env)"); process.exit(1); }
const client = await pool.connect();
try {
  await assertAllowedDatabase(client, { demoConfirmed: process.argv.includes("--confirm-demo") });
  const r = await client.query("UPDATE orgs SET whatsapp_phone_number_id = $2 WHERE id = $1", [orgId, id]);
  if (!r.rowCount) { console.error(`No salon with id "${orgId}".`); process.exitCode = 1; }
  else console.log(`Linked salon "${orgId}" to the WhatsApp test number.`);
} catch (e) { console.error("LINK FAILED:", e.code === "23505" ? "that phone number id is already linked to another salon" : e.message); process.exitCode = 1; }
finally { client.release(); await pool.end(); }

// SEC-15: give every staff account on the ONLINE demo database a new password, so the seed's password
// (written in src/db/seed.js) does not work online. Runs only on salon_demo.
//
// Usage (PowerShell, from salon-app), with the DIRECT salon_demo link and a password YOU choose:
//   $env:DATABASE_URL = '<direct salon_demo link>'; $env:NEW_DEMO_PASSWORD = '<your new password>'
//   node src/db/set-demo-password.js --confirm-demo
// The password is never printed. Close that PowerShell window afterwards.
import bcrypt from "bcryptjs";
import { pool } from "./pool.js";

const pw = process.env.NEW_DEMO_PASSWORD ?? "";
if (!process.argv.includes("--confirm-demo")) { console.error("Add --confirm-demo (this changes the online demo's passwords)."); process.exit(1); }
if (pw.length < 12 || pw === "demo-salon-2026") { console.error("NEW_DEMO_PASSWORD must be at least 12 characters and not the seed password."); process.exit(1); }

const client = await pool.connect();
try {
  const db = (await client.query("SELECT current_database() AS db")).rows[0].db;
  if (db !== "salon_demo") throw new Error(`refusing: connected to "${db}", this script only runs on salon_demo`);
  const hash = await bcrypt.hash(pw, 12);
  const r = await client.query("UPDATE users SET password_hash = $1", [hash]);
  await client.query("DELETE FROM session");                                  // everyone signs in again with the new password
  console.log(`New password set for ${r.rowCount} demo accounts on salon_demo.`);
} catch (e) { console.error("FAILED:", e.message); process.exitCode = 1; }
finally { client.release(); await pool.end(); }

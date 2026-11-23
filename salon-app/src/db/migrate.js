// Runs numbered SQL migrations in order. `--reset` first drops everything (allowed databases only).
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { pool } from "./pool.js";
import { assertAllowedDatabase } from "./guard.js";

const dir = join(dirname(fileURLToPath(import.meta.url)), "migrations");

export async function migrate({ reset = false, quiet = false } = {}) {
  const client = await pool.connect();
  try {
    const db = await assertAllowedDatabase(client, { demoConfirmed: process.argv.includes("--confirm-demo") });
    if (reset) {
      await client.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
      if (!quiet) console.log(`reset: ${db} emptied`);
    }
    // Both databases run in UTC (audit M5); applies to NEW connections.
    await client.query(`DO $$ BEGIN EXECUTE format('ALTER DATABASE %I SET timezone = %L', current_database(), 'UTC'); END $$;`);
    await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
    const done = new Set((await client.query("SELECT name FROM schema_migrations")).rows.map((r) => r.name));
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
      if (done.has(file)) continue;
      await client.query("BEGIN");
      await client.query(readFileSync(join(dir, file), "utf8"));
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
      await client.query("COMMIT");
      if (!quiet) console.log(`migrated: ${file}`);
    }
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  migrate({ reset: process.argv.includes("--reset") })
    .then(() => pool.end())
    .catch((e) => { console.error("MIGRATION FAILED:", e.message); process.exit(1); });
}

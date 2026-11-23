// One PostgreSQL connection pool for the whole app (architecture §2).
import pg from "pg";
import { config } from "../config.js";

// Read dates as plain text and prices as numbers, the same on the laptop and online (audit M5).
pg.types.setTypeParser(1082, (v) => v);            // date -> "2026-11-30"
pg.types.setTypeParser(1700, (v) => Number(v));    // numeric -> number

export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 5 });

// Run fn inside one transaction on ONE client (never pool.query('BEGIN'), audit B-minor).
export async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

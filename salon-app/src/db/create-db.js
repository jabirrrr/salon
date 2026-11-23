// Creates an allowed database (e.g. a session's own test database) using the credentials in .env.
// Usage: node src/db/create-db.js salon_test_backend
// The password is read from DATABASE_URL in .env; it is never printed.
import "dotenv/config";
import pg from "pg";
import { isAllowed } from "./guard.js";

const name = process.argv[2];
if (!name || !isAllowed(name)) {
  console.error("Give an allowed name: salon_dev, salon_test, salon_demo or salon_test_<letters>");
  process.exit(1);
}
const url = new URL(process.env.DATABASE_URL);
url.pathname = "/postgres";
const client = new pg.Client({ connectionString: url.toString() });
await client.connect();
const exists = (await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [name])).rowCount > 0;
if (!exists) await client.query(`CREATE DATABASE "${name}"`);
await client.end();
console.log(exists ? `database ${name} already exists` : `database ${name} created`);

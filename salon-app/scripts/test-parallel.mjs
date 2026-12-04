// Runs the server tests in N groups at the same time, each group on its OWN test database (salon_test_pa, salon_test_pb, …), so
// the groups can't wipe each other's data. About N times faster than `npm test` (one database, one file at a time).
//   node scripts/test-parallel.mjs [N=4] [file filter]
// The databases sit on the same server as TEST_DATABASE_URL (from .env) and are created on first use. The guard in
// src/db/guard.js only lets tests reset salon_test / salon_test_<name>. Never prints a connection string.
import "dotenv/config";
import { spawn } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const N = Math.max(1, Math.min(8, Number(process.argv[2]) || 4));
const filter = process.argv[3] ?? "";
const base = process.env.TEST_DATABASE_URL;
if (!base) { console.error("TEST_DATABASE_URL is not set (.env)"); process.exit(1); }
const withDb = (url, db) => { const u = new URL(url); u.pathname = `/${db}`; return u.toString(); };
// letters only: src/db/guard.js allows salon_test_<letters>
const names = Array.from({ length: N }, (_, i) => `salon_test_p${"abcdefgh"[i]}`);

// 1. Make the databases (only if missing)
const admin = new pg.Client({ connectionString: withDb(base, "postgres") });
await admin.connect();
for (const db of names) {
  const has = (await admin.query("SELECT 1 FROM pg_database WHERE datname=$1", [db])).rows.length;
  if (!has) { await admin.query(`CREATE DATABASE ${db}`); console.log(`created ${db}`); }
}
await admin.end();

// 2. Split the files: biggest first, each to the group with the least work so far (file size ≈ run time)
const dir = "tests";
const files = readdirSync(dir).filter((f) => f.endsWith(".test.js") && f.includes(filter))
  .map((f) => ({ f: join(dir, f), size: statSync(join(dir, f)).size })).sort((a, b) => b.size - a.size);
const groups = names.map((db) => ({ db, files: [], size: 0 }));
// Tests that share the photo folder on disk (uploads/test) run in ONE group, one after another, or they see each
// other's files (seen 2026-12-04: PHO-4 counted another group's photo).
const SHARED_FOLDER = /photo|online-demo/;
for (const x of files.filter((x) => SHARED_FOLDER.test(x.f))) { groups[0].files.push(x.f); groups[0].size += x.size; }
for (const x of files.filter((x) => !SHARED_FOLDER.test(x.f))) { const g = groups.reduce((m, g) => (g.size < m.size ? g : m)); g.files.push(x.f); g.size += x.size; }

// 3. Run every group at once; keep only the summary and failure lines
const started = Date.now();
const results = await Promise.all(groups.filter((g) => g.files.length).map((g) => new Promise((done) => {
  const child = spawn(process.execPath, ["--test", "--test-concurrency=1", ...g.files], {
    env: { ...process.env, TEST_DATABASE_URL: withDb(base, g.db) }, stdio: ["ignore", "pipe", "pipe"] });
  let out = "";
  child.stdout.on("data", (d) => { out += d; });
  child.stderr.on("data", (d) => { out += d; });
  child.on("close", (code) => done({ ...g, code, out }));
})));

let tests = 0, pass = 0, fail = 0;
for (const r of results) {
  const num = (k) => Number((r.out.match(new RegExp(`^ℹ ${k} (\\d+)`, "m")) ?? [])[1] ?? 0);
  tests += num("tests"); pass += num("pass"); fail += num("fail");
  console.log(`${r.db}: ${num("pass")}/${num("tests")} passed (${r.files.length} files)`);
  if (num("fail") || r.code) {
    const lines = r.out.split("\n").filter((l) => /^✖|AssertionError|actual|expected|Error:/.test(l.trim())).slice(0, 40);
    console.log(lines.map((l) => `  ${l}`).join("\n"));
  }
}
console.log(`\nℹ tests ${tests}\nℹ pass ${pass}\nℹ fail ${fail}\n(${Math.round((Date.now() - started) / 1000)} s)`);
process.exitCode = fail || results.some((r) => r.code) ? 1 : 0;

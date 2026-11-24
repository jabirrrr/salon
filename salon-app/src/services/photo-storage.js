// Where style photo bytes live (decision PHO-1). ONE module with put / getStream / remove, so object storage can
// replace the laptop folder later without touching the routes. Files: salon-app/uploads/<org_id>/<file_key>
// (tests: salon-app/uploads/test/<org_id>/<file_key>). The folder is git-ignored and NEVER served statically:
// bytes leave only through GET /api/photos/:id after the access check.
// Paths are built only from ids the server generated or loaded (checked below), never from user text.
import { createReadStream } from "node:fs";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "../config.js";

const APP_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const PHOTO_ROOT = config.isTest ? join(APP_ROOT, "uploads", "test") : join(APP_ROOT, "uploads");

const SAFE_ORG = /^[A-Za-z0-9_-]{1,64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The file's path; refuses anything that is not a plain org id + uuid (no "..", no separators). */
export function pathFor(orgId, fileKey) {
  if (!SAFE_ORG.test(orgId) || !UUID.test(fileKey)) throw new Error("unsafe photo path");
  const p = join(PHOTO_ROOT, orgId, fileKey);
  if (!p.startsWith(PHOTO_ROOT + sep)) throw new Error("unsafe photo path");
  return p;
}

export async function put(orgId, fileKey, bytes) {
  const p = pathFor(orgId, fileKey);
  await mkdir(dirname(p), { recursive: true });
  await writeFile(p, bytes, { flag: "wx" });                       // never overwrite
}

export const getStream = (orgId, fileKey) => createReadStream(pathFor(orgId, fileKey));

export async function remove(orgId, fileKey) {
  await unlink(pathFor(orgId, fileKey)).catch((e) => { if (e.code !== "ENOENT") throw e; });
}

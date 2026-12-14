#!/usr/bin/env node
/**
 * Salon Desk welcome page: image generator on Google's Gemini API (Nano Banana 3).
 * Page-local tool; the scroll-craft skill itself is not edited.
 *
 *   node tools/gemini-image.mjs models
 *       Free check: lists the image models this key can use. Prints model names only.
 *
 *   node tools/gemini-image.mjs still <prompt.txt> <out.png> [--ar 16:9] [--size 2K]
 *        [--transparent] [--ref a.png --ref b.png] [--model gemini-nano-banana-3] [--no-preamble]
 *       Generates one PNG. The style preamble (prompts/preamble.txt) is prepended to every prompt
 *       unless --no-preamble. --transparent asks for a true RGBA PNG (Nano Banana 3 only).
 *       --ref sends reference images (edit / consistency mode).
 *
 * The key is read from GEMINI_API_KEY, or from the nearest .env walking up from this folder.
 * The key is never printed, logged or written anywhere. Output is file names, sizes and image facts.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.resolve(HERE, "..");
const API = "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_MODEL = "gemini-nano-banana-3";

function readKey() {
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) return process.env.GEMINI_API_KEY.trim();
  let dir = BUILD;
  for (let i = 0; i < 10; i++) {
    const p = path.join(dir, ".env");
    if (fs.existsSync(p)) {
      const m = fs.readFileSync(p, "utf8").match(/^\s*GEMINI_API_KEY\s*=\s*(.*?)\s*$/m);
      if (m && m[1] && !m[1].startsWith("#")) return m[1].replace(/^["']|["']$/g, "");
      if (m) throw new Error(`GEMINI_API_KEY is in ${p} but empty: paste the key after the = sign.`);
    }
    const up = path.dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  throw new Error("GEMINI_API_KEY not found in the environment or any .env above the build folder.");
}

function args(argv) {
  const o = { _: [], ref: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--transparent" || a === "--no-preamble") o[a.slice(2)] = true;
    else if (a === "--ref") o.ref.push(argv[++i]);
    else if (a.startsWith("--")) o[a.slice(2)] = argv[++i];
    else o._.push(a);
  }
  return o;
}

/** Width, height and whether the PNG has an alpha channel, read from its header (no dependencies). */
function pngFacts(buf) {
  if (buf.length < 33 || buf.toString("ascii", 1, 4) !== "PNG") return { format: "not PNG" };
  const width = buf.readUInt32BE(16), height = buf.readUInt32BE(20), colorType = buf[25];
  return { format: "PNG", width, height, alpha: colorType === 4 || colorType === 6 };
}

async function call(url, body, key) {
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { "x-goog-api-key": key, "Content-Type": "application/json", "Api-Revision": "2026-05-20" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = { raw: text.slice(0, 400) }; }
  if (!res.ok) {
    const msg = json?.error ? `${json.error.status ?? ""} ${json.error.message ?? ""}`.trim() : JSON.stringify(json).slice(0, 400);
    throw new Error(`HTTP ${res.status}: ${msg}`);
  }
  return json;
}

async function models(key) {
  const out = [];
  let pageToken = "";
  for (let i = 0; i < 10; i++) {
    const j = await call(`${API}/models?pageSize=200${pageToken ? `&pageToken=${pageToken}` : ""}`, null, key);
    for (const m of j.models ?? []) out.push(m.name.replace(/^models\//, ""));
    if (!j.nextPageToken) break;
    pageToken = j.nextPageToken;
  }
  const image = out.filter((n) => /image|banana|imagen/i.test(n));
  console.log(`key works: ${out.length} models visible`);
  console.log(`image models: ${image.join(", ") || "(none listed)"}`);
  console.log(`${DEFAULT_MODEL} available: ${out.includes(DEFAULT_MODEL) ? "yes" : "NOT listed"}`);
}

async function still(o, key) {
  const [promptFile, outFile] = o._.slice(1);
  if (!promptFile || !outFile) throw new Error("usage: still <prompt.txt> <out.png> [--ar 16:9] [--size 2K] [--transparent] [--ref a.png]");
  const preamble = o["no-preamble"] ? "" : fs.readFileSync(path.join(BUILD, "prompts", "preamble.txt"), "utf8").trim();
  const prompt = (preamble ? preamble + "\n\n" : "") + fs.readFileSync(path.resolve(promptFile), "utf8").trim();
  const response_format = { type: "image", mime_type: "image/png", aspect_ratio: o.ar ?? "16:9", image_size: o.size ?? "2K" };
  if (o.transparent) response_format.background = "transparent";
  const input = o.ref.length
    ? [{ type: "text", text: prompt }, ...o.ref.map((f) => ({ type: "image", mime_type: "image/png", data: fs.readFileSync(path.resolve(f)).toString("base64") }))]
    : prompt;
  const t0 = Date.now();
  const j = await call(`${API}/interactions`, { model: o.model ?? DEFAULT_MODEL, input, response_format }, key);
  const img = (j.steps ?? []).filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []).find((c) => c.type === "image");
  const data = img?.data ?? j.output_image?.data;
  if (!data) {
    const textOut = (j.steps ?? []).flatMap((s) => s.content ?? []).filter((c) => c.type === "text").map((c) => c.text).join(" ").slice(0, 300);
    throw new Error(`no image in the response${textOut ? `; the model said: ${textOut}` : ""}`);
  }
  const buf = Buffer.from(data, "base64");
  fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
  fs.writeFileSync(path.resolve(outFile), buf);
  const f = pngFacts(buf);
  console.log(`saved ${path.relative(BUILD, path.resolve(outFile))}: ${(buf.length / 1024).toFixed(0)} KB, ${f.format} ${f.width ?? "?"}x${f.height ?? "?"}, alpha: ${f.alpha ? "yes" : "no"}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

const o = args(process.argv.slice(2));
try {
  const key = readKey();
  if (o._[0] === "models") await models(key);
  else if (o._[0] === "still") await still(o, key);
  else console.log("commands: models | still <prompt.txt> <out.png> [--ar 16:9] [--size 2K] [--transparent] [--ref a.png]");
} catch (e) {
  console.error("ERROR:", e.message);
  process.exit(1);
}

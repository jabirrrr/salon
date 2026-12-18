// Gate A stills: every storyboard view with the salon's lights off and on, close-ups of single pieces, each colour
// scheme in four views, and plain vs textured — rendered
// from the live look-dev page in headless Edge, on this laptop's GPU.
//   npm run dev            (in another terminal: the look-dev page on :5200)
//   node tools/render-lookdev.cjs   → lab/lookdev/*.jpg  and  lab/lookdev/contact-sheet.html
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright-core");

const BASE = process.env.LOOKDEV_URL ?? "http://localhost:5200/?lookdev";
const OUT = path.join(__dirname, "..", "lab", "lookdev");
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find((p) => fs.existsSync(p));
const ALL = ["desk", "stations", "products", "open"];
const SECTIONS = {
  views: "The six storyboard views in Mediterranean, the chosen scheme (textures on; the reference pass). Left: lights off, morning before opening. Right: every zone on.",
  pieces: "Close-ups of single pieces, to judge the textures: plaster, travertine, oak, walnut, leather, bouclé, brushed metal.",
  schemes: "The colour schemes, lights on. Mediterranean was chosen for the reference pass (Walnut & cognac before it); the others stay for comparison.",
  plain: "Before and after: the same view with textures off (plain) and on.",
};

// the storyboard views (src/world/cameras.js), each lights off and all on
const SHOTS = [];
for (const [id, label] of [["c0", "Outside"], ["c1", "Under the arch"], ["c2", "Front desk"], ["c3", "Stations"], ["c4", "Product wall"], ["c5", "Ready"]]) {
  SHOTS.push({ section: "views", file: `${id}-off`, label: `${label} · lights off`, view: id, lights: [] });
  SHOTS.push({ section: "views", file: `${id}-on`, label: `${label} · lights on`, view: id, lights: ALL });
}
// close-ups of single pieces (design metres: X right as you walk in, Y up, Z into the salon; lens in mm)
const PIECES = [
  ["piece-desk", "Reception desk + ring pendant", [0.3, 1.4, 3.9], [-1.8, 1.05, 6.0], 35],
  ["piece-station", "Styling station: arched mirror, halo, ledge, chair", [1.2, 1.35, 11.0], [3.8, 1.0, 9.3], 35],
  ["piece-products", "Product wall: arched niches", [-1.5, 1.45, 11.4], [-4.2, 1.45, 11.6], 32],
  ["piece-back", "Backwash, manicure table, treatment bed", [0.4, 1.7, 11.2], [-0.2, 0.8, 15.0], 28],
  ["piece-lounge", "Bouclé lounge and side table", [0.5, 1.3, 2.9], [2.8, 0.5, 4.4], 35],
  // the reference pass
  ["piece-sign", "Reception sign: the salon's own name", [0.4, 1.85, 4.3], [-4.4, 2.15, 5.75], 40],
  ["piece-mirrors", "Mirrors, halos, sconces and the long counter", [2.5, 1.6, 8.9], [4.3, 1.55, 10.3], 32],
  ["piece-alcove", "The lit arched alcove above the basins", [-0.9, 1.65, 12.3], [-2.3, 1.85, 15.8], 35],
  ["piece-reference", "Down the station row, framed like the reference photo", [1.55, 1.62, 4.7], [3.0, 1.05, 14.5], 24],
];
for (const [file, label, pos, look, mm] of PIECES) SHOTS.push({ section: "pieces", file, label: `${label} · lights on`, pose: [pos, look, mm], lights: ALL });
// each colour scheme (src/world/schemes.js) in four views
for (const [scheme, name] of [["mediterranean", "Mediterranean (chosen)"], ["walnut", "Walnut & cognac"], ["champagne", "Champagne"], ["sage", "Sage & brass"], ["blush", "Blush & clay"]]) {
  for (const [id, label] of [["c1", "Under the arch"], ["c2", "Front desk"], ["c3", "Stations"], ["c4", "Product wall"]]) {
    SHOTS.push({ section: "schemes", file: `scheme-${scheme}-${id}`, label: `${name} · ${label}`, view: id, lights: ALL, scheme });
  }
}
SHOTS.push({ section: "plain", file: "plain-desk", label: "Reception desk · textures off", pose: PIECES[0].slice(2, 5), lights: ALL, tex: false });
SHOTS.push({ section: "plain", file: "piece-desk-again", label: "Reception desk · textures on", pose: PIECES[0].slice(2, 5), lights: ALL });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"]   /* the laptop's GPU: the post chain is too slow in software */ });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(`${BASE}&ui=0&view=c1&name=Maison%20Aura`);   // the reception sign shows a salon name
  await page.waitForFunction(() => window.__lookdev?.stats && window.__lookdevSet, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  const only = process.argv.slice(2);   // e.g. node tools/render-lookdev.cjs c5-on c1-on
  const stats = [];
  for (const s of only.length ? SHOTS.filter((x) => only.includes(x.file)) : SHOTS) {
    await page.evaluate(({ view, pose, lights, scheme = "mediterranean", tex = true }) => {
      if (pose) window.__lookdevSet.pose(...pose); else window.__lookdevSet.view(view);
      window.__lookdevSet.lights(lights);
      window.__lookdevSet.scheme(scheme);
      window.__lookdevSet.textures(tex);
    }, s);
    await page.waitForTimeout(s.lights.length ? 3200 : 2000);   // lights ramp over 1.2–1.6 s plus their stagger
    await page.screenshot({ path: path.join(OUT, `${s.file}.jpg`), type: "jpeg", quality: 88 });
    stats.push({ ...s, stats: await page.evaluate(() => window.__lookdev.stats) });
    process.stdout.write(`${s.file} `);
  }
  await browser.close();

  const cell = (s) => `<figure><img src="${s.file}.jpg" alt="${s.label}"><figcaption>${s.label}</figcaption></figure>`;
  fs.writeFileSync(path.join(OUT, "contact-sheet.html"), `<!doctype html><meta charset="utf-8"><title>Gate A · the 3D salon</title>
<style>body{margin:24px;background:#f5efe6;color:#2a1f17;font:15px/1.5 system-ui,sans-serif}h1{font:500 30px Georgia,serif;margin:0 0 4px}
p{margin:0 0 20px;color:#5b4636}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
figure{margin:0}img{width:100%;border-radius:10px;display:block}figcaption{margin-top:6px;color:#5b4636}
h2{font:500 22px Georgia,serif;margin:34px 0 4px}</style>
<h1>Gate A · the 3D salon</h1><p>Rendered from the live look-dev page (headless Edge on the laptop GPU, 1440 × 900).</p>
${Object.entries(SECTIONS).map(([k, note]) => `<h2>${{ views: "Storyboard views", pieces: "Pieces", schemes: "Colour schemes", plain: "Textures: before and after" }[k]}</h2><p>${note}</p><div class="grid">${SHOTS.filter((x) => x.section === k).map(cell).join("\n")}</div>`).join("\n")}`);
  console.log(`\nwrote ${stats.length} stills + contact-sheet.html to ${path.relative(process.cwd(), OUT)}`);
  console.log(`renderer: up to ${Math.max(...stats.map((s) => s.stats.calls))} draw calls, ${Math.max(...stats.map((s) => s.stats.tris))} triangles`);
  if (errors.length) { console.log("page errors:"); errors.forEach((e) => console.log("  " + e)); process.exitCode = 1; }
})().catch((e) => { console.error(e); process.exit(1); });

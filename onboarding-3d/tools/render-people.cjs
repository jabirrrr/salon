// Checkpoint P1, the people's character sheet: renders the blocky cast in the salon's own light from the live look-dev
// page (headless Edge on the laptop GPU, 1600 × 1000), then writes lab/people/character-sheet.html with
//   · Sculta's studio lineup (lab/people/lineup.png, from tools/build-models.sh)
//   · the two lineups (staff and leaders, clients) and close-ups of every face
//   · pose studies: people at their places, seated, typing, holding a cup, mid-stride (motion frozen at pt=3 s)
// Run with the dev server up (npm run dev):  node tools/render-people.cjs
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright-core");
const { pathToFileURL } = require("node:url");

const BASE = process.env.LOOKDEV_URL ?? "http://localhost:5200/?lookdev";
const OUT = path.join(__dirname, "..", "lab", "people");
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find((p) => fs.existsSync(p));
const ALL = ["desk", "stations", "products", "open"];

// [file, label, people layout, camera pos, look, lens mm]  (design metres)
const SHOTS = [
  ["staff-lineup", "Staff and leaders: receptionist, two stylists, nail technician (one uniform) · manager · owner", "staff", [-0.35, 1.2, 6.1], [-0.35, 0.95, 9.8], 26],
  ["clients-lineup", "Clients: everyone dressed differently (the two in capes sit at the stations)", "clients", [-0.35, 1.2, 6.1], [-0.35, 0.95, 9.8], 22],
  ["faces-staff-a", "Receptionist · stylist · stylist", "staff", [-1.43, 1.45, 7.55], [-1.43, 1.3, 9.8], 32],
  ["faces-staff-b", "Nail technician · manager · owner", "staff", [1.15, 1.45, 7.55], [1.15, 1.3, 9.8], 32],
  ["faces-clients-a", "Clients 1–4", "clients", [-1.6, 1.4, 7.3], [-1.6, 1.25, 9.8], 30],
  ["faces-clients-b", "Clients 5–7 (the two on the right walk)", "clients", [0.95, 1.45, 7.55], [0.95, 1.3, 9.8], 32],
  ["pose-stations", "At the stations: clients seated in capes, stylists behind the chairs", "salon", [0.9, 1.45, 6.6], [3.5, 0.9, 10.2], 30],
  ["pose-desk", "The receptionist at the desk, typing", "salon", [0.2, 1.5, 3.4], [-1.8, 1.15, 5.8], 32],
  ["pose-lounge", "The lounge: a client with her coffee, the owner chatting", "salon", [0.4, 1.35, 2.75], [2.6, 0.8, 4.7], 30],
  ["pose-back", "The back: nail technician and her client, a client at the backwash", "salon", [0.3, 1.75, 10.9], [-0.6, 0.75, 14.6], 26],
  ["pose-overview", "Everyone in place (walkers frozen mid-stride; they walk loops at Checkpoint P2)", "salon", [0, 1.6, 2.2], [0, 1.5, 12], 24],
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(`${BASE}&ui=0&view=c1&pt=3&people=staff&lights=${ALL.join(",")}`);
  await page.waitForFunction(() => window.__lookdev?.stats && window.__lookdevSet, null, { timeout: 60000 });
  await page.waitForTimeout(3500);
  const stats = [];
  for (const [file, label, layout, pos, look, mm] of SHOTS) {
    await page.evaluate(({ layout, pos, look, mm }) => { window.__lookdevSet.people(layout); window.__lookdevSet.pose(pos, look, mm); }, { layout, pos, look, mm });
    await page.waitForTimeout(1800);
    await page.screenshot({ path: path.join(OUT, `${file}.jpg`), type: "jpeg", quality: 88 });
    stats.push(await page.evaluate(() => window.__lookdev.stats));
    process.stdout.write(`${file} `);
  }
  await browser.close();

  const fig = (file, label) => `<figure><img src="${file}" alt="${label}"><figcaption>${label}</figcaption></figure>`;
  const shots = (prefix) => SHOTS.filter(([f]) => f.startsWith(prefix)).map(([f, l]) => fig(`${f}.jpg`, l)).join("\n");
  fs.writeFileSync(path.join(OUT, "character-sheet.html"), `<!doctype html><meta charset="utf-8"><title>Checkpoint P1 · the people</title>
<style>body{margin:24px;background:#f5efe6;color:#2a1f17;font:15px/1.5 system-ui,sans-serif}h1{font:500 30px Georgia,serif;margin:0 0 4px}
h2{font:500 22px Georgia,serif;margin:32px 0 6px}p{margin:0 0 16px;color:#5b4636;max-width:70em}.g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
figure{margin:0}img{width:100%;border-radius:10px;display:block}figcaption{margin-top:5px;color:#5b4636;font-size:14px}.wide img{max-width:1100px}</style>
<h1>Checkpoint P1 · the salon's people</h1>
<p>13 blocky toy figures built in Sculta (our own style: no game characters, faces or branding). Staff wear one uniform: an espresso tunic, black trousers, a cognac split-leg apron and a brass badge. The manager (camel trouser suit, cream blouse, gold pendant, tablet) and the owner (charcoal double-breasted suit, cognac pocket square, glasses) dress their own way. Every client is different. Hair never moves and nobody's hair is cut.</p>
<h2>Sculta's studio lineup</h2><p>Top row: receptionist, stylist, stylist, nail technician, manager, owner. Bottom row: the seven clients.</p>
<figure class="wide">${`<img src="lineup.png" alt="All 13 figures in Sculta's studio render">`}</figure>
<h2>In the salon's light</h2><div class="g">${shots("staff-lineup")}${shots("clients-lineup")}</div>
<h2>Faces</h2><div class="g">${shots("faces-")}</div>
<h2>Pose studies</h2><p>Where each person will be. At Checkpoint P2 they move: typing and talking, gestures, the two walkers' loops.</p><div class="g">${shots("pose-")}</div>`);
  console.log(`\nwrote ${SHOTS.length} stills + character-sheet.html to ${path.relative(process.cwd(), OUT)}`);
  console.log(`renderer: up to ${Math.max(...stats.map((s) => s.calls))} draw calls, ${Math.max(...stats.map((s) => s.tris))} triangles`);
  if (errors.length) { console.log("page errors:"); errors.forEach((e) => console.log("  " + e)); process.exitCode = 1; }
  void pathToFileURL;
})().catch((e) => { console.error(e); process.exit(1); });

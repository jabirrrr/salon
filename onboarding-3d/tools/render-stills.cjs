// The still pictures for the fallback stage (plan §6): every scene, lights as they are when you arrive (rest) and once
// its step is done (lit), rendered from the live 3D salon on the look-dev page in headless Edge, saved as WebP.
//   npm run dev                    (the look-dev page on :5200)
//   node tools/render-stills.cjs   → public/stills/{s0,s1-rest,s2-rest,s2-lit,…,s5-lit}{,-m}.webp
// Desktop pictures are 1600×900; phone pictures ("-m") are 900×1000 with the phone lens (the stills stage crops them).
const path = require("node:path");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const { chromium } = require("playwright-core");

const BASE = process.env.LOOKDEV_URL ?? "http://localhost:5200/?lookdev";
const OUT = path.join(__dirname, "..", "public", "stills");
const TMP = path.join(__dirname, "..", "lab", "stills-png");
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find((p) => fs.existsSync(p));
const FF = "C:/Users/moham/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.1-full_build/bin/ffmpeg.exe";

// name → camera view and the zones that are on (the order the owner switches them on in the flow)
const SHOTS = [
  ["s0", "c0", []],
  ["s1-rest", "c1", []],
  ["s2-rest", "c2", []],
  ["s2-lit", "c2", ["desk"]],
  ["s3-rest", "c3", ["desk"]],
  ["s3-lit", "c3", ["desk", "stations"]],
  ["s4-rest", "c4", ["desk", "stations"]],
  ["s4-lit", "c4", ["desk", "stations", "products"]],
  ["s5-rest", "c5", ["desk", "stations", "products"]],
  ["s5-lit", "c5", ["desk", "stations", "products", "open"]],
];
const SIZES = [["", 1600, 900], ["-m", 900, 1000]];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(TMP, { recursive: true });
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"]   /* the laptop's GPU: the post chain is too slow in software */ });
  const errors = [];
  for (const [suffix, w, h] of SIZES) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto(`${BASE}&ui=0&view=c1&name=Maison%20Aura`);   // the reception sign shows a salon name
    await page.waitForFunction(() => window.__lookdev?.stats && window.__lookdevSet, null, { timeout: 90000 });
    await page.waitForTimeout(1500);
    for (const [name, view, lights] of SHOTS) {
      await page.evaluate(({ view, lights }) => { window.__lookdevSet.view(view); window.__lookdevSet.lights(lights); }, { view, lights });
      await page.waitForTimeout(lights.length ? 3400 : 1800);
      const png = path.join(TMP, `${name}${suffix}.png`);
      await page.screenshot({ path: png });
      const webp = path.join(OUT, `${name}${suffix}.webp`);
      execFileSync(FF, ["-v", "error", "-y", "-i", png, "-c:v", "libwebp", "-quality", "80", webp]);
      process.stdout.write(`${name}${suffix} (${Math.round(fs.statSync(webp).size / 1024)} KB) `);
    }
    await page.close();
  }
  await browser.close();
  const total = fs.readdirSync(OUT).filter((f) => f.endsWith(".webp")).reduce((n, f) => n + fs.statSync(path.join(OUT, f)).size, 0);
  console.log(`\nwrote ${SHOTS.length * SIZES.length} stills to public/stills (${Math.round(total / 1024)} KB in all)`);
  if (errors.length) { console.log("page errors:"); errors.forEach((e) => console.log("  " + e)); process.exitCode = 1; }
})().catch((e) => { console.error(e); process.exit(1); });

// Checkpoint P2: a 10-second clip of the people moving (the walkers' loops, typing, talking), rendered frame by frame
// from the look-dev page so it plays smoothly whatever the machine: each frame freezes the people at t = k/30 s
// (window.__lookdevSet.peopleTime), takes a screenshot, and ffmpeg joins them into lab/people/walkers.mp4.
//   npm run dev    then    node tools/record-walkers.cjs
const path = require("node:path");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const { chromium } = require("playwright-core");

const BASE = process.env.LOOKDEV_URL ?? "http://localhost:5200/?lookdev";
const OUT = path.join(__dirname, "..", "lab", "people");
const FRAMES = path.join(OUT, "clip-frames");
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find((p) => fs.existsSync(p));
const FF = "C:/Users/moham/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.1-full_build/bin/ffmpeg.exe";
const FPS = 30, SECONDS = 10, T0 = 2;
// [file, camera (design metres), look, lens]
const CLIPS = [
  ["walkers", [0, 1.6, 2.2], [0, 1.5, 12], 24],            // from under the arch: the manager, the left aisle, the back
  ["walkers-products", [1.0, 1.45, 9.6], [-3.4, 1.5, 12.2], 32],   // the product-wall view (C4): the shopper stops at the niches
];

(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  await page.goto(`${BASE}&ui=0&view=c1&pt=${T0}&lights=desk,stations,products,open`);
  await page.waitForFunction(() => window.__lookdev?.stats && window.__lookdevSet, null, { timeout: 90000 });
  await page.waitForTimeout(4000);
  for (const [file, pos, look, mm] of CLIPS) {
    fs.rmSync(FRAMES, { recursive: true, force: true });
    fs.mkdirSync(FRAMES, { recursive: true });
    await page.evaluate(({ pos, look, mm }) => window.__lookdevSet.pose(pos, look, mm), { pos, look, mm });
    await page.waitForTimeout(1500);
    for (let k = 0; k < FPS * SECONDS; k += 1) {
      await page.evaluate((t) => new Promise((done) => { window.__lookdevSet.peopleTime(t); requestAnimationFrame(() => requestAnimationFrame(done)); }), T0 + k / FPS);
      await page.screenshot({ path: path.join(FRAMES, `f${String(k).padStart(4, "0")}.jpg`), type: "jpeg", quality: 90 });
    }
    const mp4 = path.join(OUT, `${file}.mp4`);
    execFileSync(FF, ["-v", "error", "-y", "-framerate", String(FPS), "-i", path.join(FRAMES, "f%04d.jpg"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "22", "-movflags", "+faststart", mp4]);
    console.log(`${path.relative(process.cwd(), mp4)}: ${Math.round(fs.statSync(mp4).size / 1024)} KB`);
  }
  fs.rmSync(FRAMES, { recursive: true, force: true });
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

// The moving icons on the landing page's last section: photographs each small object of models/.build/icons.glb
// (models/icons.mjs) at 48 angles of a gentle sway, and packs the frames side by side into one transparent strip.
//   npm run dev   (port 5200), then:  node tools/render-icons.cjs
//   → public/icons3d/<id>.webp        48 frames, 120 × 120 each; landing.css (.lp-obj) plays them there and back
//   → lab/landing/icons/sheet.png     a picture to judge them by
// The angles slow down at both ends (a cosine), so the page can step through the frames at an even pace.
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");
const { chromium } = require("playwright-core");

const ROOT = path.join(__dirname, "..");
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find((p) => fs.existsSync(p));
const FRAMES = 48, PX = 120, SWAY = 32;   // degrees each way

(async () => {
  const glb = fs.readFileSync(path.join(ROOT, "models/.build/icons.glb")).toString("base64");
  const out = path.join(ROOT, "public/icons3d"), lab = path.join(ROOT, "lab/landing/icons");
  fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(lab, { recursive: true });
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(String(e)));
  await page.goto("http://localhost:5200/tools/render-icons.html");
  await page.waitForFunction(() => !!window.studio);
  const ids = await page.evaluate(([b, s]) => window.studio(b, s), [glb, PX * 4]);
  const sheet = [];
  let total = 0;
  for (const [row, id] of ids.entries()) {
    const shot = async (deg) => Buffer.from((await page.evaluate(([i, d]) => window.shoot(i, d), [id, deg])).split(",")[1], "base64");
    const frames = [];
    for (let k = 0; k < FRAMES; k++) frames.push(await sharp(await shot(-SWAY * Math.cos((Math.PI * k) / (FRAMES - 1)))).resize(PX, PX).png().toBuffer());
    const file = path.join(out, `${id}.webp`);
    await sharp({ create: { width: PX * FRAMES, height: PX, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite(frames.map((input, k) => ({ input, left: k * PX, top: 0 }))).webp({ quality: 70, alphaQuality: 80, effort: 6 }).toFile(file);
    const kb = fs.statSync(file).size / 1024; total += kb;
    console.log(`${id}.webp  ${kb.toFixed(0)} KB`);
    for (const [col, deg] of [-SWAY, -14, 0, SWAY].entries()) sheet.push({ input: await sharp(await shot(deg)).resize(300, 300).png().toBuffer(), left: col * 300, top: row * 300 });
  }
  console.log(`all four: ${total.toFixed(0)} KB`);
  await sharp({ create: { width: 1200, height: 1200, channels: 3, background: "#bfae98" } }).composite(sheet).png().toFile(path.join(lab, "sheet.png"));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

// The landing page's still picture: the view through the doors, shown while the 3D loads (and instead of it without
// WebGL). Taken from the live page itself with its words hidden, so the hand-over to the 3D is the same picture.
//   npm run dev, then: node tools/render-landing-still.cjs   → public/stills/landing{,-m}.webp
const path = require("node:path");
const fs = require("node:fs");
const sharp = require("sharp");
const { chromium } = require("playwright-core");

const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find((p) => fs.existsSync(p));
const SIZES = [
  ["", { viewport: { width: 1600, height: 900 } }],
  ["-m", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
];
(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  for (const [suffix, view] of SIZES) {
    const page = await browser.newPage(view);
    await page.goto("http://localhost:5200/landing.html?mode=3d&fx=off");
    await page.waitForSelector('.lp-stage[data-ready="true"]', { timeout: 90000 });
    await page.addStyleTag({ content: ".lp-bar, .lp-words, .lp-foot, .lp-poster, .lp-open { display: none !important; }" });
    await page.waitForTimeout(4000);   // the room's reflection picture is in, the sun has settled
    const out = path.join(__dirname, "..", "public", "stills", `landing${suffix}.webp`);
    await sharp(await page.screenshot()).webp({ quality: 80 }).toFile(out);
    console.log(`landing${suffix}.webp: ${Math.round(fs.statSync(out).size / 1024)} KB`);
    await page.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

// Render the brand SVGs to PNG (transparent where the logo has no box). Run from the build folder:
//   node tools/export-logo.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require(path.join(__dirname, '..', 'node_modules', 'playwright-core'));
const BRAND = path.join(__dirname, '..', 'brand');
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) => fs.existsSync(p));
const JOBS = [
  ['favicon.svg', 'icon-180.png', 180, 180],          // iPhone home-screen icon
  ['favicon.svg', 'icon-512.png', 512, 512],
  ['favicon.svg', 'icon-32.png', 32, 32],
  ['logo-mark.svg', 'logo-mark-512.png', 512, 512],
  ['logo-mark-dark.svg', 'logo-mark-dark-512.png', 512, 512],
  ['logo.svg', 'logo-1000.png', 1000, 256],
  ['logo-dark.svg', 'logo-dark-1000.png', 1000, 256],
];
(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const [src, out, w, h] of JOBS) {
    const svg = fs.readFileSync(path.join(BRAND, src), 'utf8').replace('<svg ', `<svg width="${w}" height="${h}" `);
    await page.setContent(`<!doctype html><html><head><link href="https://fonts.googleapis.com/css2?family=Outfit:wght@600&display=block" rel="stylesheet"><style>html,body{margin:0;background:transparent}#b{display:inline-block;line-height:0}</style></head><body><div id="b">${svg}</div></body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    await page.locator('#b').screenshot({ path: path.join(BRAND, out), omitBackground: true });
    console.log('wrote brand/' + out);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

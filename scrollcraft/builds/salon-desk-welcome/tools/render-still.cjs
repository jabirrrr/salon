// Render the fallback still of the 3D scissors (shown before WebGL draws, or where it can't):
// the same Sculta model through scissors3d.js, on a transparent background → assets/scissors-still.webp.
//   node tools/render-still.cjs   (the salon-welcome server must be running on :4500)
const path = require('node:path');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { chromium } = require(path.join(__dirname, '..', 'node_modules', 'playwright-core'));
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) => fs.existsSync(p));
const FF = 'C:/Users/moham/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.1-full_build/bin/ffmpeg.exe';
const PNG = path.join(__dirname, '..', 'lab', 'scissors-still.png');
const OUT = path.join(__dirname, '..', 'assets', 'scissors-still.webp');
(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  // a blank page on the same origin, so the module and the model load without any CORS questions
  await page.route('http://localhost:4500/__still.html', (r) => r.fulfill({ contentType: 'text/html', body:
    '<!doctype html><html><body style="margin:0;background:transparent"><div id="c" style="position:relative;width:900px;height:900px"><canvas style="width:100%;height:100%"></canvas></div>' +
    '<script type="module">import { mountScissors } from "/scissors3d.js"; mountScissors(document.getElementById("c"), { reduce: true }).then(() => { document.body.dataset.ready = "1"; });</script></body></html>' }));
  await page.goto('http://localhost:4500/__still.html');
  await page.waitForSelector('body[data-ready="1"]', { timeout: 20000 });
  await page.waitForTimeout(400);
  await page.locator('#c').screenshot({ path: PNG, omitBackground: true });
  await browser.close();
  execFileSync(FF, ['-v', 'error', '-y', '-i', PNG, '-c:v', 'libwebp', '-pix_fmt', 'yuva420p', '-quality', '86', OUT]);
  console.log('wrote', path.relative(path.join(__dirname, '..'), OUT), fs.statSync(OUT).size, 'bytes');
})().catch((e) => { console.error(e); process.exit(1); });

// Device audit for the Salon Desk welcome page.
// Loads the page at 8 device presets (headless Edge/Chromium) and checks every scene at its key scroll position:
// layout fit, overflow, cut text, tap targets, small text, image sizing, page weight, console errors, plus a
// one-off accessibility pass. Writes lab/audit/<device>/*.png and lab/audit/results.json.
//   node tools/device-audit.cjs [--url http://localhost:4500]
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require(path.join(__dirname, '..', 'node_modules', 'playwright-core'));

const URL = (process.argv.includes('--url') && process.argv[process.argv.indexOf('--url') + 1]) || 'http://localhost:4500';
const OUT = path.join(__dirname, '..', 'lab', 'audit');
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) => fs.existsSync(p));

const DEVICES = [
  { name: 'Small Android',    w: 320,  h: 640,  dpr: 2,     touch: true },
  { name: 'Android Standard', w: 360,  h: 800,  dpr: 3,     touch: true },
  { name: 'iPhone SE',        w: 375,  h: 667,  dpr: 2,     touch: true },
  { name: 'iPhone 15',        w: 393,  h: 852,  dpr: 3,     touch: true },
  { name: 'Android Large',    w: 412,  h: 915,  dpr: 2.625, touch: true },
  { name: 'iPhone Pro Max',   w: 440,  h: 956,  dpr: 3,     touch: true },
  { name: 'iPad Mini',        w: 768,  h: 1024, dpr: 2,     touch: true },
  { name: 'iPad Pro',         w: 1024, h: 1366, dpr: 2,     touch: true },
];

// Runs inside the page. Returns problems for the scene currently on screen.
function sceneChecks(scene) {
  const P = [];
  const vw = innerWidth, vh = innerHeight;
  const R = (s) => { const e = typeof s === 'string' ? document.querySelector(s) : s; return e ? e.getBoundingClientRect() : null; };
  const op = (s) => { let e = typeof s === 'string' ? document.querySelector(s) : s, o = 1; while (e && e !== document.documentElement) { o *= parseFloat(getComputedStyle(e).opacity); e = e.parentElement; } return o; };
  const bar = R('.bar') || { bottom: 0 };
  const onScreen = (s, label, { underBar = true } = {}) => {
    const r = R(s); if (!r) { P.push(`${label}: missing`); return; }
    if (r.left < -1 || r.right > vw + 1) P.push(`${label}: runs off the side (${Math.round(r.left)}..${Math.round(r.right)} of ${vw})`);
    if (r.bottom > vh + 1) P.push(`${label}: below the screen bottom by ${Math.round(r.bottom - vh)}px`);
    if (underBar && r.top < bar.bottom - 1) P.push(`${label}: hidden under the top bar by ${Math.round(bar.bottom - r.top)}px`);
  };
  // a control is clickable when the element under its centre is the control itself (or inside it)
  const clickable = (s, label) => { const e = document.querySelector(s); if (!e) return; const r = e.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > vh) return;
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (hit && hit !== e && !e.contains(hit)) P.push(`${label}: covered by ${hit.className || hit.tagName}, clicks would miss it`); };
  const overlap = (a, b, label) => { const x = R(a), y = R(b); if (x && y && x.bottom > y.top + 1 && x.top < y.bottom - 1 && x.right > y.left + 1 && x.left < y.right - 1) P.push(`${label}: overlap`); };

  if (document.documentElement.scrollWidth > vw + 1) P.push(`page scrolls sideways (${document.documentElement.scrollWidth}px wide)`);
  document.querySelectorAll('.sc-stage').forEach((s, i) => { const h = s.getBoundingClientRect().height; if (Math.abs(h - vh) > 1) P.push(`stage ${i} is ${Math.round(h)}px tall, screen is ${vh}px`); });

  if (scene === 'hero') {
    onScreen('#hero-title', 'hero headline');
    onScreen('.hero__lede', 'hero description');
    onScreen('.hero__copy .btn', 'hero Book a demo');
    overlap('#hero-title', '.hero__copy', 'hero headline and description');
    overlap('.bar__brand, .bar a:first-child', '.bar .btn', 'top bar logo and button');
    // the glass bar: nothing spills out of the pill, nothing overlaps, and Sign in shows on every device
    const barEl = document.querySelector('.bar'), pill = barEl.getBoundingClientRect();
    ['.bar__mark', '.bar__link', '.bar .btn'].forEach((s) => { const r = R(s); if (r && (r.left < pill.left - 1 || r.right > pill.right + 1)) P.push(`top bar: ${s} spills out of the pill`); });
    overlap('.bar__mark', '.bar__link', 'top bar logo and Sign in');
    overlap('.bar__link', '.bar .btn', 'top bar Sign in and button');
    if (getComputedStyle(document.querySelector('.bar__link')).display === 'none') P.push('top bar: Sign in hidden');
    const t = document.querySelector('#hero-title h1') || document.querySelector('#hero-title');
    if (t && t.scrollWidth > t.clientWidth + 1) P.push('hero headline wider than its box');
    clickable('.bar__mark', 'top bar logo'); clickable('.bar__link', 'top bar Sign in'); clickable('.bar .btn', 'top bar Book a demo'); clickable('.hero__copy .btn', 'hero Book a demo');
  }
  if (scene === 'saturday') {
    onScreen('.saturday__copy', 'Saturday text');
    document.querySelectorAll('.saturday .scrap').forEach((s, i) => { const r = s.getBoundingClientRect(); if (op(s) > 0.5 && (r.left < -1 || r.right > vw + 1)) P.push(`Saturday scrap ${i + 1} runs off the side`); });
    document.querySelectorAll('.saturday .scrap').forEach((s, i) => { if (op(s) > 0.5) overlap(s, '.saturday__copy', `Saturday scrap ${i + 1} and the text`); });
  }
  if (scene === 'peak') {
    onScreen('.peak__head', 'calendar heading');
    onScreen('.cal', 'calendar card');
    document.querySelectorAll('.cal .slot:not(.slot--ghost), .flyer .flyer__slot').forEach((s) => {
      const sr = s.getBoundingClientRect(); if (!sr.height || op(s) < 0.5) return;
      const pb = parseFloat(getComputedStyle(s).paddingBottom);
      s.querySelectorAll('b, .slot__more').forEach((t) => { if (getComputedStyle(t).display === 'none') return; const tr = t.getBoundingClientRect(); if (tr.bottom > sr.bottom - pb + 1.5) P.push(`calendar card "${(s.querySelector('b') || {}).textContent}" cuts its text`); });
    });
    const st = document.getElementById('peak-status'); if (st && !/4:45/.test(st.textContent)) P.push(`calendar status not resolved: "${st.textContent}"`);
  }
  if (scene === 'wa') {
    onScreen('.wa__head', 'WhatsApp heading');
    const win = R('.chat-window'), last = R('.msg--done');
    if (win && last && (last.bottom > win.bottom + 1 || last.top < win.top - 1)) P.push('WhatsApp: last message not inside the chat window');
    if (op('.msg--done') < 0.95) P.push('WhatsApp: last message not fully shown');
    onScreen('.wa__note', 'WhatsApp sample note');
    onScreen('.chat-window', 'WhatsApp chat window');
  }
  if (scene === 'roles') {
    const cards = [...document.querySelectorAll('.role')];
    const last = cards[cards.length - 1].getBoundingClientRect();
    if (last.left < -1) P.push(`roles: the rail slid too far, the last card (Stylist) is cut on the left by ${Math.round(-last.left)}px`);
    if (last.right > vw + 1) P.push(`roles: the last card (Stylist) never fully arrives (right edge ${Math.round(last.right)} of ${vw})`);
    cards.forEach((c, i) => { const r = c.getBoundingClientRect(); if (r.right > 0 && r.left < vw && r.bottom > vh + 1) P.push(`roles card ${i + 1} below the screen bottom by ${Math.round(r.bottom - vh)}px`); });
  }
  if (scene === 'trust') {
    const f = R('.pay--wa .pay__frame'), b = R('.paybubble');
    if (f && b && (b.left < f.left - 1 || b.right > f.right + 1 || b.top < f.top - 1 || b.bottom > f.bottom + 1)) P.push('payment bubble spills out of its photo');
    const t = document.querySelector('.trust__head'); if (t && t.scrollWidth > t.clientWidth + 1) P.push('payment heading wider than its box');
  }
  if (scene === 'close') {
    ['.close__head', '.picker', '#demo-link'].forEach((s) => { if (op(s) < 0.95) P.push(`close: ${s} not fully shown (opacity ${op(s).toFixed(2)})`); });
    onScreen('.close__head', 'close heading');
    onScreen('#demo-link', 'close Book a demo');
    onScreen('.foot', 'footer');
    overlap('.close__inner', '.foot', 'close text and footer');
    ['.close__head', '.picker', '#demo-link'].forEach((s) => overlap('.close__3d', s, `3D scissors and ${s}`));
    clickable('#branches', 'branch slider'); clickable('#demo-link', 'close Book a demo'); clickable('.foot a', 'footer Sign in');
  }
  return P;
}

// Runs once per device at the end: tap targets, small text, image sizing.
function pageChecks() {
  const out = { smallTargets: [], tinyText: [], images: [] };
  document.querySelectorAll('a[href], button, input, [role="button"]').forEach((e) => {
    const r = e.getBoundingClientRect(); if (!r.width) return;
    const name = (e.getAttribute('aria-label') || e.textContent || e.id || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 30);
    const min = Math.min(r.width, r.height);
    if (min < 44) out.smallTargets.push(`${name} (${Math.round(r.width)}×${Math.round(r.height)})`);
  });
  const seen = new Set();
  document.querySelectorAll('body *').forEach((e) => {
    if (!e.childNodes.length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
    if (e.closest('[aria-hidden="true"]') || e.closest('.flyers')) return;
    const fs = parseFloat(getComputedStyle(e).fontSize);
    if (fs < 12) { const k = `${e.className || e.tagName} ${fs.toFixed(1)}px`; if (!seen.has(k)) { seen.add(k); out.tinyText.push(k); } }
  });
  document.querySelectorAll('img').forEach((img) => {
    const r = img.getBoundingClientRect(); if (!r.width || !img.naturalWidth) return;
    const need = r.width * devicePixelRatio, ratio = img.naturalWidth / need;
    const src = (img.currentSrc || img.src).split('/').pop();
    if (ratio < 0.75) out.images.push(`${src} too small: ${img.naturalWidth}px wide, shown at ${Math.round(need)} device px`);
  });
  return out;
}

function a11yChecks() {
  const P = [];
  if (!document.documentElement.lang) P.push('html has no lang');
  const h1 = document.querySelectorAll('h1'); if (h1.length !== 1) P.push(`${h1.length} h1 elements`);
  let prev = 0; document.querySelectorAll('h1,h2,h3,h4').forEach((h) => { const l = +h.tagName[1]; if (prev && l > prev + 1) P.push(`heading jumps h${prev}→h${l}: "${h.textContent.trim().slice(0, 30)}"`); prev = l; });
  document.querySelectorAll('img').forEach((i) => { if (!i.hasAttribute('alt') && !i.closest('[aria-hidden="true"]')) P.push(`image without alt: ${i.src.split('/').pop()}`); });
  document.querySelectorAll('a[href], button').forEach((e) => { if (!(e.getAttribute('aria-label') || e.textContent.trim())) P.push(`link/button without a name: ${e.outerHTML.slice(0, 60)}`); });
  document.querySelectorAll('input').forEach((i) => { if (!(i.labels && i.labels.length) && !i.getAttribute('aria-label')) P.push(`input without a label: #${i.id}`); });
  if (!document.querySelector('main')) P.push('no <main> landmark');
  if (!document.querySelector('meta[name="viewport"]')) P.push('no viewport meta');
  return P;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const results = [];
  let a11y = null;
  for (const d of DEVICES) {
    const slug = d.name.toLowerCase().replace(/\s+/g, '-');
    fs.mkdirSync(path.join(OUT, slug), { recursive: true });
    const ctx = await browser.newContext({ viewport: { width: d.w, height: d.h }, deviceScaleFactor: d.dpr, isMobile: d.w < 700, hasTouch: d.touch });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('requestfailed', (r) => errors.push('request failed: ' + r.url()));
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    await page.goto(URL, { waitUntil: 'domcontentloaded' });
    // The loading screen: the mirror must fit and sit in the middle, then it must go away by itself.
    const loaderIssues = await page.evaluate(() => {
      const P = [], l = document.getElementById('loader');
      if (!l) return ['loader missing at start'];
      const m = l.querySelector('.loader__mirror').getBoundingClientRect();
      if (m.left < 0 || m.right > innerWidth || m.top < 0 || m.bottom > innerHeight) P.push('loader mirror runs off the screen');
      const L = l.getBoundingClientRect();   // the loader fills the visible area (beside a reserved desktop scrollbar gutter)
      if (L.width < innerWidth - 20 || L.height < innerHeight - 1) P.push('loader does not cover the screen');
      if (Math.abs((m.left + m.right) / 2 - (L.left + L.right) / 2) > 1 || Math.abs((m.top + m.bottom) / 2 - (L.top + L.bottom) / 2) > 1) P.push('loader mirror not centred');
      return P;
    });
    await page.screenshot({ path: path.join(OUT, slug, '0-loader.png') });
    const gone = await page.waitForFunction(() => !document.getElementById('loader') && !document.documentElement.classList.contains('is-loading'), null, { timeout: 8000 }).then(() => true, () => false);
    if (!gone) loaderIssues.push('loader still up after 8 s');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(900);

    const go = async (sel, p) => {
      await page.evaluate(([s, pp]) => { const el = document.querySelector(s); const top = el.getBoundingClientRect().top + scrollY; scrollTo(0, top + pp * Math.max(0, el.offsetHeight - innerHeight)); }, [sel, p]);
      await page.waitForTimeout(1700);
    };
    const scenes = [
      ['hero', async () => { await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(1200); }],
      ['saturday', () => go('.saturday', 0.95)],
      ['peak', () => go('#calendar', 0.97)],
      ['wa', () => go('.wa', 0.97)],
      ['roles', () => go('.roles', 1)],
      ['trust', async () => { await page.evaluate(() => { const p = document.querySelector('.trust__pair'); scrollTo(0, p.getBoundingClientRect().top + scrollY - 90); }); await page.waitForTimeout(1500); }],
      ['close', async () => { await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(1900); }],
    ];
    const problems = {};
    if (loaderIssues.length) problems.loader = loaderIssues;
    let i = 0;
    for (const [scene, move] of scenes) {
      await move();
      const p = await page.evaluate(sceneChecks, scene);
      if (p.length) problems[scene] = p;
      await page.screenshot({ path: path.join(OUT, slug, `${++i}-${scene}.png`) });
    }
    const pc = await page.evaluate(pageChecks);
    const bytes = await page.evaluate(() => performance.getEntriesByType('resource').reduce((s, e) => s + (e.transferSize || e.encodedBodySize || 0), 0) + (performance.getEntriesByType('navigation')[0] || {}).transferSize || 0);
    if (!a11y) a11y = await page.evaluate(a11yChecks);
    results.push({ device: d.name, size: `${d.w}×${d.h}`, problems, ...pc, pageKB: Math.round(bytes / 1024), errors: [...new Set(errors)] });
    const n = Object.values(problems).flat().length;
    console.log(`${d.name.padEnd(17)} ${`${d.w}×${d.h}`.padEnd(10)} ${n ? n + ' problem(s)' : 'OK'}  page ${Math.round(bytes / 1024)} KB  errors ${new Set(errors).size}`);
    for (const [s, list] of Object.entries(problems)) list.forEach((t) => console.log(`    [${s}] ${t}`));
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ url: URL, when: new Date().toISOString(), a11y, results }, null, 2));
  console.log('\naccessibility:', a11y.length ? a11y.join(' | ') : 'OK');
  const t = new Set(results.flatMap((r) => r.smallTargets)); console.log('tap targets under 44px (any device):', [...t].slice(0, 12).join(' | ') || 'none');
  const f = new Set(results.flatMap((r) => r.tinyText)); console.log('text under 12px (any device):', [...f].slice(0, 12).join(' | ') || 'none');
  const im = new Set(results.flatMap((r) => r.images)); console.log('images too small for the screen:', [...im].slice(0, 12).join(' | ') || 'none');
})().catch((e) => { console.error(e); process.exit(1); });

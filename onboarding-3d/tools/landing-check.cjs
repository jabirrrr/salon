// Checks the 3D landing page (landing.html) in headless Edge on the laptop's GPU: scrolls through the story act by
// act and back, takes a screenshot at each stop, and checks the devices, the shelves, the frame rate, the button and
// the page errors.  npm run dev (port 5200), then: node tools/landing-check.cjs [--phone]
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright-core");

const BASE = process.env.LANDING_URL ?? "http://localhost:5200/landing.html";
const OUT = path.join(__dirname, "..", "lab", "landing");
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find((p) => fs.existsSync(p));
const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`); };
// [file, p, label]
const STOPS = [
  ["0-hero", 0, "Hero: outside the doors"], ["1-walk", 0.185, "Walk in: under the arch"], ["2a-desk", 0.34, "The desk: the laptop open, bookings arriving"],
  ["2b-refused", 0.392, "A double booking refused"], ["2c-moved", 0.405, "…and moved to 4:45 PM"], ["3-team", 0.56, "The team, on the iPad"],
  ["4-whatsapp", 0.68, "WhatsApp booking and Pay"], ["5-menu", 0.858, "The menu: the wall stocked"], ["6-open", 1, "The salon, open"],
];

// runs in the page: the cards on the two device screens that are cut off, by their own edge, their list's or the screen's
const cutOff = () => {
  const bad = [];
  for (const screen of document.querySelectorAll(".screen")) {
    const box = screen.getBoundingClientRect(), k = box.width / screen.offsetWidth || 1;
    for (const el of screen.querySelectorAll(".booking, .row, .bubble, .menu-cat, .toast, .role-chip")) {
      if (getComputedStyle(el).visibility === "hidden") continue;
      const own = el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;
      let y = 0, x = 0; for (let e = el; e && e !== screen; e = e.offsetParent) { y += e.offsetTop; x += e.offsetLeft; }
      const list = el.closest(".day-grid, .list, .chat-body");
      let ly = 0; for (let e = list; e && e !== screen; e = e.offsetParent) ly += e.offsetTop;
      const out = y + el.offsetHeight > screen.offsetHeight || x + el.offsetWidth > screen.offsetWidth || (list && (y < ly || y + el.offsetHeight > ly + list.offsetHeight + 1));
      if (own || out) bad.push(`${own ? "own" : "list"}: ${el.textContent.slice(0, 40)}`);
    }
  }
  return bad;
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const phone = process.argv.includes("--phone");
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  const vp = phone ? { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: Number(process.env.W ?? 1440), height: Number(process.env.H ?? 900) } };
  const page = await browser.newPage(vp);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  // the loading screen and the longest freeze while the salon is prepared, noted by the page itself. bare: frames on
  // which the visitor could see the page before the live salon was there (the still picture must never show)
  const watch = () => {
    const o = (window.__open = { from: 0, to: 0, freeze: 0, bare: 0, bars: [] });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { o.freeze = Math.max(o.freeze, e.duration); })).observe({ type: "longtask", buffered: true });
    const tick = () => {
      const root = document.querySelector("#opening"), veil = root?.querySelector(".lp-open-veil"), fill = root?.querySelector(".lp-open-fill"), stage = document.querySelector(".lp-stage");
      if (root && !o.from) o.from = performance.now();
      if (!root && o.from && !o.to) o.to = performance.now();
      if (o.from && (!veil || Number(getComputedStyle(veil).opacity) < 0.99) && stage?.dataset.ready !== "true") o.bare += 1;
      if (fill) { const k = 1 + new DOMMatrix(getComputedStyle(fill).transform).m41 / fill.offsetWidth; if (!o.bars.length || Math.abs(k - o.bars.at(-1)) > 0.01) o.bars.push(Number(k.toFixed(2))); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  await page.addInitScript(watch);
  await page.goto(`${BASE}?mode=3d`);
  await page.waitForSelector('.lp-stage[data-ready="true"]', { timeout: 90000 });
  await page.waitForFunction(() => window.__open.to, null, { timeout: 15000 });
  const open = await page.evaluate(() => window.__open);
  await page.waitForFunction(() => !!window.__lpLid && !!window.__lpTablet, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  const scrollTo = async (p) => {
    await page.evaluate((p) => { const max = document.documentElement.scrollHeight - innerHeight; window.scrollTo({ top: p * max, behavior: "instant" }); }, p);
    await page.waitForFunction((p) => Math.abs(window.__landing.p - p) < 0.0006, p, { timeout: 15000 });
    await page.waitForTimeout(1200);   // the last products finish popping in
  };
  const state = () => page.evaluate(() => ({
    p: window.__landing.p,
    lid: Math.round((window.__lpLid.rotation.x * 180) / Math.PI),
    door: Math.round(Math.abs(((window.__three.scene.getObjectByName("door_l")?.rotation.y ?? 0) * 180) / Math.PI)),
    tablet: window.__lpTablet.visible,
    products: (() => { let n = 0; window.__three.scene.traverse((o) => { if (o.isInstancedMesh && o.name === "niche_products") { const m = new window.__three.camera.matrix.constructor(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); if (m.elements[0] > 0.5) n++; } } }); return n; })(),
    slips: [...document.querySelectorAll(".lp-slip")].filter((e) => e.style.visibility === "visible" && Number(e.style.opacity) > 0.05).length,
    bar: !!document.querySelector(".lp-bar"),
    veil: !!document.querySelector(".lp-veil"),
  }));
  const seen = {};
  for (const [file, p, label] of STOPS) {
    await scrollTo(p);
    await page.screenshot({ path: path.join(OUT, `${phone ? "phone-" : ""}${file}.jpg`), type: "jpeg", quality: 86 });
    seen[file] = await state();
    console.log(`${file.padEnd(12)} ${label.padEnd(42)} ${JSON.stringify(seen[file])}`);
  }
  check("the front doors start closed at the hero and swing open on scroll", seen["0-hero"].door === 0 && seen["1-walk"].door >= 70 && seen["6-open"].door >= 70, `${seen["0-hero"].door}° → ${seen["1-walk"].door}°`);
  check("the laptop is open at the desk and closed at the end", seen["2a-desk"].lid <= -5 && seen["6-open"].lid >= 85, `${seen["2a-desk"].lid}° / ${seen["6-open"].lid}°`);
  check("the iPad is held for the team, WhatsApp and the menu, and gone at the start and the end", seen["3-team"].tablet && seen["4-whatsapp"].tablet && seen["5-menu"].tablet && !seen["0-hero"].tablet && !seen["6-open"].tablet);
  check("the shelves fill to 36 with the menu", seen["5-menu"].products === 36 && seen["3-team"].products === 0, `${seen["3-team"].products} → ${seen["5-menu"].products}`);
  check("the logo is there from the start and opens straight onto the live salon (no still picture)", open.from > 0 && open.from < 1500 && open.bare === 0 && open.to < 12000, `there at ${(open.from / 1000).toFixed(1)} s, open at ${(open.to / 1000).toFixed(1)} s, ${open.bare} bare frames`);
  check("the name only fills forward, and fills up", open.bars.every((k, i) => !i || k >= open.bars[i - 1]) && open.bars.length > 8 && open.bars.at(-1) >= 0.98, `${open.bars.length} steps to ${open.bars.at(-1)}`);
  check("the page never freezes for long while the salon is prepared (< 1.5 s)", open.freeze < 1500, `longest ${(open.freeze / 1000).toFixed(2)} s`);
  check("no top bar and no full-screen blur veil in the close section",
    STOPS.every(([k]) => !seen[k].bar && !seen[k].veil));
  // the close (still at p = 1): its words, four cards, picker and footer all shown, inside the screen, clear of the footer
  const close = await page.evaluate(() => {
    const box = (el) => el.getBoundingClientRect();
    const shown = (el) => { const s = getComputedStyle(el); return s.visibility === "visible" && Number(s.opacity) > 0.99; };
    const foot = document.querySelector(".lp-foot"), fb = box(foot);
    const cards = [...document.querySelectorAll(".lp-card")];
    const parts = [".lp-close-title", ".lp-close-body", ".lp-picker", ".lp-close-cta", ".lp-close-note"].map((s) => [s, document.querySelector(s)])
      .concat(cards.map((c, i) => [`card ${i + 1}`, c]));
    const out = parts.filter(([, el]) => { const b = box(el); return b.top < 0 || b.bottom > fb.top || b.left < 0 || b.right > innerWidth; }).map(([s]) => s);
    return { cards: cards.length, shown: shown(foot) && cards.every(shown), out, footIn: fb.bottom <= innerHeight + 1 };
  });
  check("the close shows four recap cards, the branch picker and the footer, all inside the screen",
    close.cards === 4 && close.shown && close.out.length === 0 && close.footIn, close.out.length ? `outside: ${close.out.join(", ")}` : `${close.cards} cards`);
  const icons = () => page.evaluate(() => ({ n: document.querySelectorAll(".lp-obj i").length, moving: [...document.querySelectorAll(".lp-obj i")].filter((i) => i.getAnimations().some((a) => a.playState === "running")).length }));
  const iconsOn = await icons();
  await scrollTo(0.9);   // just before the close: no light switches here, so the page is at rest again right after
  const iconsOff = await icons();
  await scrollTo(1);
  check("the four 3D icons turn in the close, and stand still elsewhere", iconsOn.n === 4 && iconsOn.moving === 4 && iconsOff.moving === 0, `${iconsOn.moving} turning at the close, ${iconsOff.moving} before it`);
  // the branch picker, by real keys: 3 → 12, and both Book a demo emails carry the count
  await page.focus("#lp-branches");
  for (let i = 0; i < 9; i++) await page.keyboard.press("ArrowRight");
  const pick = await page.evaluate(() => [document.querySelector("#lp-branches-out").textContent, document.querySelector(".lp-close-cta").getAttribute("href")]);
  check("moving the branch picker puts the count into Book a demo", pick[0] === "12 branches" && pick[1].includes("Salon%20Desk%20demo%20for%2012%20branches"), pick[0]);
  // at rest: no frames
  const f0 = await page.evaluate(() => window.__lpFrames);
  await page.waitForTimeout(1500);
  const rest = (await page.evaluate(() => window.__lpFrames)) - f0;
  check("not scrolling: nothing is drawn (0 fps)", rest === 0, `${rest} frames in 1.5 s`);
  // scrubbing: scroll steadily from the desk to the menu and count frames
  await scrollTo(0.3);
  const s0 = await page.evaluate(() => [window.__lpFrames, performance.now()]);
  for (let i = 1; i <= 40; i++) { await page.evaluate((p) => { const max = document.documentElement.scrollHeight - innerHeight; window.scrollTo(0, p * max); }, 0.3 + i * 0.012); await page.waitForTimeout(50); }
  await page.waitForFunction(() => Math.abs(window.__landing.p - window.__landing.target) < 0.0006, null, { timeout: 15000 });
  const s1 = await page.evaluate(() => [window.__lpFrames, performance.now()]);
  const fps = Math.round(((s1[0] - s0[0]) * 1000) / (s1[1] - s0[1]));
  check("scrubbing through the story stays smooth (≥ 60 fps)", fps >= 60, `${fps} fps`);
  // real input: the page must scroll by the mouse wheel (and by touch on a phone), not only by script
  await scrollTo(0.3);
  const w0 = await page.evaluate(() => window.scrollY);
  if (phone) {
    const cdp = await page.context().newCDPSession(page);
    // a real finger: down, up the screen in steps, lift (CDP touch events; the synthetic scroll gesture does nothing headless)
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 180, y: 650 }] });
    for (let i = 1; i <= 12; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 180, y: 650 - i * 35 }] }); await page.waitForTimeout(16); }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } else {
    await page.mouse.move(720, 450);
    for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(60); }
  }
  await page.waitForTimeout(800);
  const w1 = await page.evaluate(() => window.scrollY);
  check(phone ? "a finger swipe scrolls the story" : "the mouse wheel scrolls the story", w1 > w0 + 200, `scrollY ${Math.round(w0)} → ${Math.round(w1)}`);
  // the device screens, filling up step by step: no card is ever sliced
  const cut = new Set();
  for (const p of [0.345, 0.36, 0.385, 0.392, 0.405, 0.54, 0.56, 0.62, 0.64, 0.66, 0.67, 0.68, 0.69, 0.79, 0.82, 0.858]) { await scrollTo(p); (await page.evaluate(cutOff)).forEach((t) => cut.add(`${p} ${t}`)); }
  check("no booking, message or menu row is cut off on the laptop or the iPad", cut.size === 0, [...cut].slice(0, 4).join(" | ") || "16 moments");
  // the bookings that fly in: hanging in the room, all landed once the day view is full, and back out when scrolled up
  const slipsAt = async (p) => { await scrollTo(p); return (await state()).slips; };
  const slips = [await slipsAt(0.25), await slipsAt(0.38), await slipsAt(0.25), seen["0-hero"].slips];
  check("the booking slips hang in the salon, all land in the laptop, and fly back out when scrolled up", slips[0] >= (phone ? 5 : 10) && slips[1] === 0 && slips[2] === slips[0] && slips[3] === 0, `${slips.slice(0, 3).join(" → ")}`);
  await scrollTo(0.15);
  const g0 = await page.evaluate(() => [window.__lpFrames, performance.now()]);
  for (let i = 1; i <= 54; i++) { await page.evaluate((p) => window.scrollTo(0, p * (document.documentElement.scrollHeight - innerHeight)), 0.15 + i * 0.005); await page.waitForTimeout(50); }
  await page.waitForFunction(() => Math.abs(window.__landing.p - window.__landing.target) < 0.0006, null, { timeout: 15000 });
  const g1 = await page.evaluate(() => [window.__lpFrames, performance.now()]);
  const slipFps = Math.round(((g1[0] - g0[0]) * 1000) / (g1[1] - g0[1]));
  check("scrubbing while the bookings fly stays smooth (≥ 60 fps)", slipFps >= 60, `${slipFps} fps`);
  // the mouse parallax: the camera slides, the buttons and the slider do not, and the page comes to rest again
  if (!phone) {
    await scrollTo(1);
    const at = () => page.evaluate(() => { const x = (s) => document.querySelector(s).getBoundingClientRect().left; return { cam: window.__three.camera.position.x, words: x(".lp-close-words"), still: ["#lp-branches", ".lp-close-cta"].map(x).join() }; });
    await page.mouse.move(10, 400); await page.waitForTimeout(3000); const a = await at();
    await page.mouse.move((vp.viewport.width) - 10, 400); await page.waitForTimeout(3000); const b = await at();
    const q0 = await page.evaluate(() => window.__lpFrames); await page.waitForTimeout(1000);
    const still = (await page.evaluate(() => window.__lpFrames)) - q0;
    const cm = Math.abs(a.cam - b.cam) * 100;
    check("the mouse slides the salon gently; the buttons and the slider stay put; then 0 fps", cm > 5 && cm < 20 && b.words - a.words > 4 && a.still === b.still && still === 0, `${cm.toFixed(0)} cm, words ${(b.words - a.words).toFixed(0)} px, ${still} frames at rest`);
    await page.mouse.move(vp.viewport.width / 2, vp.viewport.height / 2);
  }
  // back to the top: the shelves empty again, the laptop closed
  await scrollTo(0);
  const top = await state();
  check("scrolled back to the top: shelves empty, laptop closed, no iPad", top.products === 0 && top.lid >= 85 && !top.tablet, JSON.stringify(top));
  const href = await page.getAttribute(".lp-hero-actions a.btn", "href");
  check("Book a demo opens an email", href.startsWith("mailto:") && href.includes("subject=Salon%20Desk%20demo"), href.slice(0, 60));
  const signIns = await page.evaluate(() => [".lp-hero-actions .lp-btn-signin", ".lp-close-actions .lp-btn-signin", ".lp-foot a"].map((s) => document.querySelector(s)?.getAttribute("href")));
  check("Sign in links in Hero, Close and Footer point to the salon app", signIns.every((u) => u && u.endsWith("/signin")), signIns[0] ?? "missing");
  const words = await page.evaluate(() => [...document.querySelectorAll(".lp-words h1, .lp-words h2")].map((h) => h.textContent));
  check("every caption is in the page (screen readers, search)", words.length === 7, words.join(" | ").slice(0, 120));
  // a reload: the logo again, quicker; scrolling waits until the page shows; then the bar's own logo is in place
  await page.reload({ waitUntil: "commit" });
  await page.waitForFunction(() => window.__opening?.phase() === "loading", null, { timeout: 15000 });
  if (!phone) { await page.mouse.move(700, 450); await page.mouse.wheel(0, 600); }
  await page.keyboard.press("End");
  await page.waitForTimeout(150);
  const held = await page.evaluate(() => ({ y: window.scrollY, phase: window.__opening.phase() }));
  await page.waitForFunction(() => window.__open?.to, null, { timeout: 20000 });
  const back = await page.evaluate(() => ({ s: Number((window.__open.to / 1000).toFixed(1)), bare: window.__open.bare, hero: getComputedStyle(document.querySelector(".lp-hero")).opacity }));
  check("a reload: the logo again, no still picture, no scrolling behind it", held.phase === "loading" && held.y === 0 && back.bare === 0 && back.s < 6 && back.hero === "1", JSON.stringify(back));
  // the salon's files never arrive: the page opens anyway, on its still picture
  const stuck = await (await browser.newContext(vp)).newPage();
  await stuck.addInitScript(watch);
  await stuck.route("**/models/salon.glb", () => {});
  await stuck.goto(`${BASE}?mode=3d`);
  await stuck.waitForFunction(() => window.__open?.to, null, { timeout: 25000 });
  const late = await stuck.evaluate(() => ({ s: Number((window.__open.to / 1000).toFixed(1)), picture: !!document.querySelector(".lp-poster"), hero: getComputedStyle(document.querySelector(".lp-hero")).opacity }));
  check("the 3D never arrives: after about 10 s the page opens on its still picture", late.picture && late.hero === "1" && late.s > 9 && late.s < 14, JSON.stringify(late));
  await stuck.context().close();
  // no 3D at all (data saver, no WebGL): straight to the still picture
  const plain = await (await browser.newContext(vp)).newPage();
  await plain.addInitScript(watch);
  await plain.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true, effectiveType: "4g" } }));
  await plain.goto(BASE);
  await plain.waitForFunction(() => window.__open?.to, null, { timeout: 15000 });
  const p1 = await plain.evaluate(() => ({ s: Number((window.__open.to / 1000).toFixed(1)), picture: !!document.querySelector(".lp-poster"), canvas: !!document.querySelector(".lp-stage canvas") }));
  check("data saver: no 3D, the page opens on its still picture at once", p1.picture && !p1.canvas && p1.s < 6, JSON.stringify(p1));
  await plain.context().close();
  // the browser's guess about the connection swings to "3g", from the start and then to "2g" mid-visit: the 3D stays
  const guess = await (await browser.newContext(vp)).newPage();
  await guess.addInitScript(() => { window.__conn = { saveData: false, effectiveType: "3g", downlink: 5 }; Object.defineProperty(navigator, "connection", { value: window.__conn }); });
  await guess.goto(BASE);
  await guess.waitForSelector('.lp-stage[data-ready="true"]', { timeout: 40000 }).catch(() => {});
  await guess.evaluate(() => { window.__conn.effectiveType = "2g"; });
  await guess.waitForFunction(() => window.__opening?.phase() === "over", null, { timeout: 20000 });
  await guess.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await guess.waitForTimeout(1500);
  await guess.focus("#lp-branches"); await guess.keyboard.press("ArrowRight"); await guess.waitForTimeout(300);
  check("a wrong guess about the connection never takes the 3D away", await guess.evaluate(() => !!document.querySelector(".lp-stage canvas")));
  await guess.context().close();
  // reduced motion: no flying bookings and no mouse parallax
  const calm = await (await browser.newContext({ ...vp, reducedMotion: "reduce" })).newPage();
  calm.on("pageerror", (e) => errors.push(`reduced motion: ${e}`));
  await calm.goto(`${BASE}?mode=3d`);
  await calm.waitForSelector(".lp-hero-title");
  const calmMoves = await calm.evaluate(() => new Promise((done) => {   // while the loading screen leaves: does the salon or the logo move?
    let moved = false;
    const tick = () => { moved ||= document.getAnimations().some((a) => a.effect?.target?.matches?.(".lp-stage, .lp-open-mark")); if (document.querySelector("#opening")) requestAnimationFrame(tick); else done(moved); };
    tick();
  }));
  await calm.waitForTimeout(3000);
  await calm.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await calm.waitForTimeout(2500);
  if (!phone) { await calm.mouse.move(20, 300); await calm.waitForTimeout(800); }
  const c = await calm.evaluate((calmMoves) => ({ slips: document.querySelectorAll(".lp-slip").length, dx: document.querySelector(".lp-words").style.getPropertyValue("--dx"), turning: [...document.querySelectorAll(".lp-obj i")].filter((i) => i.getAnimations().length).length, glide: calmMoves }), calmMoves);
  check("reduced motion: the logo only fades, no flying bookings, no drift, still icons", !c.glide && c.turning === 0 && c.slips === 0 && (c.dx === "" || parseFloat(c.dx) === 0), JSON.stringify(c));
  await browser.close();
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  const failed = results.filter((r) => !r).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed · screenshots in lab/landing/`);
  process.exitCode = failed ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });

// Gate B check: drives the whole onboarding in headless Edge with real wheel scrolls and clicks, and records every
// phase change with its time, the frames drawn during each camera move, and a screenshot of every scene.
//   npm run dev                  (the app on :5200)
//   node tools/flow-check.cjs    → prints PASS/FAIL lines and a timeline; screenshots in lab/flow/
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright-core");

const BASE = process.env.APP_URL ?? "http://localhost:5200/";
const OUT = path.join(__dirname, "..", "lab", "flow");
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find((p) => fs.existsSync(p));
const results = [];
const check = (name, ok, detail = "") => { results.push([ok, name, detail]); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

async function recorder(page) {
  await page.evaluate(() => {
    window.__marks = [];
    window.__rigFrameCount = 0;
    const t0 = performance.now();
    let last = "";
    window.__flow.subscribe(() => {
      const s = window.__flow.get(), k = `${s.scene}:${s.phase}`;
      if (k !== last) { last = k; window.__marks.push([Math.round(performance.now() - t0), k, window.__rigFrameCount]); }
    });
  });
}
const waitKey = (page, key, timeout = 20000) => page.waitForFunction((k) => { const s = window.__flow.get(); return `${s.scene}:${s.phase}` === k; }, key, { timeout });
const marks = (page) => page.evaluate(() => window.__marks);
/** time and frames from mark `a` to mark `b`: the latest `b`, and the latest `a` before it */
function span(ms, a, b) {
  const j = ms.map(([, k]) => k).lastIndexOf(b);
  const i = j < 0 ? -1 : ms.slice(0, j).map(([, k]) => k).lastIndexOf(a);
  return i < 0 || j < 0 ? null : { ms: ms[j][0] - ms[i][0], frames: ms[j][2] - ms[i][2] };
}
/** the people in the salon (People.jsx): how many, and how many walk; null until they are in */
const people = (page) => page.evaluate(() => window.__three?.scene.getObjectByName("people")?.userData ?? null);
const waitPeople = (page) => page.waitForFunction(() => !!window.__three?.scene.getObjectByName("people"), null, { timeout: 30000 });
/** frames drawn in ms milliseconds */
async function framesIn(page, ms) {
  const a = await page.evaluate(() => window.__rigFrameCount);
  await page.waitForTimeout(ms);
  return (await page.evaluate(() => window.__rigFrameCount)) - a;
}
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: "jpeg", quality: 82 });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
  const errors = [];
  const watch = (page) => { page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); }); };

  // ───────────── desktop, 3D, the full flow ─────────────
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  watch(page);
  await page.goto(`${BASE}?fresh&mode=3d`);
  await page.waitForSelector('.stage[data-ready="true"]', { timeout: 90000 });
  const gpu = await page.evaluate(() => { const g = window.__three.gl.getContext(); const e = g.getExtension("WEBGL_debug_renderer_info"); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "unknown"; });
  console.log(`renderer: ${gpu}`);
  await recorder(page);
  const z0 = await page.evaluate(() => window.__three.camera.position.z);
  check("welcome starts outside the doors (C0)", near(z0, -3, 0.05), `camera z ${z0.toFixed(2)}`);
  const tmDesk = await page.evaluate(() => window.__three.gl.toneMapping);
  check("desktop: the post chain draws the image (renderer leaves tone mapping to it)", tmDesk === 0, `renderer tone mapping ${tmDesk}`);
  await shot(page, "1-welcome-outside");

  // the scroll entry, with the mouse wheel
  await page.mouse.move(720, 450);
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(80); }
  await page.waitForTimeout(900);
  const mid = await page.evaluate(() => ({ z: window.__three.camera.position.z, title: +getComputedStyle(document.querySelector("#welcome-title span")).opacity, phase: window.__flow.get().phase }));
  check("scrolling walks the camera in and fades the title", mid.z > -2.5 && mid.z < 2.2 && mid.title < 0.5 && mid.phase === "intro", `camera z ${mid.z.toFixed(2)}, title ${mid.title.toFixed(2)}`);
  await shot(page, "2-welcome-doorway");
  for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(60); }
  await page.waitForTimeout(1600);
  const end = await page.evaluate(() => ({ z: window.__three.camera.position.z, phase: window.__flow.get().phase, cta: !!document.querySelector("[data-panel=welcome] .btn-primary") }));
  check("end of the scroll: under the arch (C1), button shown", near(end.z, 2.2, 0.1) && end.phase === "rest" && end.cta, `camera z ${end.z.toFixed(2)}`);
  await shot(page, "3-welcome-arch");

  // Set up my salon → M1
  await page.getByRole("button", { name: "Set up my salon" }).click();
  await waitKey(page, "1:rest");
  let m = await marks(page);
  const m1 = span(m, "0:travel", "1:rest");
  check("M1 to the front desk takes ~3.2 s", m1 && near(m1.ms, 3200, 400), `${m1?.ms} ms, ${m1?.frames} frames (${Math.round((m1?.frames ?? 0) / ((m1?.ms ?? 1) / 1000))} fps)`);
  const scrolled = await page.evaluate(() => ({ y: window.scrollY, cls: document.documentElement.className }));
  check("the scroll track is gone after the entry", scrolled.y === 0 && !scrolled.cls.includes("scroll-entry"));
  await page.waitForTimeout(700);
  await shot(page, "4-front-desk");

  // empty Continue → errors, camera stays
  await page.getByRole("button", { name: /^Continue/ }).click();
  await page.waitForTimeout(600);
  const invalid = await page.evaluate(() => ({ n: document.querySelectorAll('[aria-invalid="true"]').length, phase: window.__flow.get().phase, scene: window.__flow.get().scene }));
  check("an empty form shows errors and the camera stays", invalid.n > 0 && invalid.phase === "rest" && invalid.scene === 1, `${invalid.n} fields flagged`);

  // fill with sample data → Continue → lights → M2
  await page.evaluate(() => window.__flow.fillSample());
  check("no people in the salon (removed in the reference pass)", (await people(page)) === null);
  await page.waitForTimeout(3000);   // the pointer drift eases back for ~2.5 s after the mouse last moved
  const sign = await page.evaluate(() => { let t = null; window.__three.scene.traverse((o) => { if (typeof o.text === "string" && o.material?.metalness > 0.5) t = o.text; }); return t; });
  check("the reception sign shows the salon's name from step 1", sign === "MAISON AURA", String(sign));
  const restFrames = await framesIn(page, 1500);
  check("at rest nothing is drawn (0 fps)", restFrames === 0, `${restFrames} frames in 1.5 s`);
  await page.getByRole("button", { name: /^Continue/ }).click();
  await page.waitForTimeout(700);
  await shot(page, "5-front-desk-lighting");
  await page.waitForFunction(() => window.__flow.get().phase === "travel", null, { timeout: 10000 });
  const deskCard = await page.evaluate(() => !!document.querySelector("[data-journey]"));
  check("desktop: no journey card during moves (the whole screen is the moving salon)", !deskCard);
  await waitKey(page, "2:rest");
  m = await marks(page);
  const l1 = span(m, "1:lighting", "1:outro"), m2 = span(m, "1:travel", "2:rest");
  check("front desk lights for ~1.3 s, then M2 ~3.6 s", l1 && near(l1.ms, 1300, 250) && m2 && near(m2.ms, 3600, 400), `lights ${l1?.ms} ms; M2 ${m2?.ms} ms, ${m2?.frames} frames`);
  await page.waitForTimeout(700);
  await shot(page, "6-team");

  // Back → the camera really moves back, lights kept
  await page.getByRole("button", { name: "Back" }).click();
  await waitKey(page, "1:rest");
  m = await marks(page);
  const back = span(m, "2:travel", "1:rest");
  const litAfterBack = await page.evaluate(() => window.__flow.get().lit[1]);
  check("Back moves the camera back in ~1.6 s and keeps the desk lit", back && near(back.ms, 1600, 300) && litAfterBack, `${back?.ms} ms, ${back?.frames} frames`);
  await page.getByRole("button", { name: /^Continue/ }).click();
  await waitKey(page, "2:rest");

  // Team → M3 → menu
  await page.getByRole("button", { name: /^Continue/ }).click();
  await waitKey(page, "3:rest");
  m = await marks(page);
  const m3 = span(m, "2:travel", "3:rest");
  const l2 = span(m, "2:lighting", "2:outro");
  check("mirror halos light for ~1.8 s, then M3 ~4.0 s", l2 && near(l2.ms, 1800, 250) && m3 && near(m3.ms, 4000, 400), `lights ${l2?.ms} ms; M3 ${m3?.ms} ms, ${m3?.frames} frames`);
  await page.waitForTimeout(700);
  await shot(page, "7-menu");

  // Menu → M4 → the finale
  await page.getByRole("button", { name: /^Continue/ }).click();
  await waitKey(page, "4:lighting");
  await page.waitForTimeout(800);
  await shot(page, "8-ready-opening");
  await waitKey(page, "4:rest");
  m = await marks(page);
  const m4 = span(m, "3:travel", "4:lighting"), lf = span(m, "4:lighting", "4:rest");
  check("M4 ~4.0 s, then the whole salon opens (~1.7 s)", m4 && near(m4.ms, 4000, 400) && lf && near(lf.ms, 1700, 250), `M4 ${m4?.ms} ms, ${m4?.frames} frames; opening ${lf?.ms} ms`);
  await page.waitForTimeout(1200);
  await shot(page, "9-ready");
  await page.getByRole("button", { name: "Enter your dashboard" }).click();
  await waitKey(page, "4:ended", 5000);
  check("Enter your dashboard bridges to the app", true);
  console.log("timeline:", JSON.stringify(await marks(page)));
  await page.close();

  // ───────────── reduced motion: no scroll, cuts ─────────────
  const rm = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  watch(rm);
  await rm.goto(`${BASE}?fresh&mode=3d&sample`);
  await rm.waitForSelector('.stage[data-ready="true"]', { timeout: 90000 });
  await recorder(rm);
  const rmState = await rm.evaluate(() => ({ phase: window.__flow.get().phase, track: !!document.querySelector(".entry-track") }));
  check("reduced motion: no scroll track, the button straight away", rmState.phase === "rest" && !rmState.track);
  await rm.getByRole("button", { name: "Set up my salon" }).click();
  await waitKey(rm, "1:rest");
  const cut = span(await marks(rm), "0:travel", "1:rest");
  check("reduced motion: the move is a ~0.3 s cut", cut && cut.ms <= 700, `${cut?.ms} ms`);
  await rm.waitForTimeout(2500);
  const rmFrames = await framesIn(rm, 1500);
  check("reduced motion: nothing moves at rest (0 fps)", rmFrames === 0, `${rmFrames} frames in 1.5 s`);
  await rm.close();

  // ───────────── still pictures: no 3D downloaded ─────────────
  const st = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  watch(st);
  const reqs = [];
  st.on("request", (r) => reqs.push(r.url()));
  await st.goto(`${BASE}?fresh&mode=stills&sample`);
  await st.waitForSelector('.stage[data-mode="stills"]');
  await st.waitForFunction(() => window.__flow.get().phase === "rest", null, { timeout: 8000 });
  await st.getByRole("button", { name: "Set up my salon" }).click();
  await st.waitForFunction(() => window.__flow.get().scene === 1 && window.__flow.get().phase === "rest", null, { timeout: 8000 });
  await st.waitForTimeout(600);
  await shot(st, "10-stills-front-desk");
  const threeAsked = reqs.filter((u) => /SalonScene|World\.jsx|salon\.glb|three/.test(u));
  check("still pictures: the flow works and no 3D is downloaded", threeAsked.length === 0, threeAsked.slice(0, 2).join(", "));
  await st.close();

  // ───────────── phone: the salon band and the typing strip ─────────────
  const ph = await browser.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  watch(ph);
  await ph.goto(`${BASE}?fresh&mode=3d&sample&scene=1`);
  await ph.waitForSelector('.stage[data-ready="true"]', { timeout: 90000 });
  await ph.waitForTimeout(800);
  const tmPhone = await ph.evaluate(() => window.__three.gl.toneMapping);
  check("phone: no post chain (the renderer's own Neutral tone mapping)", tmPhone === 7, `renderer tone mapping ${tmPhone}`);
  await ph.waitForTimeout(2500);
  const phFrames = await framesIn(ph, 1500);
  check("phone: at rest nothing is drawn (0 fps)", phFrames === 0, `${phFrames} frames in 1.5 s`);
  const band = await ph.evaluate(() => Math.round(document.querySelector(".stage").getBoundingClientRect().height));
  check("phone: the salon is a band on top (~40% of the screen)", near(band, 325, 30), `${band} px`);
  await shot(ph, "11-phone-front-desk");
  await ph.locator("[data-panel=business] input").first().tap();
  await ph.waitForTimeout(700);
  const strip = await ph.evaluate(() => Math.round(document.querySelector(".stage").getBoundingClientRect().height));
  check("phone: while typing, the band shrinks to a strip", strip < 120, `${strip} px`);
  await ph.waitForTimeout(600);
  const typingFrames = await framesIn(ph, 1500);
  check("phone: while typing, nothing is drawn (0 fps)", typingFrames === 0, `${typingFrames} frames in 1.5 s`);
  await shot(ph, "12-phone-typing");
  await ph.close();

  // ───────────── phone: the journey card fills the screen under the band during moves ─────────────
  const jc = await browser.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  watch(jc);
  await jc.goto(`${BASE}?fresh&mode=3d&sample`);
  await jc.waitForSelector('.stage[data-ready="true"]', { timeout: 90000 });
  await jc.evaluate(() => window.__flow.skip());   // the welcome's scroll entry, done
  await jc.waitForFunction(() => window.__flow.get().phase === "rest", null, { timeout: 8000 });
  const card = () => jc.evaluate(() => { const c = document.querySelector("[data-journey]"); return c ? { kind: c.dataset.journey, text: c.innerText.replace(/\s+/g, " ") } : null; });
  const midMove = async (name, wait = 1400) => {
    await jc.waitForFunction(() => window.__flow.get().phase === "travel", null, { timeout: 10000 });
    await jc.waitForTimeout(wait);
    await shot(jc, name);
    return card();
  };
  const arrive = (k) => jc.waitForFunction((n) => window.__flow.get().phase === "rest" && window.__flow.get().scene === n, k, { timeout: 15000 });
  await jc.getByRole("button", { name: "Set up my salon" }).tap();
  const j1 = await midMove("13-phone-journey-m1");
  check("phone: mid-move, the journey card shows the step ahead", j1?.kind === "forward" && /Step 1 of 3/.test(j1.text) && /Your front desk/.test(j1.text) && /Walking in/.test(j1.text), j1?.text.slice(0, 80));
  await arrive(1);
  await jc.waitForTimeout(400);
  const handed = await jc.evaluate(() => !document.querySelector("[data-journey]") && !!document.querySelector("[data-panel=business]"));
  check("phone: on arrival the card gives way to the step's panel", handed);
  await jc.getByRole("button", { name: /^Continue/ }).tap();
  const j2 = await midMove("14-phone-journey-m2");
  check("phone: the next move shows step 2, with the front desk ticked and summed up", j2?.kind === "forward" && /Step 2 of 3/.test(j2.text) && /Your team/.test(j2.text) && /Maison Aura · 2 branches/.test(j2.text), j2?.text.slice(0, 120));
  await arrive(2);
  await jc.waitForTimeout(400);
  await jc.getByRole("button", { name: "Back" }).tap();
  const jb = await midMove("15-phone-journey-back", 600);
  check("phone: going Back, the card says so", jb?.kind === "back" && /Back to step 1/.test(jb.text) && /Heading back to the front desk/.test(jb.text), jb?.text.slice(0, 80));
  await arrive(1);
  for (const k of [2, 3]) { await jc.waitForTimeout(400); await jc.getByRole("button", { name: /^Continue/ }).tap(); await arrive(k); }
  await jc.waitForTimeout(400);
  await jc.getByRole("button", { name: /^Continue/ }).tap();
  const j4 = await midMove("16-phone-journey-m4");
  check("phone: the last move: all set, three steps ticked", j4?.kind === "forward" && /All set/.test(j4.text) && /Opening your salon/.test(j4.text) && /70 services/.test(j4.text), j4?.text.slice(0, 120));
  await jc.waitForFunction(() => window.__flow.get().phase === "lighting" && window.__flow.get().scene === 4, null, { timeout: 15000 });
  await jc.waitForTimeout(500);
  await shot(jc, "17-phone-journey-opening");
  const jo = await card();
  check("phone: while the salon opens, the card stays (lights coming on)", jo?.kind === "opening" && /Turning on every light/.test(jo.text), jo?.text.slice(0, 80));
  await jc.close();

  await browser.close();
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  const failed = results.filter(([ok]) => !ok).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed · screenshots in lab/flow/`);
  process.exitCode = failed ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });

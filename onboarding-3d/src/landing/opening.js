// The opening: the page's loading screen, which turns into the page (Mohamed, 2026-12-16: "a logo progress bar until our
// site loads in the background, seamless"). Its markup and styles are in landing.html, so the logo is on screen before
// any code has arrived; this file runs it.
//   1  the chair draws itself over its own faint outline and "Salon Desk" rises in (first load of a visit; a reload
//      starts with the logo in place, so it is quicker); the name itself is the progress bar (his pick of four moving
//      mocks): pale at first, it fills dark from left to right with the salon's real progress (setLoad)
//   2  the salon is built behind the cream: its files at once, the heavy work once the chair is drawn (onBuild)
//   3  once the live salon has been drawn, the chair and the name glide into their places in the top bar while the cream
//      clears and the headline arrives. The still picture never shows
// The heavy work blocks the page's own code for up to half a second at a time, so the filling and the glide move only by
// transform and opacity, which the browser keeps playing meanwhile.
// It never holds a visitor for long: after MAX_MS the page opens on its still picture and the 3D joins when it can; the
// same when there is no 3D. With reduced motion the logo is simply there, then fades.
import { onLoad } from "./landingStore.js";

const SEEN = "salon-desk-opening";
const MAX_MS = 10000, MORE_MS = 4000;
const STEPS = [0, 0.16, 0.62, 0.92, 1];   // where the real milestones are (LandingWorld.jsx): code in, files in, surfaces ready, drawn
const SCROLL_KEYS = new Set([" ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "Home", "End"]);

const $ = (s) => document.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let phase = "idle";   // idle → loading → opening → over
let drawn = Promise.resolve(), calm = false, built = false, hooks = {}, release = () => {};

/** The page is still hidden behind the loading screen. */
export const covering = () => (phase === "idle" || phase === "loading") && !!$("#opening");

/** Resolves once the browser draws at an even pace, or after `max` ms. */
function steady(max) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    let last = t0, even = 0;
    const tick = () => {
      const now = performance.now();
      even = now - last < 34 ? even + 1 : 0;
      last = now;
      if (even >= 4 || now - t0 > max) resolve(); else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

// ---------- the progress: the name fills from pale to dark ----------
let at = 0, runs = [];
const shift = (k, dir) => ({ transform: `translateX(${((k - 1) * 100 * dir).toFixed(2)}%)` });
/** Fills from `now` to k, then (short of the end) on slowly to `later`, so it never looks stuck. */
function fillTo(k, later, ms) {
  const fill = $("#opening .lp-open-fill");
  const now = Math.min(1, Math.max(0, 1 + new DOMMatrix(getComputedStyle(fill).transform).m41 / fill.offsetWidth)), to = Math.max(now, k);
  const before = runs;
  // the dark copy slides in from the left; its letters slide the other way by as much, so they stand still
  runs = [[fill, 1], [fill.firstElementChild, -1]].map(([el, dir]) => el.animate(
    later ? [{ ...shift(now, dir), easing: "ease-out" }, { ...shift(to, dir), offset: 0.12, easing: "cubic-bezier(.1,.5,.4,1)" }, shift(Math.max(to, later), dir)] : [shift(now, dir), shift(1, dir)],
    { duration: ms, easing: later ? "linear" : "cubic-bezier(.3,0,.2,1)", fill: "forwards" },
  ));
  before.forEach((a) => a.cancel());
}
/**
 * The real progress has reached k: fill to it, then creep towards the next milestone without reaching it. Two frames
 * later: right after a long piece of work the page's clock is behind what is on screen, and the fill would slip back.
 */
let queued = false;
function advance(k) {
  if (k <= at) return;
  at = k;
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    queued = false;
    if (!$("#opening")) return;
    if (at >= 1) fillTo(1, 0, 320);
    else fillTo(at, at + ((STEPS.find((s) => s > at) ?? 1) - at) * 0.8, 3000);
  }));
}

// ---------- 1: the logo ----------
async function draw() {
  const root = $("#opening"), ink = root.querySelector(".lp-open-ink"), word = root.querySelector(".lp-open-word");
  let first = true;
  try { first = !sessionStorage.getItem(SEEN); sessionStorage.setItem(SEEN, "1"); } catch { /* private mode: it draws every time */ }
  // the name needs its typeface; it is self-hosted and quick, but never wait long for it
  const type = Promise.race([document.fonts.load('600 22px "Oswald"', "Salon Desk"), wait(600)]).catch(() => {});
  const rise = (delay) => type.then(() => word.animate([{ opacity: 0, translate: "0 8px" }, { opacity: 1, translate: "0 0" }], { duration: calm ? 1 : 380, delay, easing: "cubic-bezier(.2,.7,.3,1)", fill: "both" }));
  if (calm || !first) {
    ink.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calm ? 1 : 200, fill: "forwards" });
    rise(0);
    return;
  }
  await steady(300);
  ink.style.opacity = 1;
  ink.querySelectorAll("path").forEach((path, i) => path.animate([{ strokeDashoffset: 64 }, { strokeDashoffset: 0 }], { duration: 720, delay: i * 90, easing: "ease-out", fill: "both" }));
  rise(420);
  await wait(1000);
}

/** Starts it (once; React may ask twice in development). onBuild: the heavy work may begin · onOver: the page is clear. */
export function startOpening({ reduce, onBuild, onOver }) {
  hooks = { onBuild, onOver };
  if (built) onBuild();
  if (phase === "over") onOver();
  if (phase !== "idle") return;
  const root = $("#opening");
  if (!root) { phase = "over"; built = true; onBuild(); onOver(); return; }
  phase = "loading";
  calm = reduce;
  fillTo(0, 0.13, 4000);
  // the page underneath must not wander off unseen: no scrolling until it shows
  const block = (e) => { if (e.type !== "keydown" || SCROLL_KEYS.has(e.key)) e.preventDefault(); };
  root.addEventListener("wheel", block, { passive: false });
  root.addEventListener("touchmove", block, { passive: false });
  window.addEventListener("keydown", block);
  const off = onLoad(advance);
  let limit = setTimeout(() => {
    if (at < 0.62) openPage(); else limit = setTimeout(openPage, MORE_MS);   // all the files are in: it is nearly there
  }, Math.max(0, MAX_MS - performance.now()));
  release = () => { off(); clearTimeout(limit); window.removeEventListener("keydown", block); root.style.pointerEvents = "none"; };
  drawn = draw().then(() => { built = true; hooks.onBuild(); });
}

/** 3: the page opens (the live salon is drawn; or there is no 3D, or it is taking too long). */
export async function openPage() {
  if (phase !== "loading") return;
  phase = "opening";
  const root = $("#opening");
  await drawn;
  advance(1);
  // a hair off opaque (not visible): the browser now draws the page under it, so the first, slow drawing of its frosted
  // glass happens while the name fills up and not in the middle of the glide
  const all = [];
  const play = (el, frames, options) => { if (el) all.push(el.animate(frames, { duration: 1100, fill: "both", ...options })); };
  if (!calm) play($(".lp-hero"), [{ opacity: 0 }, { opacity: 0 }], { duration: 1 });   // the headline waits for its turn, below
  root.querySelector(".lp-open-veil").style.opacity = 0.998;
  await wait(120);
  await Promise.all([wait(260), steady(600)]);
  release();
  const bar = $(".lp-bar"), brandMark = $(".lp-bar .lp-brand-mark svg"), brandName = $(".lp-bar .lp-brand-name");
  const mark = root.querySelector(".lp-open-mark"), word = root.querySelector(".lp-open-word");
  const glide = !calm && bar && Number(getComputedStyle(bar).opacity) > 0.5;   // the page may open part-way down, where the bar is away
  root.querySelector(".lp-open-pale").style.opacity = 0;   // the name is all dark now: no pale edge under it as it shrinks
  if (calm) play(root, [{ opacity: 1 }, { opacity: 0 }], { duration: 240 });
  else {
    play(root.querySelector(".lp-open-veil"), [{ opacity: 0.998 }, { opacity: 0 }], { duration: 760, delay: 180, easing: "cubic-bezier(.45,0,.4,1)" });
    play($(".lp-stage"), [{ transform: "scale(1.035)" }, { transform: "none" }], { duration: 1400, delay: 120, easing: "cubic-bezier(.2,.6,.2,1)" });
    play($(".lp-hero"), [{ opacity: 0 }, { opacity: 1 }], { duration: 680, delay: 560, easing: "cubic-bezier(.2,.7,.3,1)" });
    if (glide) {
      // the chair leads and the name follows a beat later, so they never touch on the way
      const to = (el, target, start, end, options) => {
        const move = { easing: "cubic-bezier(.6,0,.2,1)", ...options };
        const b = target.getBoundingClientRect(), a = el.getBoundingClientRect();
        const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
        play(el, [{ transform: start }, { transform: end(dx, dy) }], move);
        play(target, [{ opacity: 0 }, { opacity: 0 }], move);   // the bar's own one waits for this to land on it
      };
      to(mark, brandMark, getComputedStyle(mark).transform, (x, y) => `translate(${x}px, ${y}px) scale(${brandMark.getBoundingClientRect().width / 16})`, { duration: 830 });
      to(word, brandName, getComputedStyle(word).transform, (x, y) => `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(1)`, { duration: 880, delay: 40 });
    } else for (const el of [mark, word]) play(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 });
  }
  await Promise.all(all.map((a) => a.finished.catch(() => {})));
  root.remove();
  all.forEach((a) => a.cancel());
  phase = "over";
  hooks.onOver();
}

if (import.meta.env.DEV) window.__opening = { phase: () => phase, at: () => at };   // for tools/landing-check.cjs

// The landing page's one moving number: how far through the story the visitor has scrolled (0 … 1).
//   target   the raw scroll position (set on every scroll event)
//   p        the smoothed position the 3D and the captions follow (LandingRig eases p toward target every frame)
// Readers subscribe; React components derive a small step from p (useStep) so they re-render only when it changes.
import { useSyncExternalStore } from "react";

const subs = new Set();
export const landing = { target: 0, p: 0, invalidate: null };
export function setP(p) { landing.p = p; subs.forEach((f) => f(p)); }
export function onP(f) { subs.add(f); return () => subs.delete(f); }
/** A value derived from p (keep it discrete: a count, a step, a flag), re-rendering only when it changes. */
export const useStep = (fn) => useSyncExternalStore(onP, () => fn(landing.p));
/** How far (0 … 1) p is through [a, b]. */
export const span = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));

// The parallax: where the mouse is (tx, ty: -1 … 1 across the screen) and the eased value the camera and the words
// follow (x, y). LandingRig moves it; onDrift tells the words.
export const drift = { x: 0, y: 0, tx: 0, ty: 0 };
const driftSubs = new Set();
export function setDrift(x, y) { drift.x = x; drift.y = y; driftSubs.forEach((f) => f(x, y)); }
export function onDrift(f) { driftSubs.add(f); return () => driftSubs.delete(f); }

// The loading: how much of the 3D salon is really ready (0 … 1, never backwards). LandingWorld reports it, the loading
// screen's bar follows it (opening.js).
let load = 0;
const loadSubs = new Set();
export function setLoad(k) { if (k > load) { load = Math.min(1, k); loadSubs.forEach((f) => f(load)); } }
export function onLoad(f) { loadSubs.add(f); f(load); return () => loadSubs.delete(f); }

// Development only: landing.html?fx=off shows the page without the parallax and the flying bookings, to compare
export const FX = !(import.meta.env.DEV && new URLSearchParams(window.location.search).get("fx") === "off");

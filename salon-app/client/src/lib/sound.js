// Two notification sounds, made with Web Audio (no sound files, no packages):
//   normal = one soft two-note chime (new bookings, changes on other days);
//   urgent = a louder, sharper triple beep (a customer waiting on WhatsApp, today's booking cancelled or moved,
//            a stylist absent today). Plays once per event, never repeats.
// Browsers keep sound blocked until the person clicks or taps the page, so the first click unlocks it.
// The on/off choice is kept in this browser (localStorage "salon.sound"), on unless switched off.

const KEY = "salon.sound";
let ctx = null;          // the AudioContext, made on the first click or tap
let installed = false;
let memo = null;         // the choice, read once from storage
const listeners = new Set();

/** Sound on? Default on; a browser that blocks storage just keeps the default. */
export function soundOn() {
  if (memo !== null) return memo;
  try { memo = localStorage.getItem(KEY) !== "off"; } catch { memo = true; }
  return memo;
}
export function setSoundOn(on) {
  memo = !!on;
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* storage blocked: the choice lasts until reload */ }
  listeners.forEach((fn) => fn(memo));
}
/** For the switch in the bell: called with true/false when the choice changes (also from another component). */
export function onSoundChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

function audio() {
  if (ctx) return ctx;
  const AC = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  try { ctx = new AC(); } catch { ctx = null; }
  return ctx;
}

function unlock() {
  const c = audio();
  if (!c) return remove();
  // Safari unlocks only after something actually plays inside the tap: one silent sample
  try {
    const src = c.createBufferSource();
    src.buffer = c.createBuffer(1, 1, 22050);
    src.connect(c.destination);
    src.start(0);
  } catch { /* nothing to do */ }
  if (c.state === "running") return remove();
  c.resume().then(() => { if (c.state === "running") remove(); }).catch(() => {});
}
const EVENTS = ["pointerdown", "keydown", "touchend"];
function remove() { EVENTS.forEach((e) => document.removeEventListener(e, unlock, true)); }

/** Listen for the first click / tap / key press that lets the browser play sound. Safe to call many times. */
export function initSound() {
  if (installed || typeof document === "undefined") return;
  installed = true;
  EVENTS.forEach((e) => document.addEventListener(e, unlock, true));
}

// One note: a quick rise, then a fade. type "sine" is soft, "square" is sharp.
function note(c, out, { at, freq, dur, type = "sine", peak }) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(g).connect(out);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

const SOUNDS = {
  // soft two-note chime, rising (E5 → A5)
  normal: (c, out, t) => {
    note(c, out, { at: t, freq: 659.25, dur: 0.45, peak: 0.18 });
    note(c, out, { at: t + 0.16, freq: 880, dur: 0.6, peak: 0.16 });
  },
  // louder, sharper: three short square beeps
  urgent: (c, out, t) => {
    for (let i = 0; i < 3; i++) note(c, out, { at: t + i * 0.2, freq: 1046.5, dur: 0.13, type: "square", peak: 0.22 });
  },
};

/** Play one sound now (the Test buttons use this: it plays even with sound switched off). */
export function playSound(level) {
  const c = audio();
  if (!c || !SOUNDS[level]) return false;
  if (c.state === "suspended") c.resume().catch(() => {});
  const out = c.createGain();
  out.gain.value = 1;
  out.connect(c.destination);
  SOUNDS[level](c, out, c.currentTime + 0.03);
  return true;
}

// Several checks can find something at almost the same moment (the bell and the chats): gather them for a moment and
// play one sound, the urgent one if any of them was urgent. Right after an urgent sound, a normal one is skipped.
let pending = null;
let timer = null;
let lastUrgent = 0;
const RANK = { normal: 1, urgent: 2 };

/** Something new arrived: play its sound once, if sound is on. */
export function alertSound(level) {
  if (!RANK[level] || !soundOn()) return;
  if (!pending || RANK[level] > RANK[pending]) pending = level;
  if (timer) return;
  timer = setTimeout(() => {
    const lv = pending;
    pending = null;
    timer = null;
    if (!soundOn()) return;
    if (lv === "normal" && Date.now() - lastUrgent < 3000) return;
    if (lv === "urgent") lastUrgent = Date.now();
    playSound(lv);
  }, 300);
}

/**
 * Remembers which events have already been heard. The first answer after opening the page only sets the starting
 * point (no sound for what was already there); after that, `fresh(keys)` returns the keys never seen before.
 */
export function eventMemory() {
  let known = null;
  return {
    fresh(keys) {
      if (!known) { known = new Set(keys); return []; }
      const out = keys.filter((k) => !known.has(k));
      out.forEach((k) => known.add(k));
      return out;
    },
  };
}

// The onboarding flow: one small store beside React (useSyncExternalStore). The stage (3D world or still pictures)
// reads it; the forms write the draft and ask for the next scene. Copied from cinematic-onboarding, adapted for 3D.
//
//   welcome:intro (scroll entry) → welcome:rest ─Begin→ outro → travel(M1) → business:rest
//   business:rest ─Continue✓→ lighting (its zone warms up) → outro → travel(M2) → team:rest → … → done → lighting(final)
//   Back (any panel) → 3D: the camera really moves back (1.6 s); stills: a crossfade. Lights stay as they were.
//   The draft autosaves (never passwords).
import { useSyncExternalStore } from "react";
import { SCENES, TIMING, announceFor } from "./scenes.js";
import { emptyBusiness, emptyPerson, emptyService, suggestShifts, branchForShifts, defaultHours } from "../lib/rules.js";
import { SAMPLE_MENU } from "../lib/sampleMenu.js";

const KEY = "salon.onboarding.v1";
const blankDraft = () => ({ business: emptyBusiness(), team: [], menu: [], menuChoice: null, nextKey: 100 });
const NO_LIGHTS = () => SCENES.map(() => false);

const s = {
  scene: 0,
  phase: "intro",          // intro | rest | lighting | outro | travel | leaving | ended
  lit: NO_LIGHTS(),
  travel: null,            // { id, from, to, back? } — a camera move; the stage calls arrive(id) when it ends
  back: null,              // { id, from, lit } — the scene we just left with Back, fading out over the new one
  draft: blankDraft(),
  passwords: null,         // made on arrival at the last scene; shown once; never saved
  env: { reduce: false, threeD: true },
  typing: false,           // a field has focus on a phone: the salon band shrinks to a strip
  saved: false,
  announce: "",
  // prototype switches (PrototypeBar)
  forceMode: "auto",       // auto | 3d | stills
  forceReduce: false,
  threeFailed: null,       // why the 3D world stopped (lost its GPU context, crashed): the stage falls back to stills
};

// ---------- restore a saved draft ----------
try {
  const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
  if (saved?.v === 1 && saved.draft?.business) {
    s.draft = { ...blankDraft(), ...saved.draft };
    s.scene = Math.max(0, Math.min(SCENES.length - 1, saved.scene | 0));
    s.lit = Array.isArray(saved.lit) && saved.lit.length === SCENES.length ? saved.lit : NO_LIGHTS();
    s.phase = s.scene === 0 ? "intro" : "rest";
    if (s.scene === SCENES.length - 1) s.passwords = makePasswords(s.draft.team);
  }
} catch { /* storage blocked or old data: start fresh */ }

// ---------- plumbing ----------
const subs = new Set();
const emit = () => subs.forEach((f) => f());
let seq = 0;                      // bumping it cancels every pending step of the current sequence
const timers = new Set();
const later = (ms, fn) => {
  const mine = seq;
  const t = setTimeout(() => { timers.delete(t); if (mine === seq) fn(); }, ms);
  timers.add(t);
};
const cancel = () => { seq += 1; timers.forEach(clearTimeout); timers.clear(); };
let travelSeq = 0;
let saveTimer = null;
function persistSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ v: 1, scene: s.scene, lit: s.lit, draft: s.draft }));
      s.saved = true;
      emit();
    } catch { /* storage full or blocked: the flow still works for this visit */ }
  }, 300);
}
const withLit = (i) => s.lit.map((v, j) => v || j === i);
const dur = (ms) => (s.env.reduce ? 0 : ms);

function startTravel(from, to, back = false) {
  s.travel = { id: ++travelSeq, from, to, back };
  s.phase = "travel";
  s.typing = false;
  emit();
  // The stage calls arrive() when the move ends. This watchdog only exists so nobody is ever stuck mid-move.
  const ms = back ? TIMING.back3d : SCENES[to].moveIn ?? 4000;
  later(ms + 5000, () => flow.arrive());
}

function makePasswords(team) {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  const pick = (n) => {
    const out = new Uint32Array(n);
    (globalThis.crypto ?? { getRandomValues: (a) => a.map(() => Math.floor(Math.random() * 2 ** 32)) }).getRandomValues(out);
    return [...out].map((x) => abc[x % abc.length]).join("");
  };
  return team.map((p) => ({ key: p.key, name: p.name.trim(), email: p.email.trim().toLowerCase(), password: `${pick(4)}-${pick(4)}-${pick(4)}` }));
}

// ---------- the API the screens use ----------
export const flow = {
  get: () => s,
  subscribe(f) { subs.add(f); return () => subs.delete(f); },
  set(patch) {
    let changed = false;
    for (const k in patch) if (s[k] !== patch[k]) { s[k] = patch[k]; changed = true; }
    if (changed) emit();
  },
  setEnv(env) { s.env = env; },

  /** Change the draft immutably: flow.updateDraft((d) => ({ ...d, business: … })). */
  updateDraft(fn) { s.draft = fn(s.draft); s.saved = false; persistSoon(); emit(); },
  newKey(prefix) { s.draft = { ...s.draft, nextKey: s.draft.nextKey + 1 }; return `${prefix}${s.draft.nextKey}`; },

  endIntro() { if (s.phase !== "intro") return; s.phase = "rest"; s.announce = announceFor(0); emit(); },

  /** Welcome → front desk. */
  begin() {
    if (s.scene !== 0 || s.phase !== "rest") return;
    cancel();
    s.phase = "outro";
    emit();
    later(dur(TIMING.heroOut), () => startTravel(0, 1));
  },

  /** A form calls this after it validated: its zone lights up, the panel leaves, the camera moves on. */
  next() {
    const k = s.scene;
    if (s.phase !== "rest" || !SCENES[k].step) return;
    cancel();
    s.phase = "lighting";
    s.typing = false;
    emit();
    later(dur(SCENES[k].light.ms), () => {
      s.lit = withLit(k);
      s.phase = "outro";
      persistSoon();
      emit();
      later(dur(TIMING.panelOut), () => startTravel(k, k + 1));
    });
  },

  /** The stage calls this when a move has ended (id guards against a stale call). */
  arrive(id) {
    if (s.phase !== "travel" || !s.travel || (id != null && id !== s.travel.id)) return;
    cancel();
    const to = s.travel.to;
    s.scene = to;
    s.travel = null;
    s.back = null;
    s.phase = "rest";
    s.announce = announceFor(to);
    persistSoon();
    emit();
    if (to === SCENES.length - 1 && !s.lit[to]) {
      s.phase = "lighting";      // the final wipe: the whole salon opens
      emit();
      later(dur(SCENES[to].light.ms), () => {
        s.lit = withLit(to);
        s.passwords = s.passwords ?? makePasswords(s.draft.team);
        s.phase = "rest";
        persistSoon();
        emit();
      });
    } else if (to === SCENES.length - 1) {
      s.passwords = s.passwords ?? makePasswords(s.draft.team);
      emit();
    }
  },

  skip() {
    if (s.phase === "travel") flow.arrive();
    else if (s.phase === "intro") flow.endIntro();
  },

  /** Back: in 3D the camera moves back along the path; with still pictures it crossfades. Lights stay as they were. */
  back() {
    const k = s.scene;
    if (s.phase !== "rest" || !SCENES[k].step) return;
    cancel();
    if (s.env.threeD) {
      s.announce = announceFor(k - 1);
      startTravel(k, k - 1, true);
      return;
    }
    s.back = { id: ++travelSeq, from: k, lit: s.lit[k] };
    s.scene = k - 1;
    s.phase = "rest";
    s.typing = false;
    s.announce = announceFor(k - 1);
    persistSoon();
    emit();
  },

  enterDashboard() {
    if (s.scene !== SCENES.length - 1 || s.phase !== "rest") return;
    cancel();
    s.phase = "leaving";
    emit();
    later(dur(TIMING.bridge), () => { s.phase = "ended"; emit(); });
  },

  // ---------- prototype only ----------
  jump(k) {
    cancel();
    s.scene = k;
    s.travel = null;
    s.back = null;
    s.lit = SCENES.map((_, i) => i < k || (k === SCENES.length - 1 && i === k));
    s.phase = "rest";
    s.typing = false;
    if (k === SCENES.length - 1) s.passwords = s.passwords ?? makePasswords(s.draft.team);
    s.announce = announceFor(k);
    persistSoon();
    emit();
  },
  reset() {
    cancel();
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    Object.assign(s, { scene: 0, phase: "intro", lit: NO_LIGHTS(), travel: null, back: null, draft: blankDraft(), passwords: null, saved: false, announce: "", typing: false });
    emit();
  },
  fillSample() {
    s.draft = sampleDraft();
    s.passwords = null;
    persistSoon();
    emit();
  },
};

/** Read one value from the flow. Selectors must return primitives or objects the store replaces (never mutates). */
export const useFlow = (pick) => useSyncExternalStore(flow.subscribe, () => pick(s));

/** Fictional data that passes every rule (PrototypeBar → "Fill sample data"). */
function sampleDraft() {
  const hours = defaultHours();
  const business = {
    salonName: "Maison Aura",
    branches: [
      { key: "b1", name: "Anna Nagar", area: "Anna Nagar West", address: "12, 2nd Avenue, Anna Nagar, Chennai 600040", phone: "9000000101", hours },
      { key: "b2", name: "Besant Nagar", area: "Besant Nagar", address: "4, 7th Avenue, Besant Nagar, Chennai 600090", phone: "9000000102", hours: defaultHours() },
    ],
    rules: { lateCancelHours: 24, bookAheadDays: 14, minNoticeMinutes: 30 },
  };
  const shifts = (key) => suggestShifts("branchHours", branchForShifts(business.branches.find((b) => b.key === key)), []);
  const person = (key, name, role, email, branchKeys, extra = {}) => ({ ...emptyPerson(key), name, role, email, branchKeys, ...extra });
  const team = [
    person("p1", "Priya K", "stylist", "priya@salon.example", ["b1"], { shifts: shifts("b1") }),
    person("p2", "Arun S", "stylist", "arun@salon.example", ["b2"], { shifts: shifts("b2") }),
    person("p3", "Meera R", "receptionist", "desk.annanagar@salon.example", ["b1"], { chat: true }),
    person("p4", "Karthik V", "branch_manager", "karthik@salon.example", ["b1", "b2"]),
  ];
  const menu = SAMPLE_MENU.map((x, i) => ({ ...emptyService(`m${i + 1}`), ...x, buffer: 0, sample: false }));
  return { business, team, menu, menuChoice: "sample", nextKey: 200 };
}

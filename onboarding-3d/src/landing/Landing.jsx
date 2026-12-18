// The Salon Desk 3D landing page: one fixed 3D salon behind a tall scroll track. Scrolling walks the visitor in
// through the doors, to the reception laptop, the station row with the iPad, WhatsApp, the menu filling the product
// wall, and the open salon (src/landing/story.js). The words are real page text: a hero, one caption per act, and the
// close with Book a demo; they fade with the scroll and are all in the page for screen readers and search.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowRight, CalendarCheck, MessageCircle, Scissors, Users } from "lucide-react";
import { useEnv } from "../stage/env.js";
import { CAPTIONS, RECAP } from "./story.js";
import { FX, landing, onDrift, onP, setP, span, useStep } from "./landingStore.js";
import { covering, openPage, startOpening } from "./opening.js";

const LandingWorld = lazy(() => import("./LandingWorld.jsx"));
if (import.meta.env.DEV) window.__landing = landing;   // for tools/landing-check.cjs

// Book a demo opens the visitor's own email, as on the current welcome page (its address is still the placeholder).
// With a branch count from the close's picker, the message carries it, in the welcome page's own words.
const DEMO_EMAIL = "demo@example.com";
const APP_URL = import.meta.env.VITE_APP_URL || "https://salon-sage-delta.vercel.app";
const SIGN_IN = `${APP_URL.replace(/\/$/, "")}/signin`;
const branchWord = (n) => (n === 1 ? "branch" : "branches");
function demoHref(n) {
  const subject = n ? `Salon Desk demo for ${n} ${branchWord(n)}` : "Salon Desk demo";
  const body = n
    ? `Hello,\n\nWe run ${n} salon ${branchWord(n)} and would like a demo of Salon Desk.\n\nSalon name:\nCity:\nBest time to talk:\n`
    : "Hi,\n\nI'd like a demo of Salon Desk for my salon.\n\nSalon name:\nNumber of branches:\nBest time to call:\n";
  return `mailto:${DEMO_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
const DEMO_HREF = demoHref(null);
const TRACK_VH = 800;   // the scroll length of the whole story

// each caption fades in over the start of its act and out before the next one
const RANGES = { walk: [0.1, 0.215], desk: [0.31, 0.415], team: [0.5, 0.58], whatsapp: [0.6, 0.7], menu: [0.78, 0.875] };
const fadeFor = ([a, b]) => (p) => Math.min(span(p, a, a + 0.025), 1 - span(p, b - 0.02, b));

// fades an element with the scroll; dy is how far it slides while hidden (down for the words, up for the top bar)
function useFade(ref, fade, dy = 14) {
  useEffect(() => {
    const set = (p) => {
      const el = ref.current;
      if (!el) return;
      const k = fade(p);
      el.style.opacity = String(k);
      el.style.transform = `translateY(${(1 - k) * dy}px)`;
      el.style.visibility = k > 0.01 ? "visible" : "hidden";
    };
    set(landing.p);
    return onP(set);
  }, [ref, fade, dy]);
}

// A caption arrives in two steps, its title then its text, and rises slowly all through its act: slower than the salon
// behind it, so it reads as the nearest layer. With reduced motion it only fades.
function Caption({ id, still }) {
  const ref = useRef(null), body = useRef(null);
  useEffect(() => {
    const [a, b] = RANGES[id], fade = fadeFor(RANGES[id]);
    const set = (p) => {
      const el = ref.current;
      if (!el) return;
      const k = fade(p), move = still || !FX ? 0 : 1;
      el.style.opacity = String(k);
      el.style.visibility = k > 0.01 ? "visible" : "hidden";
      el.style.transform = `translateY(${(1 - k) * 14 + move * (0.5 - span(p, a, b)) * 20}px)`;
      const late = move ? span(p, a + 0.01, a + 0.034) : 1;
      body.current.style.opacity = String(late);
      body.current.style.transform = `translateY(${(1 - late) * 10}px)`;
    };
    set(landing.p);
    return onP(set);
  }, [id, still]);
  const c = CAPTIONS[id];
  return (
    <section ref={ref} className="lp-caption" aria-labelledby={`cap-${id}`}>
      <h2 id={`cap-${id}`} className="lp-cap-title">{c.title}</h2>
      <p ref={body} className="lp-cap-body">{c.body}</p>
    </section>
  );
}

const heroFade = (p) => 1 - span(p, 0.03, 0.08);
const closeFade = (p) => span(p, 0.93, 0.97);

// any element that fades with the scroll
function Faded({ as: Tag = "div", fade, dy, ...rest }) {
  const ref = useRef(null);
  useFade(ref, fade, dy);
  return <Tag ref={ref} {...rest} />;
}

function HeroSmoke() {
  const ref = useRef(null);
  useFade(ref, heroFade, 0);
  return <div ref={ref} className="lp-hero-smoke" aria-hidden="true" />;
}

function Scrim({ fade, centre }) {
  const ref = useRef(null);
  useFade(ref, fade);
  return <div ref={ref} className={`scrim-hero ${centre ? "scrim-center lp-scrim-centre" : ""}`} aria-hidden="true" />;
}

function Hero() {
  const ref = useRef(null);
  useFade(ref, heroFade);
  return (
    <section ref={ref} className="lp-hero" aria-labelledby="lp-title">
      <span className="ornament" aria-hidden="true" />
      <h1 id="lp-title" className="lp-hero-title">All your branches.<br />One calm app.</h1>
      <p className="lp-hero-body">Salon Desk runs bookings, your team, WhatsApp booking and payments for salons with several branches. Step inside one.</p>
      <div className="lp-hero-actions">
        <a className="btn btn-primary focus-ring" href={DEMO_HREF}>Book a demo<ArrowRight size={16} aria-hidden="true" /></a>
        <a className="btn btn-secondary focus-ring lp-btn-signin" href={SIGN_IN}>Sign in</a>
        <span className="lp-cue"><ArrowDown size={16} aria-hidden="true" className="cue-bob" />Scroll to step inside</span>
      </div>
    </section>
  );
}

// The close fills one screen in steps: the words, then the four cards one after another, then the branch picker with
// Book a demo, and the footer. Each card fades by itself: a fading parent would stop the cards' glass from blurring
// the salon behind them.
const closeStep = (d) => (p) => span(p, 0.93 + d, 0.97 + d);
const CARD_FADES = RECAP.map((_, i) => closeStep(0.008 + i * 0.004));
const actFade = closeStep(0.02);
const ICONS = { bookings: CalendarCheck, team: Users, whatsapp: MessageCircle, menu: Scissors };

// A card's icon: a small 3D object in cream ceramic and brass that turns gently (models/icons.mjs, photographed into a
// strip of frames by tools/render-icons.cjs). Fetched once the salon is up, so it never slows the first view; the line
// icon stands in until then. It only moves while the close is on screen.
function CardIcon({ id, load }) {
  const Icon = ICONS[id];
  const src = `/icons3d/${id}.webp`;
  const live = useStep((p) => p > 0.935);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!load || !FX) return undefined;
    const img = new Image();
    img.onload = () => setReady(true);
    img.src = src;
    return () => { img.onload = null; };
  }, [load, src]);
  return (
    <span className="lp-card-top" aria-hidden="true">
      {ready
        ? <span className={`lp-obj ${live ? "is-live" : ""}`}><i style={{ backgroundImage: `url(${src})` }} /></span>
        : <span className="lp-card-icon"><Icon size={17} strokeWidth={1.7} /></span>}
    </span>
  );
}

function RecapCard({ card, fade, load }) {
  return (
    <Faded as="li" fade={fade} className="lp-card">
      <span className="lp-card-shine" aria-hidden="true" />
      <CardIcon id={card.id} load={load} />
      <h3 className="lp-card-title">{card.title}</h3>
      <p className="lp-card-line">{card.line}</p>
    </Faded>
  );
}

// "How many branches do you run?": 1 to 30, as on the welcome page; the count goes into the Book a demo email
function BranchPicker({ value, onChange }) {
  return (
    <div className="lp-picker">
      <label className="lp-picker-label" htmlFor="lp-branches">How many branches do you run?</label>
      <div className="lp-picker-row">
        <input id="lp-branches" className="lp-range focus-ring" type="range" min="1" max="30" step="1" value={value}
          onChange={(e) => onChange(Number(e.target.value))} aria-describedby="lp-branches-out" aria-valuetext={`${value} ${branchWord(value)}`}
          style={{ "--fill": `${((value - 1) / 29) * 100}%` }} />
        <output id="lp-branches-out" className="lp-picker-out" htmlFor="lp-branches">{value} {branchWord(value)}</output>
      </div>
    </div>
  );
}

function Close({ branches, onBranches, loadIcons }) {
  return (
    <section className="lp-close" aria-labelledby="lp-close-title">
      <Faded fade={closeFade} className="lp-close-words">
        <span className="ornament mx-auto" aria-hidden="true" />
        <h2 id="lp-close-title" className="lp-close-title">Your salon, open.</h2>
        <p className="lp-close-body">See Salon Desk with your own branches, team and menu.</p>
      </Faded>
      <ul className="lp-recap" aria-label="What Salon Desk does">
        {RECAP.map((c, i) => <RecapCard key={c.id} card={c} fade={CARD_FADES[i]} load={loadIcons} />)}
      </ul>
      <Faded fade={actFade} className="lp-close-act">
        <BranchPicker value={branches} onChange={onBranches} />
        <div className="lp-close-actions">
          <a className="btn btn-primary focus-ring lp-close-cta" href={demoHref(branches)}>Book a demo<ArrowRight size={16} aria-hidden="true" /></a>
          <a className="btn btn-secondary focus-ring lp-btn-signin" href={SIGN_IN}>Sign in</a>
        </div>
        <p className="lp-close-note">Opens your email with a short message you can edit before sending.</p>
      </Faded>
    </section>
  );
}

function Footer() {
  return (
    <Faded as="footer" fade={actFade} dy={0} className="lp-foot">
      <span>Salon Desk · built by Webverse Arena</span>
      <span>The salon and its data are fictional samples.</span>
      <a className="focus-ring" href={SIGN_IN}>Sign in</a>
    </Faded>
  );
}

export default function Landing() {
  const env = useEnv({ once: true });
  // the live salon is on screen: the loading screen opens onto it, and the still picture is never seen. Only when the
  // page had to open without it (a slow connection) does the picture fade over to it
  const [ready, setReady] = useState(false);
  const unseen = useRef(false);
  const onReady = useCallback(() => { unseen.current = covering(); setReady(true); openPage(); }, []);
  // the close's branch count: Book a demo always sends it
  const [branches, setBranches] = useState(3);
  const onBranches = useCallback((n) => setBranches(n), []);
  // the loading screen (opening.js): the salon is built behind it once its logo is drawn; its files are fetched at once
  const [build, setBuild] = useState(false), [opened, setOpened] = useState(false);
  useEffect(() => { startOpening({ reduce: env.reduce, onBuild: () => setBuild(true), onOver: () => setOpened(true) }); }, []);   // once, at the start
  useEffect(() => { if (!env.threeD) openPage(); }, [env.threeD]);   // still pictures: nothing to wait for
  useEffect(() => {
    if (!env.threeD) return;
    for (const m of ["salon", env.phone ? "props-512" : "props", "devices", "products"]) fetch(`/models/${m}.glb`).then((r) => r.arrayBuffer()).catch(() => {});
  }, []);   // once, at the start
  // the 3D salon, kept out of the picker's re-renders
  const world = useMemo(() => env.threeD && build && (
    <Suspense fallback={null}>
      <LandingWorld phone={env.phone} reduce={env.reduce} onReady={onReady} />
    </Suspense>
  ), [env.threeD, env.phone, env.reduce, build, onReady]);
  // the parallax on the words: they drift a few pixels with the mouse (landing.css, --dx and --dy)
  const words = useRef(null);
  useEffect(() => onDrift((x, y) => {
    words.current?.style.setProperty("--dx", `${(x * 6).toFixed(2)}px`);
    words.current?.style.setProperty("--dy", `${(y * 4).toFixed(2)}px`);
    words.current?.style.setProperty("--rx", `${(-y * 3.5).toFixed(2)}deg`);
    words.current?.style.setProperty("--ry", `${(x * 4.5).toFixed(2)}deg`);
    words.current?.style.setProperty("--csx", `${(28 + x * 16).toFixed(1)}%`);
    words.current?.style.setProperty("--csy", `${(16 + y * 14).toFixed(1)}%`);
  }), []);

  // the scroll position is the story's clock
  useEffect(() => {
    const onScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      landing.target = Math.min(1, Math.max(0, window.scrollY / max));
      if (covering()) setP(landing.target);   // nobody is watching: start where the page is, no camera flight
      if (env.reduce) landing.p = landing.target;
      landing.invalidate?.();
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); };
  }, [env.reduce]);

  return (
    <>
      <div className="lp-stage" aria-hidden="true" data-ready={ready ? "true" : "false"}>
        {world}
        {!(ready && unseen.current) && <img className={`lp-poster ${ready ? "fade-leave-slow" : ""}`} src={`/stills/landing${env.phone ? "-m" : ""}.webp`} alt="" draggable="false" />}
      </div>

      <main id="top" className="lp-main">
        <div className="lp-track" style={{ height: `${TRACK_VH}vh` }} aria-hidden="true" />
        <div ref={words} className="lp-words">
          <HeroSmoke />
          <Scrim fade={closeFade} centre />
          <Hero />
          {Object.keys(RANGES).map((id) => <Caption key={id} id={id} still={env.reduce} />)}
          <Close branches={branches} onBranches={onBranches} loadIcons={opened && (ready || !env.threeD)} />
        </div>
      </main>
      <Footer />
    </>
  );
}

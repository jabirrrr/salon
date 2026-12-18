// Scene 1 — "The doors open" (plan §4, S1).
// 3D: a real scroll entry. The page gets a ~250vh track (200vh on phones); wheel, trackpad, touch, Space, PageDown and
//   the arrow keys all scroll it natively, and the camera follows from outside the doors to under the arch.
//   The title fades out between 10% and 30%; from 85% the button appears. "Skip" jumps to the end.
// Still pictures or reduced motion: no track. The entry plays by itself (stills) or is skipped (reduced motion), then a
//   scroll, a swipe, Enter or a click on the button moves on — one gesture, one step.
import { useEffect, useLayoutEffect, useRef } from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { flow, useFlow } from "../onboarding/store.js";
import { useEnv } from "../stage/env.js";
import { entry } from "../stage/entry.js";

const CTA_AT = 0.85;
const fadeOut = (p, a, b) => 1 - Math.min(1, Math.max(0, (p - a) / (b - a)));
const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

export default function Welcome() {
  const phase = useFlow((s) => s.phase);
  const env = useEnv();
  const ctaRef = useRef(null);
  const blockRef = useRef(null);
  const scrollEntry = env.threeD && !env.reduce;
  const onTrack = scrollEntry && (phase === "intro" || phase === "rest");

  // ---- 3D: the scroll track ----
  useLayoutEffect(() => {
    if (!onTrack) return undefined;
    const root = document.documentElement;
    root.classList.add("scroll-entry");
    const onScroll = () => {
      const p = Math.min(1, Math.max(0, window.scrollY / maxScroll()));
      entry.progress = p;
      entry.invalidate?.();
      blockRef.current?.style.setProperty("--title", String(env.phone ? 1 : fadeOut(p, 0.1, 0.3)));
      blockRef.current?.style.setProperty("--cue", String(fadeOut(p, 0.02, 0.15)));
      if (p >= CTA_AT) flow.endIntro();
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      root.classList.remove("scroll-entry");
      window.scrollTo({ top: 0, behavior: "instant" });
    };
  }, [onTrack, env.phone]);
  // at rest before the end of the track means Skip, Back or a reload: go to the end (the camera glides there)
  useLayoutEffect(() => {
    if (onTrack && phase === "rest" && entry.progress < CTA_AT) window.scrollTo({ top: maxScroll(), behavior: "instant" });
  }, [onTrack, phase]);

  // without the scroll track, the button takes focus once it appears (with it, Space must keep scrolling)
  useEffect(() => { if (!scrollEntry && phase === "rest") ctaRef.current?.focus({ preventScroll: true }); }, [scrollEntry, phase]);

  // ---- still pictures / reduced motion ----
  useEffect(() => { if (env.threeD && env.reduce && phase === "intro") flow.endIntro(); }, [env.threeD, env.reduce, phase]);
  useEffect(() => {
    if (scrollEntry || phase !== "rest") return undefined;   // at rest: scroll down or swipe up = Set up my salon
    let y0 = null;
    const wheel = (e) => { if (e.deltaY > 24) flow.begin(); };
    const down = (e) => { y0 = e.touches[0].clientY; };
    const up = (e) => { if (y0 != null && y0 - e.changedTouches[0].clientY > 40) flow.begin(); y0 = null; };
    window.addEventListener("wheel", wheel, { passive: true });
    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchend", up, { passive: true });
    return () => {
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("touchstart", down);
      window.removeEventListener("touchend", up);
    };
  }, [scrollEntry, phase]);
  useEffect(() => {
    if (scrollEntry || phase !== "intro") return undefined;   // stills entry: any scroll, tap or key skips to its end
    const go = () => flow.skip();
    const wheel = (e) => { if (Math.abs(e.deltaY) > 24) go(); };
    window.addEventListener("wheel", wheel, { passive: true });
    window.addEventListener("pointerdown", go);
    window.addEventListener("keydown", go);
    return () => {
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("pointerdown", go);
      window.removeEventListener("keydown", go);
    };
  }, [scrollEntry, phase]);

  const leaving = phase === "outro";
  const showTitle = scrollEntry ? onTrack || leaving : phase === "rest" || leaving;
  return (
    <>
      {onTrack && <div className="entry-track" aria-hidden="true" />}
      {showTitle && (
        <>
          <div className={`scrim-hero ${leaving ? "fade-leave" : "fade-enter"}`} aria-hidden="true" />
          <section ref={blockRef} aria-labelledby="welcome-title" data-panel="welcome"
            className={`hero-block ${leaving ? "fade-leave" : env.reduce ? "fade-enter" : "stagger-hero"}`}>
            <span className="ornament" aria-hidden="true" />
            {/* the fades sit on inner elements: the arrival animation on the block's children would override them */}
            <h1 id="welcome-title" className="t-hero mt-6">
              <span className="block" style={scrollEntry ? (phase === "intro" ? { opacity: "var(--title, 1)" } : { opacity: 1, transition: "opacity .6s ease" }) : undefined}>
                Welcome to Salon&nbsp;Desk.
              </span>
            </h1>
            {scrollEntry && phase === "intro" && (
              <p className="mt-5 text-[15px] text-brown">
                <span className="flex items-center gap-2" style={{ opacity: "var(--cue, 1)" }}>
                  <ArrowDown size={16} aria-hidden="true" className="cue-bob" />Scroll to step inside
                </span>
              </p>
            )}
            {phase !== "intro" && (
              <div className="fade-enter">
                <p className="mt-4 text-[18px] leading-7 text-brown">Let's get your salon ready to open.</p>
                <div className="mt-8">
                  <button ref={ctaRef} type="button" className="btn btn-primary focus-ring" onClick={() => flow.begin()}>
                    Set up my salon<ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
                <p className="t-help mt-4">Three steps · about 10 minutes · your progress is saved.</p>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}

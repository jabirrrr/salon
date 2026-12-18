// The frosted panel every form step lives in (plan §2, §4): step label, a three-part progress line, the serif title,
// a scrolling body, and Back / Continue pinned to the bottom. It docks to the side the scene keeps clear, slides in
// when the camera has settled, waits while its zone lights up, then slides out before the next move.
import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { SCENES, STEPS } from "../onboarding/scenes.js";
import { flow, useFlow } from "../onboarding/store.js";
import { useEnv } from "../stage/env.js";
import { ErrorSummary } from "./fields.jsx";

const isField = (el) => el && ["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName);

export function PanelFooter({ onBack, onContinue, continueLabel = "Continue", busy = false }) {
  return (
    <>
      {onBack
        ? <button type="button" className="btn btn-ghost focus-ring" onClick={onBack} disabled={busy}><ArrowLeft size={16} aria-hidden="true" />Back</button>
        : <span />}
      <button type="button" className="btn btn-primary focus-ring" onClick={onContinue} disabled={busy}>
        {continueLabel}<ArrowRight size={16} aria-hidden="true" />
      </button>
    </>
  );
}

function Progress({ step }) {
  return (
    <div className="mt-3 flex gap-1.5" aria-hidden="true">
      {Array.from({ length: STEPS }, (_, i) => (
        <span key={i} className={`h-[3px] flex-1 rounded-full ${i + 1 < step ? "bg-bronze-line" : i + 1 === step ? "bg-espresso" : "bg-sand"}`} />
      ))}
    </div>
  );
}

export default function GlassPanel({ index, footer, notice, errors, onPickError, children }) {
  const sc = SCENES[index];
  const phase = useFlow((s) => s.phase);
  const saved = useFlow((s) => s.saved);
  const env = useEnv();
  const titleRef = useRef(null);
  const sectionRef = useRef(null);

  // Arriving at a scene puts the reader on its title (and screen readers hear the step from the live region).
  useEffect(() => { titleRef.current?.focus({ preventScroll: true }); }, []);

  if (!["rest", "lighting", "outro"].includes(phase)) return null;
  const busy = phase !== "rest";
  const side = sc.layout;
  const enter = env.reduce ? "fade-enter" : env.phone ? "enter-up" : side === "left" ? "enter-left" : "enter-right";
  const leave = env.reduce ? "fade-leave" : env.phone ? "leave-down" : side === "left" ? "leave-left" : "leave-right";

  // On phones, while a field has focus, the film band shrinks to a strip so the form has the room.
  const onFocus = (e) => { if (env.phone && isField(e.target)) flow.set({ typing: true }); };
  const onBlur = () => {
    if (!env.phone) return;
    setTimeout(() => {
      const a = document.activeElement;
      if (!(sectionRef.current?.contains(a) && isField(a))) flow.set({ typing: false });
    }, 120);
  };

  return (
    <section ref={sectionRef} aria-labelledby={`title-${sc.id}`} data-panel={sc.id}
      className={`dock dock-${side} glass ${phase === "outro" ? leave : enter}`}
      onFocusCapture={onFocus} onBlurCapture={onBlur} {...(busy ? { inert: "" } : {})}>
      <header className="px-8 pb-3 pt-7 max-[767px]:px-5 max-[767px]:pt-5">
        <div className="flex items-baseline justify-between gap-4">
          <p className="t-step">Step {sc.step} of {STEPS} · {sc.stepLabel}</p>
          <p className={`flex shrink-0 items-center gap-1 text-[12px] text-brown transition-opacity duration-300 ${saved ? "opacity-100" : "opacity-0"}`}>
            <Check size={13} aria-hidden="true" />Saved
          </p>
        </div>
        <Progress step={sc.step} />
        <h1 id={`title-${sc.id}`} ref={titleRef} tabIndex={-1} className="t-title mt-4 outline-none">{sc.title}</h1>
        <p className="mt-2 text-[15px] leading-6 text-brown">{sc.intro}</p>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-8 pb-6 pt-1 max-[767px]:px-5">
        <ErrorSummary errors={errors} onPick={onPickError} />
        <div className={env.reduce ? "" : "stagger"}>{children}</div>
      </div>
      {notice && <div className="border-t hairline bg-sand/40 px-8 py-3 text-[14px] leading-6 text-espresso max-[767px]:px-5" role="status">{notice}</div>}
      <footer className="flex items-center justify-between gap-3 border-t hairline px-8 py-4 max-[767px]:px-5 max-[767px]:pb-[max(16px,env(safe-area-inset-bottom))]">
        {footer}
      </footer>
    </section>
  );
}

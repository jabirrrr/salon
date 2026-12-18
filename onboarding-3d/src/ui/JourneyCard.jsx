// Phones: while the camera walks to the next step (1.6–4 s), the 3D is only the top band and the rest of the screen
// would be blank. The journey card fills it:
//   the step ahead, where we're walking, a bar that fills with the move (the same length and easing as the camera),
//   the three steps (✓ done, with what was set up · ● the one ahead · ○ still to come), and a tip.
// It also covers the finale's opening (the lights coming on before "Your salon is ready").
// Computers don't get it: the moving salon fills their whole screen. Reduced motion doesn't either: its cuts are short
// and covered by the ivory fade. Decorative for screen readers (aria-hidden, inert): LiveRegion announces each arrival.
import { Check } from "lucide-react";
import { SCENES, STEPS, TIMING } from "../onboarding/scenes.js";
import { useFlow } from "../onboarding/store.js";
import { stepSummary } from "../onboarding/summary.js";
import { useEnv } from "../stage/env.js";

const LAST = SCENES.length - 1;

export default function JourneyCard() {
  const env = useEnv();
  const phase = useFlow((s) => s.phase);
  const travel = useFlow((s) => s.travel);
  const scene = useFlow((s) => s.scene);
  const draft = useFlow((s) => s.draft);
  if (!env.phone || env.reduce) return null;

  const opening = phase === "lighting" && scene === LAST;   // the finale: every light coming on
  if (!opening && !(phase === "travel" && travel)) return null;
  const to = opening ? LAST : travel.to;
  const back = !opening && travel.back;
  const sc = SCENES[to];
  const ms = opening ? sc.light.ms : !env.threeD ? (back ? TIMING.back : TIMING.stillsTravel) : back ? TIMING.back3d : sc.moveIn;
  if (!sc.journey || ms < 1000) return null;

  const ahead = sc.step ?? STEPS + 1;   // the finale is past the last step
  const eyebrow = !sc.step ? "All set" : back ? `Back to step ${sc.step}` : `Step ${sc.step} of ${STEPS}`;
  const title = sc.step ? sc.stepLabel : "Opening your salon";
  const walk = opening ? sc.journey.light : back ? `Heading back to ${sc.journey.place}…` : sc.journey.walk;
  const runKey = opening ? "opening" : travel.id;   // a new move restarts the bar
  const compact = !sc.step;   // the last leg: a taller photo band above, so one line per step

  return (
    <section className="journey enter-up" data-journey={opening ? "opening" : back ? "back" : "forward"} aria-hidden="true" inert="">
      <p className="t-step">{eyebrow}</p>
      <h2 className="t-title mt-1">{title}</h2>
      <p className="mt-2 text-[15px] leading-6 text-brown">{walk}</p>

      {/* the progress line: done steps full, the step ahead filling with the move, the rest empty; the last leg is one bar */}
      <div className="mt-4 flex gap-1.5">
        {sc.step
          ? Array.from({ length: STEPS }, (_, i) => (
            <span key={i} className={`journey-seg ${i + 1 < ahead ? "is-done" : ""}`}>
              {i + 1 === ahead && <span key={runKey} className="journey-fill" style={{ animationDuration: `${ms}ms` }} />}
            </span>
          ))
          : <span className="journey-seg"><span key={runKey} className="journey-fill" style={{ animationDuration: `${ms}ms` }} /></span>}
      </div>

      <ol className={`stagger ${compact ? "mt-5 space-y-2" : "mt-6 space-y-3.5"}`}>
        {Array.from({ length: STEPS }, (_, i) => {
          const n = i + 1, step = SCENES.find((x) => x.step === n);
          const state = n < ahead ? "done" : n === ahead ? "ahead" : "later";
          return (
            <li key={n} className="flex items-start gap-3">
              <span className={`journey-dot is-${state}`}>{state === "done" && <Check size={12} strokeWidth={2.6} />}</span>
              <span className={`min-w-0 ${compact ? "flex items-baseline gap-2" : ""}`}>
                <span className={`block shrink-0 text-[15px] font-medium leading-5 ${state === "later" ? "text-brown/70" : "text-espresso"}`}>{step.stepLabel}</span>
                <span className="block truncate text-[13px] leading-5 text-brown">
                  {state === "done" ? stepSummary(n, draft) : state === "ahead" ? (back ? "Back here to make a change" : "Up next") : "Still to come"}
                </span>
              </span>
            </li>
          );
        })}
      </ol>

      <p className={`journey-tip ${compact ? "mt-5" : "mt-6"}`}><span className="font-medium text-espresso">Tip</span> · {sc.journey.tip}</p>
    </section>
  );
}

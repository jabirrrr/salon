// What sits around the film: the wordmark, Skip during a camera move, the live region screen readers hear,
// and the bridge from the cream salon into the dashboard's own white and blue.
import { Armchair, FastForward, RotateCcw } from "lucide-react";
import { flow, useFlow } from "../onboarding/store.js";

export function Wordmark() {
  return (
    <div className="fixed left-[4vw] top-6 z-20 flex items-center gap-2.5 max-[767px]:left-4 max-[767px]:top-4 max-[767px]:rounded-full max-[767px]:bg-ivory/85 max-[767px]:py-1 max-[767px]:pl-1 max-[767px]:pr-3 max-[767px]:backdrop-blur">
      <span className="grid h-8 w-8 place-items-center rounded-full border border-champagne/80 text-bronze" aria-hidden="true">
        <Armchair size={16} strokeWidth={1.6} />
      </span>
      <span className="font-display text-[22px] font-semibold leading-none tracking-[-0.01em] text-espresso">Salon Desk</span>
    </div>
  );
}

export function SkipButton() {
  const phase = useFlow((s) => s.phase);
  if (phase !== "intro" && phase !== "travel") return null;
  return (
    <button type="button" onClick={() => flow.skip()} className="btn btn-secondary btn-sm glass focus-ring fixed bottom-6 right-6 z-30 fade-enter">
      Skip<FastForward size={14} aria-hidden="true" />
    </button>
  );
}

export function LiveRegion() {
  const announce = useFlow((s) => s.announce);
  return <p className="sr-only-live" aria-live="polite" aria-atomic="true">{announce}</p>;
}

/** The film fades to ivory, then to the dashboard's page colour: the cream world hands over to today's app. */
export function Bridge() {
  const phase = useFlow((s) => s.phase);
  if (phase !== "leaving" && phase !== "ended") return null;
  if (phase === "leaving") return <div className="bridge-anim fixed inset-0 z-40" aria-hidden="true" />;
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-app-canvas px-6">
      <div className="fade-enter max-w-md text-center">
        <p className="text-[13px] font-medium text-[#5d6080]">Prototype</p>
        <h1 className="mt-2 font-sans text-[28px] font-semibold leading-9 text-[#16162e]">The dashboard opens here.</h1>
        <p className="mt-2 text-[15px] leading-6 text-[#5d6080]">
          In the real app this is where the owner lands, with the salon, team and menu they just set up.
        </p>
        <button type="button" className="focus-ring mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#16162e] px-5 text-[15px] font-medium text-white"
          onClick={() => flow.reset()}>
          <RotateCcw size={16} aria-hidden="true" />Start over
        </button>
      </div>
    </div>
  );
}

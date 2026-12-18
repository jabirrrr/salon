// Scene 5 — "Open for business". Arrives after the final wipe (the whole salon lights up), then hands over to the
// dashboard. The team's temporary passwords are shown here once (in the real app the server makes them; here they are
// made up and never saved).
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown, Copy, KeyRound } from "lucide-react";
import { flow, useFlow } from "../onboarding/store.js";
import { useEnv } from "../stage/env.js";
import { salonSummary } from "../onboarding/summary.js";

export default function Completion() {
  const phase = useFlow((s) => s.phase);
  const lit = useFlow((s) => s.lit[s.lit.length - 1]);
  const draft = useFlow((s) => s.draft);
  const passwords = useFlow((s) => s.passwords);
  const env = useEnv();
  const titleRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ready = phase === "rest" && lit;

  useEffect(() => { if (ready) titleRef.current?.focus({ preventScroll: true }); }, [ready]);
  if (!ready && phase !== "leaving") return null;

  const summary = salonSummary(draft);
  const copy = async () => {
    const text = (passwords ?? []).map((p) => `${p.name}  ${p.email}  ${p.password}`).join("\n");
    try { await navigator.clipboard.writeText(text); setCopied(true); } catch { setCopied(false); }
  };

  return (
    <>
      <div className={`scrim-hero scrim-center ${phase === "leaving" ? "fade-leave" : "fade-enter"}`} aria-hidden="true" />
      <section aria-labelledby="done-title" data-panel="done"
        className={`hero-block hero-block-center ${phase === "leaving" ? "fade-leave" : env.reduce ? "fade-enter" : "stagger-hero"}`}>
        <span className="ornament mx-auto max-[767px]:mx-0" aria-hidden="true" />
        <h1 id="done-title" ref={titleRef} tabIndex={-1} className="t-hero mt-6 outline-none" style={{ fontSize: "clamp(44px, 5vw, 72px)" }}>
          Your salon is ready.
        </h1>
        <p className="mt-4 text-[17px] leading-7 text-brown">{summary}</p>
        {passwords?.length > 0 && (
          <div className="glass mx-auto mt-6 max-w-[480px] text-left max-[767px]:mx-0">
            <button type="button" aria-expanded={open ? "true" : "false"} aria-controls="signin-details" onClick={() => setOpen(!open)}
              className="focus-ring flex w-full items-center gap-3 rounded-[24px] px-5 py-3.5 text-left">
              <KeyRound size={18} className="shrink-0 text-bronze" aria-hidden="true" />
              <span className="flex-1 font-medium">Your team's sign-in details</span>
              <ChevronDown size={18} className={`shrink-0 text-brown transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            {open && (
              <div id="signin-details" className="border-t hairline px-5 pb-4 pt-3">
                <ul className="max-h-48 space-y-2 overflow-y-auto">
                  {passwords.map((p) => (
                    <li key={p.key} className="flex items-baseline justify-between gap-3 text-[14px]">
                      <span className="min-w-0 truncate"><span className="font-medium">{p.name}</span> <span className="text-brown">{p.email}</span></span>
                      <code className="shrink-0 select-all font-mono text-[13px] tracking-wide text-espresso">{p.password}</code>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button type="button" className="btn btn-secondary btn-sm focus-ring" onClick={copy}><Copy size={14} aria-hidden="true" />{copied ? "Copied" : "Copy all"}</button>
                  <p className="t-help flex-1">Shown only now. Hand them over in person; each person chooses their own the first time they sign in.</p>
                </div>
                <p className="mt-2 text-[12px] text-brown">Prototype: these passwords are made up. The real ones come from the server.</p>
              </div>
            )}
          </div>
        )}
        <div className="mt-7">
          <button type="button" className="btn btn-primary focus-ring" onClick={() => flow.enterDashboard()} disabled={phase !== "rest"}>
            Enter your dashboard<ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </section>
    </>
  );
}

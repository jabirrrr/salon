// Judging tools for the prototype only; none of this ships. Jump to any scene, fill the forms with sample data,
// switch between the 3D salon and its still pictures, and pretend the device asked for reduced motion.
import { useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { flow, useFlow } from "./onboarding/store.js";
import { useEnv } from "./stage/env.js";

const SCENE_NAMES = ["Welcome", "Front desk", "Team", "Menu", "Ready"];

function Seg({ label, value, options, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[12px] text-brown">{label}</span>
      <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap justify-end gap-0.5 rounded-lg bg-sand/70 p-0.5">
        {options.map(([v, text]) => (
          <button key={String(v)} type="button" role="radio" aria-checked={value === v ? "true" : "false"} onClick={() => onChange(v)}
            className={`focus-ring h-8 rounded-md px-2.5 text-[12px] font-medium transition-colors ${value === v ? "bg-espresso text-ivory" : "text-brown hover:text-espresso"}`}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function PrototypeBar() {
  const [open, setOpen] = useState(false);
  const scene = useFlow((s) => s.scene);
  const forceMode = useFlow((s) => s.forceMode);
  const forceReduce = useFlow((s) => s.forceReduce);
  const env = useEnv();
  const where = "fixed bottom-3 left-3 max-[767px]:bottom-auto max-[767px]:left-auto max-[767px]:right-3 max-[767px]:top-3";

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} aria-label="Open prototype controls"
        className={`focus-ring ${where} z-50 inline-flex h-10 items-center gap-2 rounded-full bg-espresso px-4 text-[12px] font-medium text-ivory shadow-lg`}>
        <SlidersHorizontal size={14} aria-hidden="true" />Prototype
      </button>
    );
  }
  return (
    <aside aria-label="Prototype controls" className={`${where} z-50 w-[min(21rem,calc(100vw-1.5rem))] rounded-2xl border hairline bg-ivory/95 p-4 shadow-lg backdrop-blur`}>
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[12px] font-semibold text-espresso">Prototype controls</span>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close prototype controls" className="focus-ring grid h-8 w-8 place-items-center rounded-lg text-brown hover:bg-sand">
          <X size={14} aria-hidden="true" />
        </button>
      </div>
      <div className="space-y-3">
        <Seg label="Scene" value={scene} onChange={(k) => flow.jump(k)} options={SCENE_NAMES.map((n, i) => [i, n])} />
        <Seg label="Salon" value={forceMode} onChange={(v) => flow.set({ forceMode: v, threeFailed: null })} options={[["auto", "Auto"], ["3d", "3D"], ["stills", "Pictures"]]} />
        <Seg label="Motion" value={forceReduce} onChange={(v) => flow.set({ forceReduce: v })} options={[[false, "Normal"], [true, "Reduced"]]} />
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" className="btn btn-secondary btn-sm focus-ring" onClick={() => flow.fillSample()}>Fill sample data</button>
          <button type="button" className="btn btn-ghost btn-sm focus-ring" onClick={() => flow.reset()}>Clear and restart</button>
        </div>
      </div>
      <p className="mt-3 border-t hairline pt-3 text-[12px] leading-5 text-brown" aria-live="polite">
        {env.threeD ? "Live 3D salon" : `Still pictures (${env.reason})`}
      </p>
    </aside>
  );
}

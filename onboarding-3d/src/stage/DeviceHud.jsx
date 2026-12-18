// Gate C: the on-screen device read-out (?hud). It shows which tier this device got, its graphics chip, and the frame
// rate of every camera move and of every scene at rest, so one screenshot at the end tells the whole story.
//   Camera moves should be smooth: at least 60 fps on a computer, 30 on a phone.
//   At rest the salon draws only for the people: about 30 fps on a computer, 24 on a phone, 0 with reduced motion.
// Display only: it never takes a click (pointer-events: none) and screen readers skip it.
import { useEffect, useState } from "react";
import { flow } from "../onboarding/store.js";
import { meter, shortGpu } from "./hud.js";
import { useEnv } from "./env.js";

const NAMES = ["Welcome", "Front desk", "Team", "Menu", "Ready"];

export default function DeviceHud() {
  const env = useEnv();
  const [view, setView] = useState({ now: 0, rows: [] });

  useEffect(() => {
    const parts = new Map();   // one entry per move and per scene at rest, in the order they happen
    let f0 = meter.frames, t0 = performance.now(), was = "", since = t0;
    const id = setInterval(() => {
      const t = performance.now(), dt = t - t0, df = meter.frames - f0;
      const s = flow.get();
      const move = s.phase === "travel" && s.travel;
      // each part of the flow: a camera move, the scroll entry, lights warming up, or a scene at rest
      const what = move ? "move" : s.phase === "intro" ? "intro" : s.phase === "lighting" || s.phase === "outro" ? "lights" : "rest";
      const key = move ? `move-${s.travel.id}` : `${what}-${s.scene}`;
      const label = { move: `Move to ${NAMES[s.travel?.to]}`, intro: "Scrolling in", lights: `${NAMES[s.scene]}, lights coming on`, rest: `${NAMES[s.scene]}, at rest` }[what];
      if (key !== was) { was = key; since = t; }
      // shown: the moves, and each scene at rest once it has settled for 3 s (the pointer drift, the lights and the
      // room picture are done by then). The scroll entry and the lights warming up run at full rate on purpose.
      if (what === "move" || (what === "rest" && t - since >= 3000)) {
        const part = parts.get(key) ?? { label, move: !!move, frames: 0, ms: 0, worst: 0 };
        part.frames += df;
        part.ms += dt;
        if (part.move) part.worst = Math.max(part.worst, meter.worst);
        parts.set(key, part);
      }
      meter.worst = 0; f0 = meter.frames; t0 = t;
      setView({ now: Math.round((df * 1000) / Math.max(dt, 1)), rows: [...parts.values()].slice(-10) });
    }, 250);
    return () => clearInterval(id);
  }, []);

  const target = env.phone ? 30 : 60;
  const fps = (p) => Math.round((p.frames * 1000) / Math.max(p.ms, 1));
  return (
    <div aria-hidden="true"
      className="pointer-events-none fixed right-[4vw] top-6 z-[60] w-[17.5rem] rounded-xl bg-espresso/85 px-3 py-2.5 text-[11px] leading-[1.45] text-ivory shadow-lg tabular-nums backdrop-blur max-[767px]:left-4 max-[767px]:right-auto max-[767px]:top-16 max-[767px]:w-[15.5rem]">
      <p className="font-semibold">
        Device check · {env.phone ? "phone" : "computer"} · {env.threeD ? "3D" : `still pictures (${env.reason})`}{env.reduce ? " · reduced motion" : ""}
      </p>
      <p className="opacity-80">{shortGpu(meter.gpu)} · {meter.pixels}</p>
      <p className="mt-1">Now: <b>{view.now} fps</b></p>
      <ul className="mt-1 border-t border-ivory/25 pt-1">
        {view.rows.map((p) => (
          <li key={p.label} className="flex justify-between gap-2">
            <span className="truncate">{p.label}</span>
            <span className="shrink-0">
              {fps(p)} fps{p.move ? ` · ${fps(p) >= target ? "smooth" : "slow"}` : ""}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-1 opacity-70">Moves aim for {target}+ fps · at rest 0 fps (nothing moves, nothing is drawn)</p>
    </div>
  );
}

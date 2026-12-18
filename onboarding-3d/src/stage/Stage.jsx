// What sits behind the onboarding: the live 3D salon, or (on devices that shouldn't run it) the still pictures.
// The 3D code is fetched only when it will be used. Until its first frame is on screen, the matching still stands in
// as a poster, so the page is never blank; if the 3D fails at any point, the stills take over and the flow carries on.
import { Component, lazy, Suspense, useCallback, useEffect, useState } from "react";
import { SCENES, TIMING } from "../onboarding/scenes.js";
import { flow, useFlow } from "../onboarding/store.js";
import { useEnv } from "./env.js";
import StillsStage, { stillUrl } from "./StillsStage.jsx";

const World = lazy(() => import("../world/World.jsx"));

class WorldBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { flow.set({ threeFailed: error?.message?.slice(0, 80) || "an error" }); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** The still for where the camera is, shown while the 3D loads; fades out once the 3D has drawn. */
function Poster({ ready, env }) {
  const scene = useFlow((s) => s.scene);
  const phase = useFlow((s) => s.phase);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!ready) return undefined;
    const t = setTimeout(() => setGone(true), 450);
    return () => clearTimeout(t);
  }, [ready]);
  if (gone) return null;
  const name = scene === 0 && phase === "intro" && !env.reduce ? "s0" : SCENES[scene].still;
  return (
    <img className={`plate ${ready ? "fade-leave-slow" : ""}`} src={stillUrl(name, env.phone)} alt="" draggable="false"
      style={{ objectPosition: env.phone ? SCENES[scene].focal.phone : "50% 50%" }} />
  );
}

/** Reduced motion: every camera move is a cut under a short ivory fade. */
function CutFade() {
  const travel = useFlow((s) => s.travel);
  if (!travel) return null;
  return <div key={travel.id} className="cut-fade absolute inset-0" style={{ "--cut-ms": `${TIMING.cut}ms` }} />;
}

export default function Stage() {
  const env = useEnv();
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  if (!env.threeD) return <StillsStage />;
  return (
    <div className="stage" aria-hidden="true" data-mode="3d" data-ready={ready ? "true" : "false"}>
      <WorldBoundary>
        <Suspense fallback={null}>
          <World onReady={onReady} />
        </Suspense>
      </WorldBoundary>
      <Poster ready={ready} env={env} />
      {env.reduce && <CutFade />}
    </div>
  );
}

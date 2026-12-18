// The still-picture stage: the fallback for devices that shouldn't run the 3D salon (no WebGL, data saver, slow
// connection, low power, or the 3D failed). Every picture is rendered from the same 3D salon (tools/render-stills.cjs),
// so it looks the same. Adapted from cinematic-onboarding's FilmStage, without the video:
//   at rest     the scene's still, and on top its lit still (off, revealed by the light wipe, or on)
//   travelling  the scene we leave pushes in and dissolves; the next one settles
//   Back        the scene we left fades out over the one we return to
import { useEffect, useState } from "react";
import { SCENES, TIMING } from "../onboarding/scenes.js";
import { flow, useFlow } from "../onboarding/store.js";
import { useEnv } from "./env.js";

export const stillUrl = (name, phone) => `/stills/${name}${phone ? "-m" : ""}.webp`;
const posOf = (i, phone) => (phone ? SCENES[i].focal.phone : "50% 50%");

/** One scene: its still, and its lit still on top (hidden, wiping in, or on). */
export function Composite({ index, lit, wiping = false, env, className = "" }) {
  const sc = SCENES[index];
  const pos = posOf(index, env.phone);
  return (
    <div className={`absolute inset-0 ${className}`}>
      <img className="plate" src={stillUrl(sc.still, env.phone)} alt="" draggable="false" style={{ objectPosition: pos }} />
      {sc.light && (
        <img className="plate lit" src={stillUrl(sc.lit, env.phone)} alt="" draggable="false"
          data-on={lit ? "true" : "false"} data-wiping={wiping && !lit ? "true" : "false"} data-wipe={sc.light.wipe}
          style={{ objectPosition: pos, "--wx": sc.light.wx, "--wy": sc.light.wy, "--wipe-ms": `${sc.light.ms}ms` }} />
      )}
    </div>
  );
}

function Travel({ travel, env }) {
  const ms = env.reduce ? TIMING.reducedTravel : TIMING.stillsTravel;
  useEffect(() => {
    const t = setTimeout(() => flow.arrive(travel.id), ms);
    return () => clearTimeout(t);
  }, [ms, travel.id]);
  return (
    <>
      <Composite index={travel.to} lit={false} env={env} className={env.reduce ? "" : "anim-arrive"} />
      <Composite index={travel.from} lit={!!SCENES[travel.from].light} env={env} className={env.reduce ? "anim-fade-out-fast" : "anim-push-out"} />
    </>
  );
}

/** Scene 1's entry: the view from outside the doors dissolves into the view under the arch. */
function Intro({ env }) {
  useEffect(() => {
    const t = setTimeout(() => flow.endIntro(), env.reduce ? 0 : TIMING.introStills);
    return () => clearTimeout(t);
  }, [env.reduce]);
  const pos = posOf(0, env.phone);
  return (
    <>
      <Composite index={0} lit={false} env={env} className={env.reduce ? "" : "anim-intro-settle"} />
      {!env.reduce && <img className="plate anim-intro-out" src={stillUrl("s0", env.phone)} alt="" draggable="false" style={{ objectPosition: pos }} />}
    </>
  );
}

function BackFade({ back, env }) {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setGone(true), TIMING.back);
    return () => clearTimeout(t);
  }, []);
  return gone ? null : <Composite index={back.from} lit={back.lit} env={env} className="anim-back-fade" />;
}

export default function StillsStage() {
  const scene = useFlow((s) => s.scene);
  const phase = useFlow((s) => s.phase);
  const lit = useFlow((s) => s.lit);
  const travel = useFlow((s) => s.travel);
  const back = useFlow((s) => s.back);
  const env = useEnv();

  let layer;
  if (phase === "travel" && travel) layer = <Travel key={travel.id} travel={travel} env={env} />;
  else if (phase === "intro") layer = <Intro env={env} />;
  else layer = <Composite key={`scene-${scene}`} index={scene} lit={lit[scene]} wiping={phase === "lighting"} env={env} />;
  return (
    <div className="stage" aria-hidden="true" data-mode="stills" data-phase={phase} data-scene={SCENES[scene].id}>
      {layer}
      {back && phase !== "travel" && <BackFade key={back.id} back={back} env={env} />}
    </div>
  );
}

// The 3D world behind the onboarding (lazy-loaded: the forms never wait for three.js). One fixed canvas that ignores
// the pointer; the salon lights up from the flow store; the camera rig follows the storyboard. Renders on demand.
import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import SalonScene from "./SalonScene.jsx";
import CameraRig from "./CameraRig.jsx";
import Post from "./Post.jsx";
import { flow, useFlow } from "../onboarding/store.js";
import { zonesOn } from "../onboarding/scenes.js";
import { useEnv } from "../stage/env.js";
import { HUD_ON, frameDrawn, meter } from "../stage/hud.js";


/** Tells the stage once the first real frame is on screen (so the poster can fade away). */
function FirstFrame({ onReady }) {
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    requestAnimationFrame(() => requestAnimationFrame(() => onReady?.()));
  });
  return null;
}

/** Gate C (?hud): counts every frame drawn, and notes the graphics chip and the canvas size, for DeviceHud. */
function FrameMeter() {
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  useEffect(() => {
    const c = gl.getContext();
    const ext = c.getExtension("WEBGL_debug_renderer_info");
    meter.gpu = ext ? c.getParameter(ext.UNMASKED_RENDERER_WEBGL) : c.getParameter(c.RENDERER);
  }, [gl]);
  useEffect(() => { meter.pixels = `${gl.domElement.width}×${gl.domElement.height} px (×${gl.getPixelRatio().toFixed(2)})`; }, [gl, size]);
  useFrame(() => frameDrawn(performance.now()));
  return null;
}

export default function World({ onReady }) {
  const lit = useFlow((s) => s.lit);
  const scene = useFlow((s) => s.scene);
  const phase = useFlow((s) => s.phase);
  const env = useEnv();
  const zones = useMemo(() => zonesOn(lit, scene, phase), [lit, scene, phase]);

  return (
    <Canvas frameloop="demand" shadows="percentage" dpr={env.phone ? [1, 1.25] : [1, 1.5]}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ fov: 53, near: 0.05, far: 80, position: [0, 1.6, -3] }}
      style={{ pointerEvents: "none" }}
      onCreated={(state) => {
        const { gl, scene, camera } = state;
        if (import.meta.env.DEV) window.__three = { gl, scene, camera, r3f: state };   // for scripted checks (development only)
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          flow.set({ threeFailed: "the graphics card reset" });   // the stage swaps to still pictures
        });
      }}>
      <SalonScene lit={zones} sun={0.25} quality={env.phone ? "low" : "high"} />
      <CameraRig reduce={env.reduce} />
      <Post tier={env.phone ? "low" : "high"} />
      <FirstFrame onReady={onReady} />
      {HUD_ON && <FrameMeter />}
    </Canvas>
  );
}

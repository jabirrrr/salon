// The landing page's 3D world (lazy-loaded): the onboarding's salon (SalonScene, post chain) with the story's camera,
// lights, devices and the shelves that fill with the menu. One fixed canvas behind the page, drawn on demand.
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import SalonScene, { MOOD_DAY } from "../world/SalonScene.jsx";
import Post from "../world/Post.jsx";
import Devices from "./Devices.jsx";
import NicheProducts from "../world/NicheProducts.jsx";
import ShelfLights from "./ShelfLights.jsx";
import LandingRig from "./LandingRig.jsx";
import SlipDriver, { SlipLayer } from "./BookingSlips.jsx";
import { doorAt, litAt, productsAt, sunAt } from "./story.js";
import { FX, landing, setLoad, span, useStep } from "./landingStore.js";

// What the loading screen's bar follows: this code has arrived; then the files, as three.js counts them in; then the
// surfaces (Prepare) and the first picture (FirstFrame). opening.js STEPS has the same milestones.
setLoad(0.16);
const FILES = 30;   // about how many there are: at first three.js knows only the first few
THREE.DefaultLoadingManager.onProgress = (url, loaded, total) => setLoad(0.16 + 0.46 * Math.min(1, loaded / Math.max(total, FILES)));

// The landing's light: the room's daylight lowered so the lamps (halos, coves, niches, the sign) carry the picture.
// "evening" is the page's light (Mohamed's pick of four, 2026-12-15; lab/landing/moods/). The others stay for
// comparison in development with ?mood=; "day" is the onboarding's own look.
// the alcove and the niches: their backs only faintly lit; a bulb at the top of each does the lighting (ShelfLights)
const SHELVES_MILD = { light_alcove: 0.12, light_niche_1: 0.05, light_niche_2: 0.05, light_niche_3: 0.05 };
export const MOODS = {
  day: { scene: undefined, exposure: 1.1, bloom: undefined },
  soft: { scene: { ambient: 0.68, sun: 0.75, sky: 0.9, lamps: 1.5, glow: 1.5, warm: 0.35 }, exposure: 1.05, bloom: { intensity: 0.7, threshold: 1.0 } },
  evening: { scene: { ambient: 0.48, sun: 0.45, sky: 0.7, lamps: 1.9, glow: 1.9, warm: 0.6, glowBy: SHELVES_MILD }, exposure: 1.02, bloom: { intensity: 0.9, threshold: 0.95, radius: 0.7 } },
  night: { scene: { ambient: 0.3, sun: 0.12, sky: 0.32, lamps: 2.4, glow: 2.0, warm: 0.8 }, exposure: 1.0, bloom: { intensity: 1.05, threshold: 0.9, radius: 0.75 } },
};
const MOOD = MOODS[(import.meta.env.DEV && new URLSearchParams(window.location.search).get("mood")) || "evening"] ?? MOODS.evening;

// The entrance stays in daylight (a dim facade is gloomy and the hero's text needs it); stepping inside, the daylight
// gives way to the lamps, which come on over the same stretch (story.js LIGHTS.open). The mood object is changed in
// place every frame: SalonScene reads it per frame, so no re-render.
const DIMMED = ["ambient", "sun", "sky", "warm"];
const INDOORS = [0.06, 0.2];
function MoodRamp({ mood }) {
  useFrame(() => {
    if (!MOOD.scene) return;
    const t = span(landing.p, ...INDOORS), e = t * t * (3 - 2 * t);
    for (const k of DIMMED) mood[k] = MOOD_DAY[k] + (MOOD.scene[k] - MOOD_DAY[k]) * e;
  });
  return null;
}

// the reception's potted plant stands where the laptop goes: move it to the far end of the counter
const DESK_PLANT = { "desk_plant:0": [-2.9, 1.09, 5.9] };
const doorOpen = () => doorAt(landing.p);

/**
 * Prepares every surface's shader before the first frame is drawn. Drawn straight away, the graphics driver links them
 * one by one while the page waits: it froze for over 5 seconds, taps and scrolling included, and the opening stuttered.
 * compileAsync links them side by side in the background; nothing is drawn (frameloop "never") until they are ready.
 * The shaders depend on where the picture goes, so they are prepared as they will be used: into a render target, for
 * the desktop's post chain and the room's reflection picture (world/reflections.js); and on phones also straight to
 * the screen, with its tone curve (world/Post.jsx).
 * They depend on the lights too. The window's daylight panel is a download of its own (desktop): if it joins after this,
 * every surface is prepared again, one by one (a 6-second freeze on a slow connection). So it is waited for.
 */
const desktopParts = () => Promise.all([import("../world/PostChain.jsx"), import("../world/WindowLight.jsx")]);
function Prepare({ phone, onReady }) {
  const gl = useThree((s) => s.gl), scene = useThree((s) => s.scene), camera = useThree((s) => s.camera);
  useEffect(() => {
    let live = true;
    setLoad(0.62);
    const done = () => { if (live) { live = false; setLoad(0.92); onReady(); } };
    const safety = setTimeout(done, 15000);   // whatever happens, the salon is drawn
    (async () => {
      try {
        if (!phone) await desktopParts();
        await new Promise((r) => setTimeout(r));   // the rest of the scene's effects have run
        for (let i = 0; !phone && live && i < 120 && !scene.getObjectByProperty("isRectAreaLight", true); i += 1) await new Promise((r) => setTimeout(r, 16));
        if (!live) return;
        const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
        gl.setRenderTarget(target);
        const ready = [gl.compileAsync(scene, camera)];
        gl.setRenderTarget(null);
        if (phone) { gl.toneMapping = THREE.NeutralToneMapping; ready.push(gl.compileAsync(scene, camera)); }
        await Promise.all(ready);
        target.dispose();
      } catch (e) { if (import.meta.env.DEV) console.warn("Prepare:", e); }
      done();
    })();
    return () => { live = false; clearTimeout(safety); };
  }, [gl, scene, camera, phone, onReady]);
  return null;
}

/**
 * Tells the page once the live salon is really on screen, so the loading screen can open onto it. A few frames, not one:
 * the first ones still bring in the post chain and the reflections. Then it waits for the graphics chip to have finished
 * them (a fence): the browser hands it the work well before it is done, and the opening would stutter over the rest.
 */
function FirstFrame({ onReady }) {
  const n = useRef(0);
  useFrame(({ gl, invalidate }) => {
    n.current += 1;
    if (n.current < 4) { invalidate(); return; }
    if (n.current > 4) return;
    requestAnimationFrame(() => {
      const ctx = gl.getContext(), fence = ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0), t0 = performance.now();
      ctx.flush();
      const poll = () => {
        if (fence && ctx.clientWaitSync(fence, 0, 0) === ctx.TIMEOUT_EXPIRED && performance.now() - t0 < 2000) { requestAnimationFrame(poll); return; }
        ctx.deleteSync(fence);
        onReady?.();
      };
      poll();
    });
  });
  return null;
}

export default function LandingWorld({ phone, reduce, onReady }) {
  const litKey = useStep((p) => JSON.stringify(litAt(p)));
  const lit = useMemo(() => JSON.parse(litKey), [litKey]);
  const sun = useStep((p) => Math.round(sunAt(p) * 20) / 20);
  const products = useStep(productsAt);
  const mood = useMemo(() => ({ ...MOOD_DAY, ...MOOD.scene }), []);
  const [prepared, setPrepared] = useState(false);
  const onPrepared = useMemo(() => () => setPrepared(true), []);
  useEffect(() => { if (!phone) desktopParts().catch(() => {}); }, [phone]);   // fetched beside the models, not after them
  const slips = FX && !reduce;   // the bookings flying in: not with reduced motion
  return (
    <>
    <Canvas frameloop={prepared ? "demand" : "never"} shadows="percentage" dpr={phone ? [1, 1.25] : [1, 1.5]}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ fov: 53, near: 0.03, far: 80, position: [0, 1.6, -3] }}
      style={{ pointerEvents: "none", touchAction: "auto" }}   // nothing in the 3D is clicked: touches and the wheel go to the page, which scrolls
      onCreated={(state) => { if (import.meta.env.DEV) window.__three = { gl: state.gl, scene: state.scene, camera: state.camera }; }}>
      <LandingRig reduce={reduce} />
      {slips && <SlipDriver />}
      <MoodRamp mood={mood} />
      <SalonScene lit={lit} sun={sun} quality={phone ? "low" : "high"} signName="Maison Aura" nicheProducts={false} propPlaces={DESK_PLANT} mood={mood} windowShine={false} doors={doorOpen} />
      <ShelfLights on={!!lit.products} />
      <Suspense fallback={null}>
        <Devices phone={phone} />
        <NicheProducts count={products} />
        <Prepare phone={phone} onReady={onPrepared} />
      </Suspense>
      <Post tier={phone ? "low" : "high"} exposure={MOOD.exposure} bloom={MOOD.bloom} />
      <FirstFrame onReady={onReady} />
    </Canvas>
    {slips && <SlipLayer phone={phone} />}
    </>
  );
}

// Gate A: the look-dev room. The 3D salon on its own, to judge shapes, materials and light before any flow is built.
// Six storyboard views (the camera glides between them; drag to look around freely), the four light zones, the sun,
// and a live read-out of frame rate, draw calls and triangles against the plan's budget (≤ 150 calls, ≤ 250k tris).
// Colour schemes and surface textures can be compared live.
// Address switches for repeatable screenshots: ?view=c0…c5 &lights=desk,stations,products,open &sun=0..1
//   &scheme=mediterranean (default)|walnut|champagne|sage|blush &tex=0 (plain) &ui=0 &quality=low &name=Maison Aura (the sign)
import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, useProgress } from "@react-three/drei";
import { Layers, Lightbulb, LightbulbOff, Move3d, SlidersHorizontal, X } from "lucide-react";
import SalonScene from "./world/SalonScene.jsx";
import Post from "./world/Post.jsx";
import { CAMERAS, cameraById, fitFov, toWorld, vfov } from "./world/cameras.js";
import { ZONES, ZONE_IDS, easeInOut } from "./world/zones.js";
import { DEFAULT_SCHEME, SCHEMES, SCHEME_IDS, isScheme } from "./world/schemes.js";

const q = new URLSearchParams(window.location.search);
const START_VIEW = cameraById(q.get("view") ?? "c1");
const START_LIT = Object.fromEntries(ZONE_IDS.map((id) => [id, (q.get("lights") ?? "").split(",").includes(id)]));
const START_SUN = Math.min(1, Math.max(0, Number(q.get("sun") ?? 0.25)));
const SHOW_UI = q.get("ui") !== "0";
const QUALITY = q.get("quality") === "low" ? "low" : "high";
const START_SCHEME = isScheme(q.get("scheme")) ? q.get("scheme") : DEFAULT_SCHEME;
const START_TEX = q.get("tex") !== "0";
const SIGN_NAME = q.get("name") ?? undefined;   // the reception sign's text (otherwise the salon name typed in step 1)


/** Glides the camera (position, target, lens) to a storyboard view in 1.2 s; drag to orbit freely in between. */
function CameraGlide({ view, controls }) {
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / s.size.height);
  const anim = useRef(null);
  const lastView = useRef(view);
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const resized = lastView.current === view;   // same view, new screen shape: re-frame at once
    lastView.current = view;
    anim.current = {
      t0: performance.now(), ms: resized ? 0 : view.ms ?? 1200,
      fromPos: camera.position.clone(), toPos: camera.position.clone().set(...view.pos),
      fromLook: c.target.clone(), toLook: c.target.clone().set(...view.look),
      fromFov: camera.fov, toFov: fitFov(view.fov, aspect),
    };
  }, [view, camera, controls, aspect]);
  useFrame(() => {
    const a = anim.current;
    const c = controls.current;
    if (!a || !c) return;
    const k = a.ms ? easeInOut(Math.min(1, (performance.now() - a.t0) / a.ms)) : 1;
    camera.position.lerpVectors(a.fromPos, a.toPos, k);
    c.target.lerpVectors(a.fromLook, a.toLook, k);
    camera.fov = a.fromFov + (a.toFov - a.fromFov) * k;
    camera.updateProjectionMatrix();
    c.update();
    if (k >= 1) anim.current = null;
  });
  return null;
}

/** Frame rate and renderer counters for the whole frame (scene + every post pass), twice a second. */
function Stats({ onStats }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const acc = useRef({ frames: 0, t: performance.now(), calls: 0, tris: 0 });
  useEffect(() => {
    window.__three = { gl, scene };   // for scripted budget checks
    gl.info.autoReset = false;        // the post chain renders several times a frame: count them all
    return () => { gl.info.autoReset = true; };
  }, [gl, scene]);
  useFrame(() => {
    // runs before this frame renders: gl.info holds the whole previous frame
    const a = acc.current;
    a.frames += 1;
    a.calls = Math.max(a.calls, gl.info.render.calls);
    a.tris = Math.max(a.tris, gl.info.render.triangles);
    gl.info.reset();
    const now = performance.now();
    if (now - a.t >= 500) {
      onStats({ fps: Math.round((a.frames * 1000) / (now - a.t)), calls: a.calls, tris: a.tris, geos: gl.info.memory.geometries });
      a.frames = 0; a.t = now; a.calls = 0; a.tris = 0;
    }
  });
  return null;
}

function Loading() {
  const { progress, active } = useProgress();
  if (!active && progress >= 100) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-20 grid place-items-center">
      <p className="rounded-full bg-ivory/90 px-4 py-2 text-[14px] text-brown shadow-sm">Building the salon… {Math.round(progress)}%</p>
    </div>
  );
}

export default function LookDev() {
  const [view, setView] = useState(START_VIEW);
  const [lit, setLit] = useState(START_LIT);
  const [sun, setSun] = useState(START_SUN);
  const [scheme, setScheme] = useState(START_SCHEME);
  const [textures, setTextures] = useState(START_TEX);

  const [open, setOpen] = useState(SHOW_UI && window.matchMedia("(min-width: 768px)").matches);
  const [stats, setStats] = useState(null);
  const controls = useRef();
  const toggle = (id) => setLit((l) => ({ ...l, [id]: !l[id] }));
  const all = (on) => setLit(Object.fromEntries(ZONE_IDS.map((id) => [id, on])));

  // expose the state for scripted checks and stills rendering (tools/render-stills.cjs at Gate B)
  useEffect(() => { window.__lookdev = { view: view.id, lit, sun, scheme, textures, stats }; }, [view, lit, sun, scheme, textures, stats]);
  useEffect(() => {
    window.__lookdevSet = {
      view: (id, instant = true) => setView({ ...cameraById(id), ms: instant ? 0 : 1200 }),
      // a one-off camera in design metres (close-ups of single pieces for the look-dev stills)
      pose: (pos, look, mm) => setView({ id: "pose", label: "pose", pos: toWorld(pos), look: toWorld(look), fov: vfov(mm), ms: 0 }),
      lights: (ids) => setLit(Object.fromEntries(ZONE_IDS.map((z) => [z, ids.includes(z)]))),
      sun: setSun,
      scheme: setScheme,
      textures: setTextures,
    };
  }, []);

  return (
    <>
      <div className="fixed inset-0" aria-hidden="true">
        <Canvas shadows="percentage" dpr={[1, 1.5]} gl={{ antialias: true, powerPreference: "high-performance" }}
          camera={{ position: START_VIEW.pos, fov: START_VIEW.fov, near: 0.05, far: 80 }}>
          <Suspense fallback={null}>
            <SalonScene lit={lit} sun={sun} quality={QUALITY} scheme={scheme} textures={textures} signName={SIGN_NAME} />
          </Suspense>
          <Post tier={QUALITY} curve={q.get("tm") ?? undefined} />
          <OrbitControls ref={controls} makeDefault target={START_VIEW.look} enableDamping dampingFactor={0.08} maxDistance={30} />
          <CameraGlide view={view} controls={controls} />
          <Stats onStats={setStats} />
        </Canvas>
      </div>
      <Loading />

      {SHOW_UI && !open && (
        <button type="button" onClick={() => setOpen(true)} className="btn btn-primary btn-sm focus-ring fixed bottom-4 left-4 z-30">
          <SlidersHorizontal size={14} aria-hidden="true" />Look-dev
        </button>
      )}
      {SHOW_UI && open && (
        <aside aria-label="Look-dev controls" className="glass fixed bottom-4 left-4 z-30 max-h-[calc(100svh-2rem)] w-[min(23rem,calc(100vw-2rem))] overflow-y-auto p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="t-step text-[18px] leading-6">Gate A · the look</p>
              <h1 className="font-display text-[28px] font-medium leading-8">The 3D salon</h1>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Hide controls" className="focus-ring grid h-9 w-9 place-items-center rounded-full text-brown hover:bg-sand">
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          <p className="t-label mt-4">Storyboard views</p>
          <div className="grid grid-cols-3 gap-1.5">
            {CAMERAS.map((c) => (
              <button key={c.id} type="button" aria-pressed={view.id === c.id ? "true" : "false"} onClick={() => setView(c)}
                className="chip focus-ring justify-center px-2 text-[12.5px]">{c.label}</button>
            ))}
          </div>
          <p className="t-help mt-2 flex items-center gap-1.5"><Move3d size={14} aria-hidden="true" />Drag to look around · scroll to zoom</p>

          <p className="t-label mt-4">Colour scheme</p>
          <div className="grid grid-cols-2 gap-1.5">
            {SCHEME_IDS.map((id) => (
              <button key={id} type="button" aria-pressed={scheme === id ? "true" : "false"} onClick={() => setScheme(id)}
                className="chip focus-ring justify-center px-2 text-[12.5px]">{SCHEMES[id].label}</button>
            ))}
          </div>
          <p className="t-help mt-1.5">{SCHEMES[scheme].note}</p>
          <button type="button" aria-pressed={textures ? "true" : "false"} onClick={() => setTextures((t) => !t)} className="chip focus-ring mt-2 text-[12.5px]">
            <Layers size={14} aria-hidden="true" />{textures ? "Textures on" : "Textures off (plain)"}
          </button>

          <p className="t-label mt-4">Lights (as each step is finished)</p>
          <div className="grid grid-cols-2 gap-1.5">
            {ZONE_IDS.map((id) => (
              <button key={id} type="button" aria-pressed={lit[id] ? "true" : "false"} onClick={() => toggle(id)} className="chip focus-ring justify-start text-[12.5px]">
                {lit[id] ? <Lightbulb size={14} aria-hidden="true" /> : <LightbulbOff size={14} aria-hidden="true" />}{ZONES[id].label}
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <button type="button" className="btn btn-secondary btn-sm focus-ring" onClick={() => all(true)}>All on</button>
            <button type="button" className="btn btn-ghost btn-sm focus-ring" onClick={() => all(false)}>All off</button>
          </div>

          <label className="t-label mt-4" htmlFor="sun">Sun: morning → late morning</label>
          <input id="sun" type="range" min="0" max="1" step="0.01" value={sun} onChange={(e) => setSun(Number(e.target.value))} className="w-full accent-[#8A6A35]" />

          <p className="mt-3 border-t hairline pt-3 text-[12px] leading-5 text-brown" aria-live="off">
            {stats ? `${stats.fps} fps · ${stats.calls} draw calls · ${(stats.tris / 1000).toFixed(1)}k triangles` : "measuring…"}
            <span className="block">Budget: ≤ 150 draw calls · ≤ 250k triangles · 60 fps desktop</span>
          </p>
        </aside>
      )}
    </>
  );
}

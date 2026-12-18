// The camera. It reads the flow store every frame and decides where to be:
//   welcome, scrolling   outside the doors → under the arch, following the scroll (smoothed, like a 0.8 s scrub)
//   a move (travel)      from wherever the camera is now to the next scene's view, power2.inOut, then flow.arrive()
//   at rest              the scene's view, with a very slight drift after the pointer (not while typing, not on touch,
//                        not with reduced motion)
//   reduced motion       no moves: the stage shows a 300 ms ivory fade and the camera cuts under it
// Rendering is on demand (0 fps at rest): this asks for frames only while something is moving.
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { SCENES, TIMING } from "../onboarding/scenes.js";
import { flow } from "../onboarding/store.js";
import { entry } from "../stage/entry.js";
import { fitFov } from "./cameras.js";
import { blendPose, clonePose, ease2, poseOf, smooth, viaFor } from "./path.js";

const C0 = poseOf("c0");
const C1 = poseOf("c1");
const sceneCam = (i) => (i === 0 ? "c1" : SCENES[i].cam);
const DRIFT_YAW = 0.018, DRIFT_PITCH = 0.01;   // radians at the screen edge (about 1° and 0.6°)

export default function CameraRig({ reduce }) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const cur = useRef(clonePose(C0));
  const move = useRef(null);            // { id, from, to, via, ms, t0 }
  const scroll = useRef({ smooth: entry.progress });
  const drift = useRef({ x: 0, y: 0, tx: 0, ty: 0 });

  // any change in the flow (a step, a move, Skip, Back) gets a frame so the camera can react
  useEffect(() => flow.subscribe(() => invalidate()), [invalidate]);
  useEffect(() => { entry.invalidate = invalidate; return () => { entry.invalidate = null; }; }, [invalidate]);

  // the pointer drift (fine pointers only)
  useEffect(() => {
    if (reduce || !window.matchMedia("(pointer: fine)").matches) return undefined;
    const onMove = (e) => {
      drift.current.tx = (e.clientX / window.innerWidth) * 2 - 1;
      drift.current.ty = (e.clientY / window.innerHeight) * 2 - 1;
      invalidate();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduce, invalidate]);

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    if (import.meta.env.DEV) window.__rigFrameCount = (window.__rigFrameCount ?? 0) + 1;   // tools/flow-check.cjs counts frames
    const s = flow.get();
    const now = performance.now();
    let busy = false;

    if (s.phase === "travel" && s.travel) {
      // ---- a camera move between two scenes ----
      const m = move.current;
      if (!m || m.id !== s.travel.id) {
        const to = poseOf(sceneCam(s.travel.to));
        const ms = reduce ? TIMING.cut : s.travel.back ? TIMING.back3d : SCENES[s.travel.to].moveIn;
        move.current = { id: s.travel.id, from: clonePose(cur.current), to, via: s.travel.back ? null : viaFor(sceneCam(s.travel.to)), ms, t0: now };
      }
      const mv = move.current;
      const t = Math.min(1, (now - mv.t0) / mv.ms);
      if (reduce) {
        if (t >= 0.5) Object.assign(cur.current, clonePose(mv.to));   // cut under the ivory fade
      } else {
        blendPose(mv.from, mv.to, ease2(t), cur.current, mv.via);
      }
      if (t >= 1) {
        move.current = null;
        if (s.travel.to === 0) { entry.progress = 1; scroll.current.smooth = 1; }   // Back to the welcome: stay under the arch
        flow.arrive(mv.id);
      } else busy = true;
    } else if (s.scene === 0 && s.phase !== "travel") {
      // ---- the welcome: the scroll walks the camera from outside the doors to under the arch ----
      const target = reduce ? 1 : entry.progress;
      const sc = scroll.current;
      sc.smooth += (target - sc.smooth) * (1 - Math.exp(-dt * 4.5));
      if (Math.abs(target - sc.smooth) < 0.0005) sc.smooth = target; else busy = true;
      blendPose(C0, C1, smooth(sc.smooth), cur.current);
      move.current = null;
    } else {
      // ---- at rest: the scene's view (snap there if a Skip or a jump left us elsewhere) ----
      const p = poseOf(sceneCam(s.scene));
      if (!cur.current.pos.equals(p.pos) || !cur.current.look.equals(p.look)) Object.assign(cur.current, p);
      move.current = null;
    }

    // ---- apply: position, look, lens fitted to the screen's shape, then the drift ----
    const c = cur.current;
    camera.position.copy(c.pos);
    camera.lookAt(c.look);
    const fov = fitFov(c.fov, state.size.width / state.size.height);
    if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const d = drift.current;
    const calm = s.phase === "travel" || s.typing || document.activeElement?.matches?.("input, select, textarea");
    const tx = calm ? 0 : d.tx, ty = calm ? 0 : d.ty;
    d.x += (tx - d.x) * (1 - Math.exp(-dt * 2.5));
    d.y += (ty - d.y) * (1 - Math.exp(-dt * 2.5));
    if (Math.abs(tx - d.x) > 0.002 || Math.abs(ty - d.y) > 0.002) busy = true;
    if (d.x || d.y) { camera.rotateY(-d.x * DRIFT_YAW); camera.rotateX(-d.y * DRIFT_PITCH); }
    if (busy) invalidate();
  });
  return null;
}

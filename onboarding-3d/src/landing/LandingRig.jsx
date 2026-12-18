// The landing page's camera: the scroll position (landing.target) is eased into p every frame, p picks a point between
// two of the story's camera keys (story.js CAMERA_KEYS), and the camera is placed there, its lens fitted to the screen.
// Parallax: the camera also slides a few centimetres after the mouse while still looking at the same point, so near
// things move more than far ones (turning the camera, as the onboarding's rig does, would move everything alike).
// Draws on demand: frames only while p or the slide is still catching up (0 fps when the visitor stops). With
// reduced motion p jumps straight to the scroll (no easing), and the page shows still pictures instead (Landing.jsx).
import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { fitFov } from "../world/cameras.js";
import { blendPose, ease2 } from "../world/path.js";
import { CAMERA_KEYS, SHOTS } from "./story.js";
import { drift, FX, landing, setDrift, setP } from "./landingStore.js";

const clonePose = (s) => ({ pos: s.pos.clone(), look: s.look.clone(), fov: s.fov });

/** The camera pose at p, eased between the two keys around it. */
export function poseAt(p, out) {
  let i = 0;
  while (i < CAMERA_KEYS.length - 2 && p > CAMERA_KEYS[i + 1][0]) i += 1;
  const [p0, a] = CAMERA_KEYS[i], [p1, b] = CAMERA_KEYS[i + 1];
  const k = p1 > p0 ? Math.min(1, Math.max(0, (p - p0) / (p1 - p0))) : 1;
  return blendPose(SHOTS[a], SHOTS[b], ease2(k), out);
}

// the slide at the screen's edge: a share of the distance to what the camera looks at, so the laptop close-up stays
// calm, and never more than SLIDE_MAX metres
const SLIDE = 0.018, SLIDE_MAX = 0.08;
const UP = new THREE.Vector3(0, 1, 0);

export default function LandingRig({ reduce }) {
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  const cur = useMemo(() => clonePose(SHOTS.outside), []);
  const v = useMemo(() => ({ dir: new THREE.Vector3(), right: new THREE.Vector3() }), []);

  // the camera joins the scene so the iPad can ride on it (Devices.jsx)
  useEffect(() => { scene.add(camera); return () => { scene.remove(camera); }; }, [scene, camera]);
  useEffect(() => { landing.invalidate = invalidate; invalidate(); return () => { landing.invalidate = null; }; }, [invalidate]);

  // the mouse (fine pointers only: on a phone the scroll does it)
  useEffect(() => {
    if (!FX || reduce || !window.matchMedia("(pointer: fine)").matches) { drift.tx = drift.ty = 0; setDrift(0, 0); return undefined; }
    const to = (x, y) => { drift.tx = x; drift.ty = y; invalidate(); };
    const onMove = (e) => to((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    const onLeave = () => to(0, 0);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => { window.removeEventListener("pointermove", onMove); document.documentElement.removeEventListener("pointerleave", onLeave); };
  }, [reduce, invalidate]);

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    if (import.meta.env.DEV) window.__lpFrames = (window.__lpFrames ?? 0) + 1;   // tools/landing-check.cjs counts frames
    let p = landing.p;
    const target = landing.target;
    p += (target - p) * (1 - Math.exp(-dt * 5.5));
    if (Math.abs(target - p) < 0.0004) p = target; else invalidate();
    if (p !== landing.p || state.frame === 1) setP(p);
    poseAt(p, cur);
    if (drift.x !== drift.tx || drift.y !== drift.ty) {
      const e = 1 - Math.exp(-dt * 3.2);
      let x = drift.x + (drift.tx - drift.x) * e, y = drift.y + (drift.ty - drift.y) * e;
      if (Math.abs(drift.tx - x) < 0.002 && Math.abs(drift.ty - y) < 0.002) { x = drift.tx; y = drift.ty; } else invalidate();
      setDrift(x, y);
    }
    camera.position.copy(cur.pos);
    if (drift.x || drift.y) {
      const dist = v.dir.subVectors(cur.look, cur.pos).length();
      const slide = Math.min(SLIDE_MAX, dist * SLIDE);
      v.right.crossVectors(v.dir, UP).normalize();
      camera.position.addScaledVector(v.right, drift.x * slide).addScaledVector(UP, -drift.y * slide * 0.5);
    }
    camera.lookAt(cur.look);
    const fov = fitFov(cur.fov, state.size.width / state.size.height);
    if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(true);   // the held iPad and its screen follow in this same frame
  });
  return null;
}

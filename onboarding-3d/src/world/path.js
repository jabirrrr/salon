// The camera's path through the salon (plan §4): a pose per storyboard view, and how to blend between two poses.
// A pose is a position, a point the camera looks at, and a lens. Moves are straight, level dollies whose look-at point
// can swing through a "via" point (so a big turn looks down the room first instead of whip-panning).
import * as THREE from "three";
import { cameraById, toWorld } from "./cameras.js";

export const poseOf = (camId) => {
  const c = cameraById(camId);
  return { pos: new THREE.Vector3(...c.pos), look: new THREE.Vector3(...c.look), fov: c.fov };
};
export const clonePose = (p) => ({ pos: p.pos.clone(), look: p.look.clone(), fov: p.fov });

/** Where the look-at point passes through during a move into a scene (design metres), when a straight swing would whip. */
const VIA = {
  c4: toWorld([0.6, 1.4, 14.5]),   // stations → product wall: look down the room first, then turn left onto the wall
};
export const viaFor = (toCam) => (VIA[toCam] ? new THREE.Vector3(...VIA[toCam]) : null);

/** GSAP's power2.inOut. */
export const ease2 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
export const smooth = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

/** out = the pose k (0…1) of the way from a to b; the look-at point bends through `via` if given. */
export function blendPose(a, b, k, out, via = null) {
  out.pos.lerpVectors(a.pos, b.pos, k);
  if (via) {
    const u = 1 - k;   // quadratic Bézier a → via → b
    out.look.set(0, 0, 0).addScaledVector(a.look, u * u).addScaledVector(via, 2 * u * k).addScaledVector(b.look, k * k);
  } else {
    out.look.lerpVectors(a.look, b.look, k);
  }
  out.fov = a.fov + (b.fov - a.fov) * k;
  return out;
}

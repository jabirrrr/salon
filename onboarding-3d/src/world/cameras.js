// The six camera positions of the storyboard (plan §4), in DESIGN metres: X to your right as you walk in, Y up,
// Z into the salon. three.js is right-handed, so facing +Z its +X is on your LEFT: the salon model is mirrored once at
// load (SalonScene) and every design position goes through toWorld() — the plan's numbers stay as written.
// Lens → vertical field of view for a full-frame camera: fov = 2·atan(12 / focal length).
export const vfov = (mm) => (2 * Math.atan(12 / mm) * 180) / Math.PI;
export const toWorld = ([x, y, z]) => [-x, y, z];

const cam = (id, label, pos, look, mm) => ({ id, label, pos: toWorld(pos), look: toWorld(look), fov: vfov(mm) });
export const CAMERAS = [
  cam("c0", "Outside", [0, 1.6, -3.0], [0, 1.6, 6], 24),
  cam("c1", "Under the arch", [0, 1.6, 2.2], [0, 1.5, 12], 24),
  // look-dev: moved back from (−0.4, 1.45, 3.8) — the built desk is deeper than the sketch, and the ring pendant
  // above it belongs in the shot
  cam("c2", "Front desk", [0.9, 1.6, 2.9], [-1.8, 1.6, 5.9], 30),
  // look-dev: C3 and C4 stepped back so the first chair and the top row of niches aren't cropped
  cam("c3", "Stations", [0.6, 1.55, 5.4], [3.6, 1.25, 10.0], 32),
  cam("c4", "Product wall", [1.0, 1.45, 9.6], [-3.4, 1.5, 12.2], 32),
  cam("c5", "Ready", [1.2, 2.6, 8.4], [-1.0, 1.2, 14.5], 20),
];

export const cameraById = (id) => CAMERAS.find((c) => c.id === id) ?? CAMERAS[1];

/**
 * The lenses above are framed for a 16:10 screen. On a narrower screen (a phone, a portrait tablet, the phone's top
 * band) the same vertical lens would crop the sides away, so widen it to keep ~80% of the 16:10 side-to-side view,
 * up to 70° (wider starts to stretch the room).
 */
const DESIGN_ASPECT = 1.6;
const rad = (d) => (d * Math.PI) / 180;
export function fitFov(fov, aspect) {
  if (aspect >= 1.3) return fov;
  const hfov = 2 * Math.atan(Math.tan(rad(fov) / 2) * DESIGN_ASPECT) * 0.8;
  const v = (2 * Math.atan(Math.tan(hfov / 2) / aspect) * 180) / Math.PI;
  return Math.min(70, Math.max(fov, v));
}

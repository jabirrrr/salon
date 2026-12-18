// "The salon lights up as you set it up" (plan §1): four light zones, each a set of fitting materials from salon.glb
// (by name) plus a few small point lights. `delay` staggers a fitting inside its zone (the halos come on mirror by
// mirror, the niches shelf by shelf); `ms` is how long a fitting takes to warm up.
export const ON_EMISSIVE = 1.9;   // emissive strength of a fitting that is on (realism pass: 2.6 made the niches lightboxes)

const STATIONS = [6.9, 8.1, 9.3, 10.5, 11.7, 12.9];   // models/salon.mjs (the reference pass: six stations)
const PAIRS = [7.5, 9.9, 12.3];                          // between two chairs: one spot from the track lights a pair

export const ZONES = {
  desk: {
    label: "Front desk",
    ms: 1200,
    mats: [{ name: "light_desk", delay: 0 }],
    points: [
      { pos: [-1.8, 2.55, 5.55], color: "#ffd7a3", intensity: 4.0, distance: 6.5, delay: 0 },
      { pos: [-3.0, 3.3, 5.7], color: "#ffdcae", intensity: 1.0, distance: 5.5, delay: 0.1 },   // soft wash on the oak panel
    ],
  },
  stations: {
    label: "Mirror halos",
    ms: 1400,
    mats: [
      ...STATIONS.map((_, i) => ({ name: `light_halo_${i + 1}`, delay: i * 0.1 })),
      { name: "light_track", delay: 0 },
      { name: "light_sconce", delay: 0.2, gain: 0.85 },
      { name: "light_counter", delay: 0.3, gain: 0.6 },
    ],
    points: [
      // the track: warm pools of light on the chairs, one spot per pair
      ...PAIRS.map((z, i) => ({ kind: "spot", pos: [2.3, 4.02, z], aim: [3.5, 0.55, z], angle: 0.62, penumbra: 0.85, color: "#ffd9a8", intensity: 9, distance: 6, delay: i * 0.12 })),
      // a soft wash on the wall round the halos and sconces, close to the wall so it never shows as a dot in the glass
      ...PAIRS.map((z, i) => ({ pos: [4.15, 2.5, z], color: "#ffdcae", intensity: 1.2, distance: 3.0, delay: 0.15 + i * 0.12 })),
    ],
  },
  products: {
    label: "Product wall",
    ms: 1200,
    mats: [
      // gain: the niche backs glow gently (a whole lit back wall at full strength reads as a lightbox)
      { name: "light_niche_1", delay: 0, gain: 0.5 },
      { name: "light_niche_2", delay: 0.18, gain: 0.5 },
      { name: "light_niche_3", delay: 0.36, gain: 0.5 },
      { name: "light_pendant", delay: 0.2 },
      { name: "light_alcove", delay: 0.3, gain: 0.55 },   // the lit arched shelf alcove above the basins
    ],
    // the two backwash pendants become real lamps: small warm spotlights onto the basins (the niches glow on their own)
    points: [-3.0, -1.6].map((x, i) => ({
      kind: "spot", pos: [x, 2.26, 15.2], aim: [x, 0.85, 15.4], angle: 0.62, penumbra: 0.85,
      color: "#ffd9a8", intensity: 9, distance: 4.5, delay: 0.2 + i * 0.1,
    })),
  },
  open: {
    label: "Open (coves + sun)",
    ms: 1600,
    mats: [{ name: "light_cove", delay: 0 }, { name: "light_down", delay: 0.25, gain: 0.8 }],   // coves, then the downlights
    points: [{ pos: [0, 3.6, 9], color: "#ffe2b8", intensity: 1.2, distance: 14, delay: 0.1 }],
    sun: true,   // also warms the sun and the window to late morning
  },
};

export const ZONE_IDS = Object.keys(ZONES);

/** Smooth start and stop (a dimmer warming up, not a switch). */
export const easeInOut = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

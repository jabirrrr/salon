// The two devices the forms appear on (desktop): a laptop that opens on the reception counter (step 1) and an iPad
// held in front of the camera (steps 2 and 3). Plain numbers, shared by models/devices.mjs (Node, Sculta) and the
// page (Devices.jsx, cameras.js). Metres, three.js axes: Y up; a device's screen faces +Z.

/** A 13" laptop. Base on y = 0, centred on x; its hinge runs along x at the back (z = -d/2). The lid is built
 *  upright (its screen facing +Z) on its own node pivoting on the hinge: rotation.x = -15° open, +90° closed. */
export const LAPTOP = {
  w: 0.312, d: 0.221, baseH: 0.0155,
  hingeY: 0.0175,                     // the hinge line, just above the base's top
  lid: { w: 0.312, h: 0.213, t: 0.006 },
  display: { w: 0.29, h: 0.185, cy: 0.1105 },   // centre height above the hinge, on the lid's front face
  css: { w: 880, h: 561 },            // the screen's page size (CSS px) mapped onto the display
  open: -15,                          // degrees: lid leaning back 15° past upright
  closed: 90,
};

/** An 11" iPad, landscape, centred on the origin, screen facing +Z. The black border is the same width all round and
 *  the corners share one centre (the body's radius, less the rim, less the border), so they run parallel. */
const RIM = 0.002, BORDER = 0.0045, CORNER = 0.018, SCREEN = { w: 0.236, h: 0.164 };   // metal edge, black border, body corner
export const TABLET = {
  w: SCREEN.w + 2 * (RIM + BORDER), h: SCREEN.h + 2 * (RIM + BORDER), t: 0.0059, r: CORNER, rim: RIM, border: BORDER,
  display: { ...SCREEN, r: CORNER - RIM - BORDER },
  css: { w: 800, h: 556 },
};

/** Where the laptop stands (design metres, see cameras.js): on the right part of the curved reception counter, facing
 *  the right side of the room, so the camera looks back at it with the reception sign behind. */
export const LAPTOP_AT = { x: -0.78, y: 1.09, z: 5.7, face: 100 };   // face: design degrees (90 = toward +X)

/** The share of the view's height a device's display fills at rest (the forms stay near 1:1 on a 1440 × 900 screen). */
export const FILL = { laptop: 0.62, team: 0.6, menu: 0.55 };

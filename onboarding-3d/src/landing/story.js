// The landing page's story, as data: seven acts over the scroll (p = 0 … 1), the camera's shots, which lights are on,
// what the laptop and the iPad do, and the captions. Design metres throughout (X to your right as you walk in, Z into
// the salon); toWorld() turns them into three.js space (src/world/cameras.js).
// Product facts only (scrollcraft/builds/salon-desk-welcome/BRIEF.md): no prices of Salon Desk, no customer counts,
// no testimonials or statistics; the salon, people and services on the screens are fictional samples.
import * as THREE from "three";
import { toWorld, vfov } from "../world/cameras.js";
import { LAPTOP, LAPTOP_AT, TABLET } from "../world/deviceKit.js";
import { span } from "./landingStore.js";

// ---------- acts ----------
export const ACTS = [
  { id: "hero", from: 0, to: 0.08 },
  { id: "walk", from: 0.08, to: 0.22 },
  { id: "desk", from: 0.22, to: 0.42 },
  { id: "team", from: 0.42, to: 0.57 },
  { id: "whatsapp", from: 0.57, to: 0.7 },
  { id: "menu", from: 0.7, to: 0.87 },
  { id: "open", from: 0.87, to: 1 },
];

// ---------- the laptop on the counter, and the close-up on its screen ----------
export const LID_OPEN = -10;   // degrees: leaning back 10° (a steeper lid would hide the sign behind it)
/** The laptop display's centre and facing direction in three.js world space, for a lid angle (degrees). */
export function laptopDisplay(lidDeg = LID_OPEN) {
  const yaw = (-LAPTOP_AT.face * Math.PI) / 180;
  const pivot = new THREE.Vector3(0, LAPTOP.hingeY, -LAPTOP.d / 2 + 0.004);
  const rel = new THREE.Vector3(0, LAPTOP.display.cy, LAPTOP.lid.t + 0.0011 - 0.004);   // display centre from the hinge
  const lid = new THREE.Euler((lidDeg * Math.PI) / 180, 0, 0);
  const centre = rel.clone().applyEuler(lid).add(pivot).applyEuler(new THREE.Euler(0, yaw, 0)).add(new THREE.Vector3(...toWorld([LAPTOP_AT.x, LAPTOP_AT.y, LAPTOP_AT.z])));
  const normal = new THREE.Vector3(0, 0, 1).applyEuler(lid).applyEuler(new THREE.Euler(0, yaw, 0));
  return { centre, normal };
}

/** Distance at which a display `h` metres tall fills `share` of the view height through a lens of `mm`. */
export const fillDistance = (h, share, fovDeg) => h / share / (2 * Math.tan((fovDeg * Math.PI) / 360));

// ---------- the camera's shots (world space poses: pos, look, fov) ----------
const shot = (pos, look, mm) => ({ pos: new THREE.Vector3(...toWorld(pos)), look: new THREE.Vector3(...toWorld(look)), fov: vfov(mm) });
const deskShot = (() => {
  const fov = vfov(30);
  const { centre, normal } = laptopDisplay();
  const d = fillDistance(LAPTOP.display.h, 0.5, fov);
  const right = new THREE.Vector3().crossVectors(normal.clone().negate(), new THREE.Vector3(0, 1, 0)).normalize();
  const shift = right.multiplyScalar(-0.085);   // the laptop sits right of centre, clear of the caption at the lower left
  const pos = centre.clone().addScaledVector(normal, d).add(new THREE.Vector3(0, 0.03, 0)).add(shift);
  return { pos, look: centre.clone().add(new THREE.Vector3(0, 0.045, 0)).add(shift), fov };
})();
export const SHOTS = {
  outside: shot([0, 1.6, -3.0], [0, 1.6, 6], 24),
  arch: shot([0, 1.6, 2.2], [0, 1.5, 12], 24),
  desk: deskShot,
  team: shot([0.7, 1.5, 5.6], [3.5, 1.22, 10.2], 30),
  whatsapp: shot([1.0, 1.5, 7.0], [3.8, 1.2, 11.2], 30),
  menu: shot([1.0, 1.45, 9.6], [-3.4, 1.5, 12.2], 32),
  wideA: shot([2.1, 1.85, 2.85], [-0.6, 1.3, 12.0], 22),
  wide: shot([-0.5, 1.75, 2.7], [0.4, 1.3, 12.5], 22),
};
/** [p, shot]: the camera eases from one key to the next (a key repeated = hold). */
export const CAMERA_KEYS = [
  [0, "outside"], [0.07, "outside"], [0.2, "arch"], [0.23, "arch"], [0.31, "desk"], [0.41, "desk"],
  [0.49, "team"], [0.57, "team"], [0.61, "whatsapp"], [0.7, "whatsapp"], [0.78, "menu"], [0.87, "menu"],
  [0.93, "wideA"], [1, "wide"],
];

// ---------- lights: a zone switches on from its p (and off again when scrolled back above it) ----------
export const LIGHTS = { open: 0.12, desk: 0.33, stations: 0.5, products: 0.79 };
export const litAt = (p) => Object.fromEntries(Object.entries(LIGHTS).map(([z, from]) => [z, p >= from]));
export const sunAt = (p) => 0.15 + 0.85 * span(p, 0.1, 0.95);

/** Front door swing (0 closed at the hero … 1 fully open before the camera crosses Z = 0). */
export function doorAt(p) {
  const t = span(p, 0.015, 0.135);
  return t * t * (3 - 2 * t);
}

// ---------- the laptop and the iPad ----------
/** Lid angle in degrees: closed until the desk, opens as the camera settles, closes as it leaves. */
export function lidAt(p) {
  const open = span(p, 0.295, 0.335), shut = span(p, 0.415, 0.45);
  const k = open * (1 - shut);
  return LAPTOP.closed + (LID_OPEN - LAPTOP.closed) * (k * k * (3 - 2 * k));
}
/** The iPad, held: 0 hidden below the frame · 1 centre-left (team, WhatsApp) · 2 to the right (menu). */
export function tabletAt(p) {
  const up = span(p, 0.5, 0.545), right = span(p, 0.71, 0.77), down = span(p, 0.865, 0.9);
  return { shown: up * (1 - down), right };
}
export const TABLET_FILL = { centre: 0.48, right: 0.47 };
export { TABLET };

// ---------- the screens' timelines ----------
export const SCREENS = {
  dayview: { rows: [0.33, 0.375], clash: [0.378, 0.41] },   // bookings arrive; then one aims at a taken slot and moves
  team: [0.53, 0.555],
  whatsapp: [0.6, 0.69],
  menu: [0.78, 0.855],                                      // the menu rows and the niche products fill together
};
export const NICHE_SLOTS = 36;
export const productsAt = (p) => Math.round(NICHE_SLOTS * span(p, ...SCREENS.menu));

// ---------- the captions ----------
export const CAPTIONS = {
  walk: { title: "Every branch has its own front desk.", body: "A day view for each branch, up to 30 branches, all in one Salon Desk. Each salon's data is kept apart." },
  desk: { title: "No double bookings.", body: "A stylist can't be booked twice: the database itself refuses the overlap, and the booking moves to the next free time." },
  team: { title: "Owner to stylist, everyone sees their part.", body: "Owner, general manager, branch manager, receptionist and stylist each sign in to what they need. Stylists see their day on their phone." },
  whatsapp: { title: "Clients book on WhatsApp.", body: "They tap buttons: branch, service with its price, stylist and time. After the visit: a Pay button, a QR code at the desk, or cash, card and UPI." },
  menu: { title: "Your menu, timed and priced.", body: "Every service with its duration and price, by category, so each booking knows how long it takes." },
};

// the close: the story again in four cards (Landing.jsx adds the icons)
export const RECAP = [
  { id: "bookings", title: "Bookings", line: "A day view per branch. No double bookings." },
  { id: "team", title: "Team", line: "Owner to stylist, each sees their part." },
  { id: "whatsapp", title: "WhatsApp", line: "Clients book and pay by tapping buttons." },
  { id: "menu", title: "Menu", line: "Every service, timed and priced." },
];

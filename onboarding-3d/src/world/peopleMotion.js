// Poses and motion for the blocky figures (peopleKit.js). Everything is procedural, with no animation files: a pose is
// a rotation per bone (radians, person space) plus an offset for the hips.
//
// Signs in person space (Y up, facing +Z, the person's left = +X):
//   a leg or arm swings FORWARD with a negative x rotation; a knee bends (shin back) with a positive x rotation;
//   an elbow bends (forearm forward and up) with a negative x rotation; arms move OUT to the side with +z (left)
//   and -z (right); the head nods DOWN with +x and turns with y; the spine leans BACK with -x.
// Rotations apply z first, then y, then x (three.js Euler "XYZ").
import { bodyOf } from "./peopleKit.js";

/** The hand tilt the cup is built for (models/people.mjs HOLD.cup lies along +z): the cup stands upright at it. */
export const HOLD_X = -1.55;
const TAU = Math.PI * 2;
const WALK = { speed: 1.1, stride: 0.62 };   // m/s; one step's length (metres, at 1.70 m tall)

/** How high the hips sit on a seat: the thigh's underside rests on the seat top. */
export const seatDrop = (body, seat) => seat + body.uleg.d / 2 - body.joints.uleg_l[1];

/** A gentle seeded wobble so nobody moves in step with anybody else. */
const wob = (t, period, seed) => Math.sin((TAU * t) / period + seed * 2.39);

/**
 * The pose of person p at time t (seconds). `still` (reduced motion, or a still picture taken at a fixed time)
 * gives the same base pose with no movement. Returns { rot: { bone: [x, y, z] }, hips: [dx, dy, dz] }.
 * activity: desk (typing ↔ talking) · consult · file · talk · sit · chat · relax · rest · walk* · idle (the lineups)
 */
export function poseOf(p, t, { still = false, posture, walking = false, activity, body: known } = {}) {
  const body = known ?? bodyOf(p);
  const seed = Number(p.id.slice(1));
  const T = still ? 0 : t;
  const rot = {};
  const r = (bone, x = 0, y = 0, z = 0) => {
    const v = rot[bone] ?? (rot[bone] = [0, 0, 0]);
    v[0] += x; v[1] += y; v[2] += z;
  };
  const hips = [0, 0, 0];
  const kind = posture ?? p.pose;

  // ---- base posture ----
  if (kind.startsWith("sit")) {
    const seat = p.seat ?? 0.46;
    hips[1] = seatDrop(body, seat);
    const legs = { sitChair: [-1.57, 1.3], sitStool: [-1.5, 1.42], sitLounge: [-1.78, 1.55], sitBackwash: [-1.75, 0.65] }[kind] ?? [-1.57, 1.45];
    for (const s of ["l", "r"]) { r(`uleg_${s}`, legs[0]); r(`lleg_${s}`, legs[1]); r(`foot_${s}`, -0.1); }
    r("uleg_l", 0, 0, 0.04); r("uleg_r", 0, 0, -0.04);
    if (kind === "sitLounge") { r("spine", -0.2); r("head", 0.12); }
    if (kind === "sitBackwash") { r("spine", -0.42); r("head", -0.3); }   // reclined into the chair, head back toward the basin
    if (kind === "sitStool") { r("spine", 0.12); r("head", 0.16); }
    // hands on the lap (the stool people reach the table instead, below)
    if (kind !== "sitStool") for (const s of ["l", "r"]) {
      const lean = kind === "sitBackwash" ? 0.42 : 0;   // the arms make up for the recline
      r(`uarm_${s}`, -0.32 + lean, 0, s === "l" ? 0.06 : -0.06); r(`larm_${s}`, -1.05);
    }
  } else if (!walking && kind !== "walk") {
    r("uarm_l", 0, 0, 0.05); r("uarm_r", 0, 0, -0.05); r("larm_l", -0.08); r("larm_r", -0.08);
  }

  // ---- walking: legs and arms swing in opposition, the body bobs twice a step ----
  if (walking || kind === "walk") {
    const freq = WALK.speed / (2 * WALK.stride * body.s);   // full cycles per second
    const ph = TAU * freq * T + seed;
    const A = 0.42, swing = Math.sin(ph), c = Math.cos(ph);
    r("uleg_l", -A * swing); r("uleg_r", A * swing);
    r("lleg_l", 0.08 + 0.75 * Math.max(0, c) ** 1.4); r("lleg_r", 0.08 + 0.75 * Math.max(0, -c) ** 1.4);
    r("foot_l", -0.15 * Math.max(0, -c)); r("foot_r", -0.15 * Math.max(0, c));
    const armL = p.look.hold === "tablet" ? 0.04 : 0.34, armR = p.look.hold === "tote" ? 0.16 : 0.34;
    r("uarm_l", armL * swing, 0, 0.05); r("uarm_r", -armR * swing, 0, -0.05);
    r("larm_l", -0.2 - 0.12 * Math.max(0, -swing) * (armL > 0.1 ? 1 : 0)); r("larm_r", -0.2 - 0.12 * Math.max(0, swing));
    r("hips", 0, 0.07 * swing); r("spine", 0.03, -0.1 * swing);
    hips[1] += -0.018 * Math.cos(2 * ph) * body.s;
  }

  // ---- what they are doing ----
  const a = activity ?? p.activity;
  if (a === "desk") {
    // typing at the counter, now and then looking up to talk
    const talk = still ? 0 : Math.max(0, wob(T, 14, seed)) ** 2;
    for (const s of ["l", "r"]) { r(`uarm_${s}`, -0.42 + 0.3 * talk, 0, s === "l" ? 0.06 : -0.06); r(`larm_${s}`, -1.05 + 0.6 * talk); }
    r("hand_l", 0.08 * wob(T, 0.31, seed) * (1 - talk)); r("hand_r", 0.08 * wob(T, 0.27, seed + 1) * (1 - talk));
    r("head", 0.22 * (1 - talk) - 0.04 * talk, 0.18 * talk * wob(T, 5, seed));
  } else if (a === "consult") {
    // behind the chair: one hand on the chair back, talking to the client through the mirror
    r("uarm_r", -0.55, 0, 0.1); r("larm_r", -0.75);
    const g = still ? 0 : Math.max(0, wob(T, 6.5, seed)) ** 2;
    r("uarm_l", -0.25 * g, 0, 0.05); r("larm_l", -0.9 * g - 0.1);
    r("head", 0.1 + 0.05 * wob(T, 1.4, seed) * g, 0.15 * wob(T, 8, seed));
  } else if (a === "file") {
    for (const s of ["l", "r"]) { r(`uarm_${s}`, -0.7, 0, s === "l" ? 0.12 : -0.12); r(`larm_${s}`, -0.75); }
    r("larm_r", 0.1 * wob(T, 0.6, seed));
  } else if (a === "talk") {
    const g = still ? 0.4 : 0.5 + 0.5 * wob(T, 3.2, seed);
    r("uarm_r", -0.3 * g, 0, -0.08); r("larm_r", -1.0 * g);
    r("head", 0.04 * wob(T, 1.1, seed), 0.1 * wob(T, 7, seed));
    r("spine", 0.02 * wob(T, 2.3, seed));
  } else if (a === "chat") {
    r("head", 0.05 * wob(T, 1.3, seed), 0.2 * wob(T, 9, seed));
    r("larm_l", -0.25 * Math.max(0, wob(T, 4, seed)));
  } else if (a === "relax") {
    // the cup stays upright: the forearm makes up whatever the shoulder and the lean back take
    const ua = -0.35;
    r("uarm_r", ua - (rot.uarm_r?.[0] ?? 0), 0, 0);
    rot.larm_r = [HOLD_X - ua - (rot.spine?.[0] ?? 0), 0, 0];
    r("head", 0.03 * wob(T, 6, seed), 0.12 * wob(T, 11, seed));
  } else if (a === "browse") {
    // at the product wall: looking along the shelves, a hand up to one
    r("head", 0.12, 0.25 * wob(T, 3.5, seed));
    r("uarm_r", -0.75, 0, -0.1); r("larm_r", -0.7);
  } else if (a === "look") {
    r("head", -0.03, 0.45 * wob(T, 4.5, seed));
  } else if (a === "sit" || a === "rest") {
    r("head", 0, 0.1 * wob(T, 10, seed));
  }
  if (p.look.hold === "cup" && a !== "relax") {
    const ua = -0.35;
    rot.uarm_r = [ua, 0, -0.05];
    rot.larm_r = [HOLD_X - ua - (rot.spine?.[0] ?? 0), 0, 0];
  }

  // ---- everyone breathes ----
  r("spine", 0.012 * wob(T, 4.2, seed));
  return { rot, hips };
}

/** a blended between pose a (w = 0) and pose b (w = 1), bone by bone. */
export function mixPose(a, b, w) {
  if (w <= 0) return a;
  if (w >= 1) return b;
  const rot = {};
  for (const k of new Set([...Object.keys(a.rot), ...Object.keys(b.rot)])) {
    const x = a.rot[k] ?? [0, 0, 0], y = b.rot[k] ?? [0, 0, 0];
    rot[k] = [x[0] + (y[0] - x[0]) * w, x[1] + (y[1] - x[1]) * w, x[2] + (y[2] - x[2]) * w];
  }
  return { rot, hips: a.hips.map((v, i) => v + (b.hips[i] - v) * w) };
}

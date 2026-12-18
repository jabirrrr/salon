// The people of the salon: one blocky toy-figure body kit and the cast. Plain JavaScript with no three.js, shared by
//   models/people.mjs        (Node: writes the Sculta script that builds every figure → public/models/people.glb)
//   src/world/People.jsx     (the page: merges each figure into one skinned mesh and poses it)
//
// Person space (three.js, metres): Y up, the person faces +Z, their LEFT hand is +X, feet on y = 0.
// Every figure is built standing in its bind pose (arms down), then rigid pieces follow 15 bones.
// The style is our own blocky toy figure: rounded-box head with a simple face, box body, rigid limbs that bend at the
// shoulders, elbows, hips and knees. No character, face or branding from any game.

/** The 15 bones, parents first. */
export const BONES = [
  { name: "hips", parent: null },
  { name: "spine", parent: "hips" },
  { name: "head", parent: "spine" },
  { name: "uarm_l", parent: "spine" }, { name: "larm_l", parent: "uarm_l" }, { name: "hand_l", parent: "larm_l" },
  { name: "uarm_r", parent: "spine" }, { name: "larm_r", parent: "uarm_r" }, { name: "hand_r", parent: "larm_r" },
  { name: "uleg_l", parent: "hips" }, { name: "lleg_l", parent: "uleg_l" }, { name: "foot_l", parent: "lleg_l" },
  { name: "uleg_r", parent: "hips" }, { name: "lleg_r", parent: "uleg_r" }, { name: "foot_r", parent: "lleg_r" },
];
export const BONE_INDEX = Object.fromEntries(BONES.map((b, i) => [b.name, i]));

/**
 * Body measurements for a person, at their height and build. Base sizes are for a 1.70 m figure; heights scale
 * everything, `build` widens (0.94 slim · 1 regular · 1.08 broad). Women: narrower shoulders, wider hips.
 * Ranges are [bottom, top] in y. The seat maths: hip joint 0.855 × s; thigh half-thickness 0.075 × s.
 */
export function bodyOf(p) {
  const s = p.height / 1.7;
  const w = s * (p.build ?? 1);
  const W = p.sex === "w";
  const ut = { w: (W ? 0.37 : 0.43) * w, d: 0.22 * w, y: [1.02 * s, 1.42 * s] };
  const lt = { w: (W ? 0.34 : 0.32) * w, d: 0.2 * w, y: [0.8 * s, 1.05 * s] };
  const armW = (W ? 0.1 : 0.11) * w;
  const ax = ut.w / 2 + armW / 2 + 0.004 * s;
  const hipX = (W ? 0.082 : 0.079) * w;
  // a toy's big head: 0.275 of 1.70 m (16 %); fs scales the face features with it
  const head = { w: 0.26 * s, h: 0.275 * s, d: 0.25 * s, y: [p.height - 0.275 * s, p.height], fs: s * 1.1 };
  head.cy = (head.y[0] + head.y[1]) / 2;
  head.front = head.d / 2;
  head.back = -head.d / 2;
  return {
    s, w, W, ut, lt, ax, hipX, head,
    neck: { r: 0.052 * s, y: [1.37 * s, 1.45 * s] },
    uarm: { w: armW, d: 0.115 * w, y: [1.1 * s, 1.41 * s] },
    larm: { w: armW * 0.93, d: 0.105 * w, y: [0.87 * s, 1.13 * s] },
    hand: { w: 0.072 * w, d: 0.088 * w, h: 0.13 * s, y: [0.755 * s, 0.885 * s] },
    uleg: { w: 0.148 * w, d: 0.158 * w, y: [0.45 * s, 0.88 * s] },
    lleg: { w: 0.132 * w, d: 0.138 * w, y: [0.06 * s, 0.49 * s] },
    foot: { w: 0.118 * w, h: 0.078 * s, z: [-0.075 * w, 0.19 * w] },
    // joints in the bind pose
    joints: {
      hips: [0, 0.93 * s, 0], spine: [0, 1.04 * s, 0], head: [0, 1.41 * s, 0],
      uarm_l: [ax, 1.355 * s, 0], larm_l: [ax, 1.115 * s, 0], hand_l: [ax, 0.88 * s, 0],
      uarm_r: [-ax, 1.355 * s, 0], larm_r: [-ax, 1.115 * s, 0], hand_r: [-ax, 0.88 * s, 0],
      uleg_l: [hipX, 0.855 * s, 0], lleg_l: [hipX, 0.47 * s, 0], foot_l: [hipX, 0.07 * s, 0],
      uleg_r: [-hipX, 0.855 * s, 0], lleg_r: [-hipX, 0.47 * s, 0], foot_r: [-hipX, 0.07 * s, 0],
    },
  };
}

// ---------- colours (display sRGB, 0..1) ----------
export const SKIN = {
  s1: [0.96, 0.83, 0.72], s2: [0.9, 0.74, 0.6], s3: [0.78, 0.58, 0.42], s4: [0.6, 0.42, 0.29], s5: [0.4, 0.27, 0.19],
};
export const HAIR = {
  black: [0.08, 0.065, 0.06], darkbrown: [0.25, 0.16, 0.1], auburn: [0.5, 0.24, 0.13], blonde: [0.8, 0.64, 0.4],
  silver: [0.76, 0.76, 0.74], chestnut: [0.4, 0.23, 0.13], brown: [0.33, 0.22, 0.15],
};
export const CLOTH = {
  espresso: [0.235, 0.165, 0.125], espressoLight: [0.31, 0.22, 0.165], cognac: [0.61, 0.37, 0.22], cognacDark: [0.5, 0.29, 0.17],
  brass: [0.78, 0.64, 0.38], black: [0.1, 0.095, 0.09], sole: [0.07, 0.065, 0.06],
  camel: [0.71, 0.52, 0.34], camelDark: [0.6, 0.42, 0.27], cream: [0.95, 0.92, 0.85], gold: [0.85, 0.68, 0.36],
  charcoal: [0.22, 0.225, 0.24], charcoalDark: [0.15, 0.155, 0.17], white: [0.95, 0.95, 0.94], horn: [0.1, 0.085, 0.075],
  oxford: [0.34, 0.2, 0.12], cape: [0.93, 0.9, 0.84], shirtBlue: [0.62, 0.72, 0.82], navyChino: [0.2, 0.24, 0.32],
  trainer: [0.94, 0.93, 0.9], gum: [0.7, 0.52, 0.32], plum: [0.45, 0.25, 0.33], mustard: [0.8, 0.62, 0.3], tan: [0.62, 0.45, 0.3],
  sage: [0.6, 0.66, 0.55], sageDark: [0.5, 0.56, 0.46], jeans: [0.3, 0.4, 0.56], navy: [0.17, 0.22, 0.33], navyDark: [0.13, 0.17, 0.26],
  joggers: [0.55, 0.55, 0.56], towel: [0.96, 0.95, 0.93], blush: [0.86, 0.66, 0.62], blushLight: [0.92, 0.76, 0.72],
  terracotta: [0.69, 0.35, 0.23], terracottaDark: [0.58, 0.28, 0.18], belt: [0.25, 0.16, 0.1], umber: [0.25, 0.18, 0.14],
  denim: [0.36, 0.47, 0.62], denimDark: [0.29, 0.39, 0.53], khaki: [0.73, 0.64, 0.49], tote: [0.88, 0.82, 0.7],
  scarf: [0.72, 0.38, 0.26], graphite: [0.12, 0.12, 0.13], ceramic: [0.96, 0.95, 0.93], coffee: [0.3, 0.18, 0.1],
  ink: [0.1, 0.08, 0.07], glint: [1, 1, 1], cheek: [0.93, 0.55, 0.5], tongue: [0.78, 0.36, 0.36],
};

/**
 * The cast. `look` drives the Sculta build (models/people.mjs); the rest places and animates them (People.jsx).
 * at: design metres (X to your right as you walk in, Z into the salon) · face: design degrees (0 = into the salon,
 * 90 = toward the right wall and the mirrors, 180 = toward the door) · seat: top of the seat in metres.
 * phone: shown on phones too (5 people, nobody walks).
 * route: the walkers' loops (routes.js). They keep 1.5 m from every resting camera, 0.8 m from the camera's moves,
 * and clear of the furniture and of each other (tools/check-paths.mjs). With reduced motion they stand at their first stop.
 */
export const CAST = [
  { id: "p01", role: "Receptionist", staff: true, sex: "w", height: 1.68, build: 1, skin: "s5",
    look: { outfit: "uniform", hair: "bunHigh", hairColor: "black", eyes: "lash", brows: "soft", mouth: "smile" },
    at: [-1.8, 0, 5.78], face: 180, pose: "stand", activity: "desk", phone: true },
  { id: "p02", role: "Stylist", staff: true, sex: "w", height: 1.66, build: 0.94, skin: "s1",
    look: { outfit: "uniform", hair: "ponytailHigh", hairColor: "auburn", eyes: "oval", brows: "raised", mouth: "grin", blush: true },
    at: [2.88, 0, 9.65], face: 80, pose: "stand", activity: "consult", phone: true },
  { id: "p03", role: "Stylist", staff: true, sex: "m", height: 1.82, build: 1.08, skin: "s4",
    look: { outfit: "uniform", hair: "crop", hairColor: "black", beard: true, eyes: "dot", brows: "flat", mouth: "smile", hold: "comb" },
    at: [2.88, 0, 11.45], face: 95, pose: "stand", activity: "consult" },
  { id: "p04", role: "Nail technician", staff: true, sex: "w", height: 1.62, build: 0.94, skin: "s2",
    look: { outfit: "uniform", hair: "bob", hairColor: "black", eyes: "dot", brows: "soft", mouth: "calm", blush: true },
    at: [0.45, 0, 13.9], face: 90, pose: "sitStool", seat: 0.46, activity: "file" },
  { id: "p05", role: "Manager", lead: true, sex: "w", height: 1.72, build: 1, skin: "s3",
    look: { outfit: "manager", hair: "waves", hairColor: "darkbrown", eyes: "lash", brows: "raised", mouth: "smile", hold: "tablet" },
    at: [-0.75, 0, 7.15], face: -142, pose: "walk", activity: "walkManager",
    // out and back from the end of the desk: talks to the receptionist, walks a few steps, looks over the stations
    route: { speed: 0.85, points: [[-0.75, 7.15], [-0.6, 8.1], [-0.7, 9.0], [-0.9, 8.1]],
      stops: [{ at: 0, hold: 5, face: -142, act: "talk" }, { at: 2, hold: 4, face: 80, act: "talk" }] } },
  { id: "p06", role: "Owner", lead: true, sex: "m", height: 1.8, build: 1, skin: "s1",
    look: { outfit: "owner", hair: "sidePart", hairColor: "silver", glasses: true, eyes: "dot", brows: "flat", mouth: "grin" },
    at: [3.25, 0, 5.15], face: -160, pose: "stand", activity: "talk", phone: true },
  { id: "p07", role: "Client", sex: "m", height: 1.76, build: 1, skin: "s3",
    look: { outfit: "capeShirt", hair: "curls", hairColor: "black", eyes: "oval", brows: "soft", mouth: "smile" },
    at: [3.32, 0, 9.3], face: 90, pose: "sitChair", seat: 0.585, activity: "sit", phone: true },
  { id: "p08", role: "Client", sex: "w", height: 1.7, build: 1, skin: "s5",
    look: { outfit: "capePlum", hair: "braids", hairColor: "black", eyes: "lash", brows: "raised", mouth: "laugh" },
    at: [3.32, 0, 11.1], face: 90, pose: "sitChair", seat: 0.585, activity: "chat" },
  { id: "p09", role: "Client", sex: "w", height: 1.64, build: 1, skin: "s1",
    look: { outfit: "knit", hair: "bunLow", hairColor: "blonde", eyes: "happy", brows: "soft", mouth: "smile", blush: true, hold: "cup" },
    at: [2.08, 0, 4.36], face: 200, pose: "sitLounge", seat: 0.36, activity: "relax", phone: true },
  { id: "p10", role: "Client", sex: "m", height: 1.78, build: 1.08, skin: "s2",
    look: { outfit: "hoodie", hair: "buzz", hairColor: "brown", eyes: "closed", brows: "flat", mouth: "calm" },
    at: [-3.0, 0, 14.6], face: 180, pose: "sitBackwash", seat: 0.55, activity: "rest" },
  { id: "p11", role: "Client", sex: "w", height: 1.66, build: 1, skin: "s4",
    look: { outfit: "blouse", hair: "ponytailLow", hairColor: "black", eyes: "oval", brows: "soft", mouth: "smile", blush: true },
    at: [1.55, 0, 13.9], face: -90, pose: "sitStool", seat: 0.46, activity: "sit" },
  { id: "p12", role: "Client", sex: "w", height: 1.7, build: 0.94, skin: "s2",
    look: { outfit: "jacketWoman", hair: "shoulder", hairColor: "chestnut", eyes: "dot", brows: "raised", mouth: "smile", hold: "tote" },
    at: [-2.15, 0, 8.0], face: 0, pose: "walk", activity: "walkA",
    // the left side: up the aisle, round the back, along the product wall (stops to look at the shelves)
    route: { speed: 1.0, points: [[-2.15, 8.0], [-2.15, 10.4], [-2.45, 12.5], [-2.95, 13.15], [-3.3, 12.2], [-3.35, 10.2], [-3.0, 8.3]],
      stops: [{ at: 5, hold: 4.5, face: -90, act: "browse" }, { at: 4, hold: 2.5, face: 160, act: "look" }] } },
  { id: "p13", role: "Client", sex: "m", height: 1.84, build: 0.94, skin: "s5",
    look: { outfit: "denim", hair: "twists", hairColor: "black", eyes: "oval", brows: "flat", mouth: "grin" },
    at: [2.25, 0, 11.95], face: 90, pose: "walk", activity: "walkB",
    // up and down the right side of the back: from the last station to the treatment bed and back. Kept off the
    // middle of the Ready view, where the title sits (check-paths.mjs)
    route: { speed: 1.0, points: [[2.25, 11.95], [2.4, 13.05], [2.3, 14.15], [2.1, 13.05]],
      stops: [{ at: 0, hold: 3.5, face: 90, act: "look" }, { at: 2, hold: 3, face: 110, act: "look" }] } },
];

/** Where each figure stands in the build's lineup (two rows: staff and leaders, then clients). The page subtracts it. */
export function lineupOffset(i) {
  const row = i < 6 ? 0 : 1;
  const col = row === 0 ? i : i - 6;
  const n = row === 0 ? 6 : 7;
  return [(col - (n - 1) / 2) * 0.8, row === 0 ? 2.15 : 0, 0];
}

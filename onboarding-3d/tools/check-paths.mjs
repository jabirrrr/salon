// Checks the walkers' routes (src/world/peopleKit.js `route`, src/world/routes.js) before anyone sees them:
//   1. at least 1.5 m from every resting camera (CAMERAS), and never within 3 m straight in front of one (inside its
//      side-to-side view, plus 8°): nobody walks across a scene's view up close
//   2. at least 0.8 m from the camera's moves (the scroll entry and M1–M4; Back retraces them)
//   3. clear of the furniture, the walls and the people who stay put (a 0.3 m body around the path)
//   4. never closer than 0.7 m to another walker, over ten minutes of walking
//   5. never stopping behind the Ready title (the finale's centred text: ±20° of the C5 view's centre, within 8 m), and
//      passing behind it less than 15 % of the time
//   node tools/check-paths.mjs
import { CAMERAS } from "../src/world/cameras.js";
import { CAST } from "../src/world/peopleKit.js";
import { makeRoute } from "../src/world/routes.js";

const BODY = 0.3;
const design = (c) => {   // CAMERAS hold three.js positions: X mirrored
  const half = Math.atan(Math.tan(((c.fov / 2) * Math.PI) / 180) * 1.6) + (8 * Math.PI) / 180;   // half the 16:10 view, plus 8°
  return { id: c.id, x: -c.pos[0], z: c.pos[2], dir: Math.atan2(c.look[2] - c.pos[2], -c.look[0] + c.pos[0]), half };
};
const inView = (c, x, z) => {
  const d = Math.hypot(x - c.x, z - c.z);
  const off = Math.abs(((Math.atan2(z - c.z, x - c.x) - c.dir + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
  return { d, inside: off < c.half };
};
const cams = CAMERAS.map(design);
const cam = (id) => cams.find((c) => c.id === id);
const MOVES = [["c0", "c1"], ["c1", "c2"], ["c2", "c3"], ["c3", "c4"], ["c4", "c5"]];

// the floor plan (design metres): circles { x, z, r } and boxes { x0, x1, z0, z1 }
const circle = (x, z, r, what) => ({ x, z, r, what });
const box = (x0, x1, z0, z1, what) => ({ x0, x1, z0, z1, what });
const OBSTACLES = [
  // the reception desk: a curved counter around (-1.8, 6.5), facing the door, and the receptionist behind it
  ...Array.from({ length: 24 }, (_, i) => { const a = ((22 + (136 * i) / 23) * Math.PI) / 180; return circle(-1.8 + 1.29 * Math.cos(a), 6.5 - 1.29 * Math.sin(a), 0.36, "reception desk"); }),
  circle(-1.8, 5.78, 0.3, "receptionist"),
  box(-4.5, -4.05, 9.5, 13.5, "product wall"),
  circle(-3.9, 3.25, 0.25, "fern planter"), circle(3.95, 6.0, 0.32, "calathea planter"), circle(-3.95, 15.15, 0.25, "anthurium planter"),
  ...[7.5, 9.3, 11.1, 12.9].map((z) => circle(3.45, z, 0.36, `styling chair at Z ${z}`)),
  circle(2.88, 9.65, 0.3, "stylist (station 2)"), circle(2.88, 11.45, 0.3, "stylist (station 3)"),
  circle(3.95, 8.4, 0.3, "trolley"),
  circle(2.1, 4.3, 0.45, "lounge chair"), circle(3.4, 4.3, 0.45, "lounge chair"), circle(2.75, 3.75, 0.27, "lounge table"), circle(3.25, 5.15, 0.3, "owner"),
  box(-3.32, -2.68, 13.72, 15.9, "backwash chair (left)"), box(-1.92, -1.28, 13.72, 15.9, "backwash chair (right)"),
  circle(1.0, 13.9, 0.4, "manicure table"), circle(0.45, 13.9, 0.24, "nail technician's stool"), circle(1.55, 13.9, 0.24, "client's stool"),
  box(1.75, 3.65, 14.55, 15.25, "treatment bed"),
];
const WALLS = { x: 4.5 - 0.02, back: 16 - 0.1, archZ: [2.3, 2.7], archHalf: 2.4 };

function clearance(x, z) {
  let worst = { d: Infinity, what: "" };
  for (const o of OBSTACLES) {
    const d = o.r != null
      ? Math.hypot(x - o.x, z - o.z) - o.r
      : Math.hypot(Math.max(o.x0 - x, 0, x - o.x1), Math.max(o.z0 - z, 0, z - o.z1));
    if (d < worst.d) worst = { d, what: o.what };
  }
  const wall = Math.min(WALLS.x - Math.abs(x), WALLS.back - z);
  if (wall < worst.d) worst = { d: wall, what: "a wall" };
  if (z > WALLS.archZ[0] - BODY && z < WALLS.archZ[1] + BODY && Math.abs(x) > WALLS.archHalf - BODY) worst = { d: 0, what: "the arch wall" };
  return worst;
}
const segDist = (px, pz, a, b) => {
  const vx = b.x - a.x, vz = b.z - a.z, L = vx * vx + vz * vz;
  const k = L ? Math.max(0, Math.min(1, ((px - a.x) * vx + (pz - a.z) * vz) / L)) : 0;
  return Math.hypot(px - (a.x + k * vx), pz - (a.z + k * vz));
};

let failed = 0;
const report = (ok, line) => { console.log(`${ok ? "PASS" : "FAIL"}  ${line}`); if (!ok) failed += 1; };
const walkers = CAST.filter((p) => p.route).map((p) => ({ p, route: makeRoute(p.route) }));

for (const { p, route } of walkers) {
  const pts = [];
  for (let s = 0; s < route.length; s += 0.02) { const [x, z] = route.point(s); pts.push({ x, z }); }
  const camMin = cams.map((c) => ({ c, d: Math.min(...pts.map((q) => Math.hypot(q.x - c.x, q.z - c.z))) })).sort((a, b) => a.d - b.d)[0];
  const moveMin = MOVES.map(([a, b]) => ({ m: `${a}→${b}`, d: Math.min(...pts.map((q) => segDist(q.x, q.z, cam(a), cam(b)))) })).sort((a, b) => a.d - b.d)[0];
  let clear = { d: Infinity };
  for (const q of pts) { const c = clearance(q.x, q.z); if (c.d < clear.d) clear = { ...c, at: q }; }
  const label = `${p.id} ${p.role} (${route.length.toFixed(1)} m loop, ${route.lap.toFixed(1)} s a lap)`;
  report(camMin.d >= 1.5, `${label}: ${camMin.d.toFixed(2)} m from the nearest resting camera (${camMin.c.id})`);
  let front = { d: Infinity };
  for (const c of cams) for (const q of pts) { const v = inView(c, q.x, q.z); if (v.inside && v.d < front.d) front = { d: v.d, c: c.id, q }; }
  report(front.d >= 3, `${label}: nearest in front of a lens ${front.d === Infinity ? "never" : `${front.d.toFixed(2)} m (${front.c}, at ${front.q.x.toFixed(2)}, ${front.q.z.toFixed(2)})`}`);
  report(moveMin.d >= 0.8, `${label}: ${moveMin.d.toFixed(2)} m from the nearest camera move (${moveMin.m})`);
  report(clear.d >= BODY, `${label}: ${clear.d.toFixed(2)} m of room at the tightest point (${clear.what}, at ${clear.at.x.toFixed(2)}, ${clear.at.z.toFixed(2)})`);
}

// the Ready title: the middle of the C5 view
const c5 = cam("c5");
const behindTitle = (x, z) => {
  const d = Math.hypot(x - c5.x, z - c5.z);
  const off = Math.abs(((Math.atan2(z - c5.z, x - c5.x) - c5.dir + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
  return d < 8 && off < (20 * Math.PI) / 180;
};
for (const { p, route } of walkers) {
  let n = 0, inside = 0, stopsInside = 0;
  for (let t = 0; t < route.lap; t += 0.05) {
    const r = route.sample(t);
    n += 1;
    if (behindTitle(r.x, r.z)) { inside += 1; if (r.w === 0) stopsInside += 1; }
  }
  report(stopsInside === 0 && inside / n < 0.15, `${p.id} ${p.role}: behind the Ready title ${Math.round((100 * inside) / n)} % of the time${stopsInside ? ", and stops there" : ""}`);
}

let close = { d: Infinity };
for (let t = 0; t < 600; t += 0.05) {
  const pos = walkers.map(({ p, route }) => ({ id: p.id, ...route.sample(t) }));
  for (let i = 0; i < pos.length; i += 1) for (let j = i + 1; j < pos.length; j += 1) {
    const d = Math.hypot(pos[i].x - pos[j].x, pos[i].z - pos[j].z);
    if (d < close.d) close = { d, a: pos[i].id, b: pos[j].id, t };
  }
}
report(close.d >= 0.7, `walkers never bump: closest ${close.d.toFixed(2)} m (${close.a} and ${close.b}, at ${close.t.toFixed(1)} s)`);
console.log(`\n${failed ? `${failed} failed` : "all clear"}`);
process.exitCode = failed ? 1 : 0;

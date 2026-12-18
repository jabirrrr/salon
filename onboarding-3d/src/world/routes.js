// Walking routes for the people who move (peopleKit.js `route`): a closed Catmull-Rom loop through design points
// (metres, X/Z), walked at an even pace with smooth starts and stops, pausing at its stops to browse, look or talk.
// Pure maths (no three.js): People.jsx samples it every frame, tools/check-paths.mjs checks it against the cameras,
// the furniture and the other walkers.
//
// def = { points: [[x, z], …], speed (m/s), stops: [{ at: point index, hold: seconds, face: design degrees, act }] }
// sample(t) → { x, z, heading (design degrees: 0 = into the salon, 90 = toward the right wall), w (0 standing … 1
// walking at full pace), act (what they do while stopped) }

const cr = (p0, p1, p2, p3, t) => {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
};
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const lerpAngle = (a, b, k) => a + ((((b - a) % 360) + 540) % 360 - 180) * k;
const ACCEL = 0.45;    // seconds to get up to pace, and to slow to a stop
const TURN = 0.7;      // seconds to turn toward what they stop for, and back to the path
const PER = 64;        // arc-length samples per span

export function makeRoute({ points, speed = 1.1, stops = [] }) {
  const n = points.length;
  const at = (u) => {
    const f = Math.floor(u), i = ((f % n) + n) % n, t = u - f;
    const P = (k) => points[(i + k + n) % n];
    return [cr(P(-1)[0], P(0)[0], P(1)[0], P(2)[0], t), cr(P(-1)[1], P(0)[1], P(1)[1], P(2)[1], t)];
  };
  // arc length along the loop
  const us = [0], ss = [0];
  let prev = at(0), length = 0;
  for (let k = 1; k <= n * PER; k += 1) {
    const u = k / PER, p = at(u);
    length += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    us.push(u); ss.push(length); prev = p;
  }
  const uOf = (s) => {
    const q = ((s % length) + length) % length;
    let lo = 0, hi = ss.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ss[mid] <= q) lo = mid; else hi = mid; }
    const k = (q - ss[lo]) / Math.max(1e-9, ss[hi] - ss[lo]);
    return us[lo] + (us[hi] - us[lo]) * k;
  };
  const point = (s) => at(uOf(s));
  const heading = (s) => {
    const a = point(s - 0.05), b = point(s + 0.05);
    return (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI;
  };

  // the timeline: hold at a stop, walk to the next one, hold, …
  const list = stops.map((st) => ({ ...st, s: ss[st.at * PER] })).sort((a, b) => a.s - b.s);
  const legs = [];
  let T = 0;
  if (!list.length) legs.push({ kind: "move", s0: 0, d: length, t0: 0, T: length / speed, ramp: false });
  list.forEach((st, k) => {
    const next = list[(k + 1) % list.length];
    legs.push({ kind: "hold", st, t0: T, T: st.hold });
    T += st.hold;
    const d = ((next.s - st.s + length) % length) || length;
    legs.push({ kind: "move", s0: st.s, d, t0: T, T: d / speed + ACCEL, ramp: true });
    T += d / speed + ACCEL;
  });
  const lap = list.length ? T : length / speed;

  function sample(t, still = false) {
    if (still) {
      const st = list[0];
      if (!st) { const p = point(0); return { x: p[0], z: p[1], heading: heading(0), w: 0, act: null }; }
      const p = point(st.s);
      return { x: p[0], z: p[1], heading: st.face ?? heading(st.s), w: 0, act: st.act ?? null };
    }
    const tt = ((t % lap) + lap) % lap;
    const leg = legs.find((l) => tt >= l.t0 && tt < l.t0 + l.T) ?? legs[legs.length - 1];
    const tau = tt - leg.t0;
    if (leg.kind === "hold") {
      const { st } = leg;
      const p = point(st.s), h = heading(st.s);
      const k = st.face == null ? 0 : smooth(0, TURN, tau) * (1 - smooth(leg.T - TURN, leg.T, tau));
      return { x: p[0], z: p[1], heading: lerpAngle(h, st.face ?? h, k), w: 0, act: st.act ?? null };
    }
    let s, v;
    if (!leg.ramp) { s = speed * tau; v = speed; } else {
      const vmax = leg.d / (leg.T - ACCEL);
      if (tau < ACCEL) { s = (0.5 * vmax * tau * tau) / ACCEL; v = (vmax * tau) / ACCEL; }
      else if (tau > leg.T - ACCEL) { const r = leg.T - tau; s = leg.d - (0.5 * vmax * r * r) / ACCEL; v = (vmax * r) / ACCEL; }
      else { s = 0.5 * vmax * ACCEL + vmax * (tau - ACCEL); v = vmax; }
    }
    const p = point(leg.s0 + s);
    return { x: p[0], z: p[1], heading: heading(leg.s0 + s), w: Math.min(1, v / speed), act: null };
  }

  return { length, lap, sample, point, heading };
}

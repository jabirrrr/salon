// The salon's people, as code: blocky toy figures built from the body kit in src/world/peopleKit.js. This file writes a
// Sculta-Pipe script; Sculta builds the watertight pieces and exports public/models/people.glb (tools/build-models.sh).
//
// Every piece is a part named  <person>__<bone>__<piece>  (e.g. p01__spine__apron_bib): the page merges each person's
// pieces into one skinned mesh and each piece follows its bone. People are built in a lineup (two rows, see
// lineupOffset) so Sculta's studio render doubles as the character sheet; the page subtracts the offset.
//
// Person space (three.js metres): Y up, facing +Z, their left hand is +X. Sculta is Z-up and its glTF export maps
// (x, y, z) → (x, z, -y), so a person-space point (x, y, z) is written as Sculta (x, -z, y), plus the lineup offset.
// Staff share one uniform macro (uniform below): espresso tunic, black trousers, cognac split-leg apron, brass badge.
import { mkdirSync, writeFileSync } from "node:fs";
import { BONES, CAST, CLOTH, HAIR, SKIN, bodyOf, lineupOffset } from "../src/world/peopleKit.js";

const OUT = new URL("./.build/people.sculta", import.meta.url);
const f = (n) => (Math.abs(n) < 1e-9 ? "0" : Number(n.toFixed(4)).toString());
const col = (c) => `(${c.map(f).join(", ")})`;

// ---------- materials: one definition per name ----------
const FINISH = { cognac: [0.45, 0], cognacDark: [0.5, 0], brass: [0.3, 0.9], gold: [0.28, 0.9], ink: [0.35, 0], glint: [0.2, 0],
  ceramic: [0.3, 0], graphite: [0.3, 0.2], sole: [0.7, 0], cape: [0.55, 0], horn: [0.4, 0], oxford: [0.45, 0], black: [0.6, 0],
  trainer: [0.6, 0], tan: [0.5, 0], tongue: [0.5, 0], coffee: [0.15, 0], denim: [0.9, 0], jeans: [0.9, 0], towel: [1, 0] };
const mClothes = (key) => {
  const [r, m] = FINISH[key] ?? [0.85, 0];
  return `mat("c_${key}", color=${col(CLOTH[key])}, roughness=${f(r)}, metallic=${f(m)})`;
};
const mSkin = (key) => `mat("skin_${key}", color=${col(SKIN[key])}, roughness=0.5, metallic=0)`;
const mHair = (key) => `mat("hair_${key}", color=${col(HAIR[key])}, roughness=0.62, metallic=0)`;

const L = [];
const used = new Set();

/** Builds one person. Every helper below takes person-space numbers. */
function buildPerson(p, i) {
  const [ox, oy] = lineupOffset(i);
  const B = bodyOf(p);
  const { s, w, ut, lt, ax, hipX, head: H } = B;
  const look = p.look;
  const SK = mSkin(p.skin);
  const HR = mHair(look.hairColor);

  // ---- geometry helpers (person space → Sculta) ----
  const P = (x, y, z) => `(${f(x + ox)}, ${f(-z)}, ${f(y + oy)})`;
  const mv = (x, y, z) => `move(${f(x + ox)}, ${f(-z)}, ${f(y + oy)})`;
  const boxR = (x0, x1, y0, y1, z0, z1, r = 0, segs = 2) => {
    const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
    let e = `box(${f(sx)}, ${f(sz)}, ${f(sy)}, at=${P((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)})`;
    const rr = Math.min(r, 0.45 * Math.min(sx, sy, sz));
    if (rr > 0.0015) e += ` | bevel(all, ${f(rr)}, segs=${segs})`;
    return e;
  };
  const ell = (rx, ry, rz, x, y, z, segs = 10) => `sphere(1, segs=${segs}, rings=${Math.max(5, Math.round(segs * 0.6))}) | scale(${f(rx)}, ${f(rz)}, ${f(ry)}) | ${mv(x, y, z)}`;
  const ball = (r, x, y, z, segs = 12) => ell(r, r, r, x, y, z, segs);
  /** a flat shape in the face plane (u right, v up), t thick toward +z, its origin moved to (x, y, z) */
  const flat = (poly, t, x, y, z) => `extrude2d([${poly.map(([u, v]) => `(${f(u)}, ${f(v)})`).join(", ")}], 0, ${f(t)}) | rot(90, 0, 0) | ${mv(x, y, z)}`;
  const mirrorU = (poly) => poly.map(([u, v]) => [-u, v]).reverse();
  const tube = (pts, r) => `tube([${pts.map(([x, y, z]) => P(x, y, z)).join(", ")}], r=${f(r)})`;

  const piece = (bone, name, expr, material) => {
    if (!BONES.some((b) => b.name === bone)) throw new Error(`${p.id}: no bone ${bone}`);
    const id = `${p.id}__${bone}__${name}`;
    if (used.has(id)) throw new Error(`duplicate ${id}`);
    used.add(id);
    L.push(`${id} = ${Array.isArray(expr) ? `[${expr.join(", ")}]` : expr}\n  | ${material}`);
  };
  const both = (fn) => { fn("l", 1); fn("r", -1); };

  const O = OUTFITS[look.outfit];
  L.push(`\n# ---------- ${p.id} · ${p.role} (${p.sex === "w" ? "woman" : "man"}, ${p.height} m, ${look.outfit}) ----------`);

  // ---- torso and neck ----
  piece("hips", "body", boxR(-lt.w / 2, lt.w / 2, lt.y[0], lt.y[1], -lt.d / 2, lt.d / 2, 0.03 * s), mClothes(O.hips));
  piece("spine", "body", boxR(-ut.w / 2, ut.w / 2, ut.y[0], ut.y[1], -ut.d / 2, ut.d / 2, 0.035 * s), mClothes(O.top));
  piece("head", "neck", `cyl(${f(B.neck.r)}, ${f(B.neck.y[1] - B.neck.y[0])}, segs=16, at=${P(0, (B.neck.y[0] + B.neck.y[1]) / 2, 0)})`, SK);

  // ---- arms: sleeve long / 3q (to mid-forearm) / short (to mid-upper-arm) ----
  both((side, sx) => {
    const x = sx * ax;
    const a = B.uarm, la = B.larm, h = B.hand;
    if (O.sleeve === "short") {
      piece(`uarm_${side}`, "arm", boxR(x - a.w / 2, x + a.w / 2, a.y[0], a.y[1], -a.d / 2, a.d / 2, 0.025 * s), SK);
      piece(`uarm_${side}`, "sleeve", boxR(x - a.w / 2 - 0.006, x + a.w / 2 + 0.006, a.y[1] - 0.45 * (a.y[1] - a.y[0]), a.y[1] + 0.004, -a.d / 2 - 0.006, a.d / 2 + 0.006, 0.025 * s), mClothes(O.sleeveColor ?? O.top));
    } else {
      piece(`uarm_${side}`, "sleeve", boxR(x - a.w / 2, x + a.w / 2, a.y[0], a.y[1], -a.d / 2, a.d / 2, 0.025 * s), mClothes(O.sleeveColor ?? O.top));
    }
    if (O.sleeve === "long") {
      piece(`larm_${side}`, "sleeve", boxR(x - la.w / 2, x + la.w / 2, la.y[0], la.y[1], -la.d / 2, la.d / 2, 0.022 * s), mClothes(O.sleeveColor ?? O.top));
    } else {
      piece(`larm_${side}`, "arm", boxR(x - la.w / 2, x + la.w / 2, la.y[0], la.y[1], -la.d / 2, la.d / 2, 0.022 * s), SK);
      if (O.sleeve === "3q") piece(`larm_${side}`, "sleeve", boxR(x - la.w / 2 - 0.006, x + la.w / 2 + 0.006, la.y[1] - 0.55 * (la.y[1] - la.y[0]), la.y[1] + 0.004, -la.d / 2 - 0.006, la.d / 2 + 0.006, 0.022 * s), mClothes(O.sleeveColor ?? O.top));
    }
    piece(`hand_${side}`, "hand", boxR(x - h.w / 2, x + h.w / 2, h.y[0], h.y[1], -h.d / 2, h.d / 2, 0.022 * s, 2), SK);
  });

  // ---- legs and shoes ----
  both((side, sx) => {
    const x = sx * hipX;
    const u = B.uleg, l = B.lleg, ft = B.foot;
    piece(`uleg_${side}`, "leg", boxR(x - u.w / 2, x + u.w / 2, u.y[0], u.y[1], -u.d / 2, u.d / 2, 0.025 * s), mClothes(O.legs));
    piece(`lleg_${side}`, "leg", boxR(x - l.w / 2, x + l.w / 2, l.y[0], l.y[1], -l.d / 2, l.d / 2, 0.025 * s), mClothes(O.legs));
    piece(`foot_${side}`, "shoe", boxR(x - ft.w / 2, x + ft.w / 2, 0.014 * s, ft.h, ft.z[0], ft.z[1], 0.03 * s), mClothes(O.shoes));
    piece(`foot_${side}`, "sole", boxR(x - ft.w / 2 - 0.004, x + ft.w / 2 + 0.004, 0, 0.02 * s, ft.z[0] - 0.004, ft.z[1] + 0.005, 0.007), mClothes(O.sole));
    if (O.heel) piece(`foot_${side}`, "heel", boxR(x - ft.w / 2 + 0.015, x + ft.w / 2 - 0.015, 0, 0.03 * s, ft.z[0] - 0.002, ft.z[0] + 0.05 * s, 0.005), mClothes(O.sole));
  });

  // ---- the head and its face ----
  const top = H.y[1], hw = H.w / 2, fz = H.front;
  piece("head", "head", boxR(-hw, hw, H.y[0], top, H.back, fz, 0.06 * s, 3), SK);
  face(p, { s, H, piece, ell, ball, flat, boxR, P, mirrorU, mv });
  hair(p, { s, w, H, B, piece, boxR, ell, ball, tube, flat, P, mv, HR });

  // ---- clothes, apron, props ----
  O.extras?.({ p, s, w, B, ut, lt, ax, hipX, piece, boxR, ell, ball, flat, mirrorU, tube, P, mv, both });
  if (look.hold) HOLD[look.hold]({ p, s, w, B, ax, piece, boxR, ell, tube, P, mv });
}

// ====================================================================================================
// faces: eyes, brows, mouth set 1–2 mm proud of the face; each one an original combination
function face(p, k) {
  const { H, piece, ell, flat, boxR, P, mirrorU } = k;
  const look = p.look, s = H.fs;
  const fz = H.front, cy = H.cy;
  const ey = cy + 0.015 * s, ex = 0.046 * s;
  const INK = mClothes("ink"), GLINT = mClothes("glint");
  const eye = (sx) => {
    const x = sx * ex;
    switch (look.eyes) {
      case "dot":
        return { shape: [ell(0.0125 * s, 0.0135 * s, 0.007 * s, x, ey, fz + 0.0015)], glint: ell(0.0038 * s, 0.0038 * s, 0.003 * s, x + 0.004 * s, ey + 0.005 * s, fz + 0.0075 * s, 6) };
      case "happy":
        return { shape: [`arc_tube(center=${P(x, ey - 0.008 * s, fz + 0.0008)}, rx=${f(0.0145 * s)}, rz=${f(0.012 * s)}, start=20, end=160, r=${f(0.0036 * s)})`] };
      case "closed":
        return { shape: [`arc_tube(center=${P(x, ey + 0.003 * s, fz + 0.0008)}, rx=${f(0.015 * s)}, rz=${f(0.006 * s)}, start=-160, end=-20, r=${f(0.0034 * s)})`] };
      case "lash": {
        const lash = `box(${f(0.016 * s)}, 0.006, ${f(0.0045 * s)}) | rot(0, ${f(-sx * 35)}, 0) | ${k.mv(x + sx * 0.016 * s, ey + 0.017 * s, fz + 0.001)}`;
        return { shape: [ell(0.0155 * s, 0.021 * s, 0.008 * s, x, ey, fz + 0.002), lash], glint: ell(0.0045 * s, 0.0045 * s, 0.003 * s, x + 0.005 * s, ey + 0.007 * s, fz + 0.0085 * s, 6) };
      }
      default: // oval
        return { shape: [ell(0.0155 * s, 0.022 * s, 0.008 * s, x, ey, fz + 0.002)], glint: ell(0.0045 * s, 0.0045 * s, 0.003 * s, x + 0.005 * s, ey + 0.008 * s, fz + 0.0085 * s, 6) };
    }
  };
  const L = eye(1), R = eye(-1);
  piece("head", "eyes", [...L.shape, ...R.shape], INK);
  if (L.glint) piece("head", "glints", [L.glint, R.glint], GLINT);

  // brows: soft (outer ends lower), raised (outer ends up, higher), flat
  const tilt = { soft: -8, raised: 7, flat: 0 }[look.brows] ?? 0;
  const by = cy + (look.brows === "raised" ? 0.06 : 0.054) * s;
  const brow = (sx) => `box(${f(0.036 * s)}, 0.008, ${f(0.0075 * s)}) | rot(0, ${f(-sx * tilt)}, 0) | ${k.mv(sx * ex, by, fz + 0.0012)}`;
  piece("head", "brows", [brow(1), brow(-1)], p.look.beard || ["black", "darkbrown"].includes(look.hairColor) ? mHair(look.hairColor) : mHair("brown"));

  // mouth
  const my = cy - 0.05 * s;
  const D = (rx, ry, n = 16) => [[-rx, 0], ...Array.from({ length: n - 1 }, (_, i) => {
    const a = Math.PI + (Math.PI * (i + 1)) / n;
    return [rx * Math.cos(a), ry * Math.sin(a)];
  }), [rx, 0]];
  if (look.mouth === "grin" || look.mouth === "laugh") {
    const rx = (look.mouth === "laugh" ? 0.036 : 0.033) * s, ry = (look.mouth === "laugh" ? 0.032 : 0.023) * s;
    const v0 = my + 0.012 * s;
    piece("head", "mouth", flat(D(rx, ry), 0.006, 0, v0, fz - 0.003), INK);
    piece("head", "teeth", flat([[-0.82 * rx, -0.0075 * s], [0.82 * rx, -0.0075 * s], [0.82 * rx, -0.0005], [-0.82 * rx, -0.0005]], 0.0068, 0, v0, fz - 0.003), mClothes("glint"));
    if (look.mouth === "laugh") piece("head", "tongue", ell(0.017 * s, 0.009 * s, 0.003, 0, v0 - 0.022 * s, fz + 0.0025), mClothes("tongue"));
  } else {
    const [rx, rz, r, lift] = look.mouth === "calm" ? [0.018, 0.009, 0.0042, 0.006] : [0.03, 0.019, 0.0046, 0.016];
    piece("head", "mouth", `arc_tube(center=${P(0, my + lift * s, fz + 0.0012)}, rx=${f(rx * s)}, rz=${f(rz * s)}, start=-150, end=-30, r=${f(r * s)})`, INK);
  }
  if (look.blush) piece("head", "blush", [ell(0.016 * s, 0.01 * s, 0.004, 0.064 * s, cy - 0.024 * s, fz - 0.0015, 7), ell(0.016 * s, 0.01 * s, 0.004, -0.064 * s, cy - 0.024 * s, fz - 0.0015, 7)], mClothes("cheek"));

  if (look.glasses) {
    const gz = fz + 0.009;
    const ring = (sx) => `box(${f(0.064 * s)}, 0.006, ${f(0.048 * s)}, at=${P(sx * ex, ey + 0.002 * s, gz)}) | cut(box(${f(0.05 * s)}, 0.05, ${f(0.034 * s)}, at=${P(sx * ex, ey + 0.002 * s, gz)}))`;
    const temple = (sx) => `tube([${P(sx * (ex + 0.032 * s), ey + 0.012 * s, gz)}, ${P(sx * (H.w / 2 + 0.006), ey + 0.012 * s, fz - 0.004)}, ${P(sx * (H.w / 2 + 0.006), ey + 0.012 * s, fz - 0.13 * s)}], r=0.0032)`;
    piece("head", "glasses", [ring(1), ring(-1), `box(${f(0.03 * s)}, 0.005, ${f(0.006 * s)}, at=${P(0, ey + 0.012 * s, gz)})`, temple(1), temple(-1)], mClothes("ink"));
  }
  if (look.beard) {
    const hw = H.w / 2;
    piece("head", "beard", [
      boxR(-hw - 0.006, hw + 0.006, H.y[0] - 0.01, cy - 0.066 * s, -0.03 * s, fz + 0.008, 0.028 * s),
      boxR(hw - 0.004, hw + 0.006, cy - 0.08 * s, cy + 0.03 * s, -0.035 * s, 0.035 * s, 0.006),
      boxR(-hw - 0.006, -hw + 0.004, cy - 0.08 * s, cy + 0.03 * s, -0.035 * s, 0.035 * s, 0.006),
    ], mHair(look.hairColor));
  }
}

// ====================================================================================================
// hair: a shell (the head's rounded box grown by t, cut away below the hairline at the front and the nape at the
// back) plus the style's own pieces. Static: nobody's hair moves or is cut.
function hair(p, k) {
  const { s, H, B, piece, boxR, ell, ball, tube, P, HR } = k;
  const look = p.look;
  const top = H.y[1], hw = H.w / 2, front = H.front, back = H.back;
  const shell = (t, frontLine, backLine) => {
    const grown = boxR(-hw - t, hw + t, H.y[0] - t, top + t, back - t, front + t, 0.06 * s + t, 3);
    return `${grown} | cut([${boxR(-1, 1, top - 2, top - frontLine * s, back + 0.085 * s, front + 1)}, ${boxR(-1, 1, top - 2, top - backLine * s, back - 1, front + 1)}])`;
  };
  const parts = [];
  switch (look.hair) {
    case "bunHigh":
      parts.push(shell(0.009, 0.066, 0.2), ball(0.06 * s, 0, top - 0.025 * s, back - 0.035 * s, 18)); break;
    case "ponytailHigh":
      parts.push(shell(0.01, 0.066, 0.19), ball(0.03 * s, 0, top - 0.03 * s, back - 0.012 * s),
        tube([[0, top - 0.03 * s, back - 0.03 * s], [0, top - 0.1 * s, back - 0.075 * s], [0, top - 0.22 * s, back - 0.07 * s], [0, top - 0.31 * s, back - 0.05 * s]], 0.027 * s),
        ball(0.027 * s, 0, top - 0.31 * s, back - 0.05 * s, 12)); break;
    case "crop":
      parts.push(shell(0.007, 0.06, 0.2)); break;
    case "bob":
      parts.push(shell(0.014, 0.07, 0.23),
        boxR(hw - 0.004, hw + 0.03 * s, H.y[0] + 0.05 * s, top - 0.03 * s, back - 0.014, front - 0.045 * s, 0.012),
        boxR(-hw - 0.03 * s, -hw + 0.004, H.y[0] + 0.05 * s, top - 0.03 * s, back - 0.014, front - 0.045 * s, 0.012),
        boxR(-hw - 0.03 * s, hw + 0.03 * s, H.y[0] + 0.05 * s, top - 0.1 * s, back - 0.032 * s, back + 0.03, 0.012),
        boxR(-hw + 0.008, hw - 0.008, top - 0.071 * s, top - 0.02, front - 0.01, front + 0.022 * s, 0.01)); break;
    case "waves": {
      const yb = 1.2 * s;
      parts.push(shell(0.014, 0.066, 0.22),
        boxR(-hw - 0.03 * s, hw + 0.03 * s, yb, top - 0.06 * s, back - 0.075 * s, back + 0.012, 0.02),
        boxR(hw - 0.006, hw + 0.032 * s, 1.37 * s, top - 0.04 * s, back + 0.01, front - 0.06 * s, 0.014),
        boxR(-hw - 0.032 * s, -hw + 0.006, 1.37 * s, top - 0.04 * s, back + 0.01, front - 0.06 * s, 0.014),
        ...[-0.11, -0.055, 0, 0.055, 0.11].map((x) => ball(0.033 * s, x * s, yb + 0.005, back - 0.035 * s, 12)),
        ball(0.026 * s, hw + 0.013 * s, 1.375 * s, -0.01, 10), ball(0.026 * s, -hw - 0.013 * s, 1.375 * s, -0.01, 10)); break;
    }
    case "sidePart":
      parts.push(shell(0.012, 0.06, 0.2), boxR(-hw - 0.012, hw * 0.35, top - 0.02, top + 0.024 * s, back + 0.03 * s, front + 0.02, 0.018)); break;
    case "curls": {
      parts.push(shell(0.006, 0.06, 0.19));
      const g = [-0.075, 0, 0.075];
      g.forEach((x, a) => g.forEach((z, b) => parts.push(ball((0.036 + 0.004 * ((a + b) % 2)) * s, x * s, top + 0.004, z * s, 12))));
      [-0.07, 0, 0.07].forEach((x) => parts.push(ball(0.033 * s, x * s, top - 0.028 * s, front - 0.022 * s, 12)));
      break;
    }
    case "braids": {
      parts.push(shell(0.01, 0.066, 0.2));
      const xs = Array.from({ length: 7 }, (_, j) => (-0.09 + j * 0.03) * s);
      for (const x of xs) parts.push(tube([[x, top - 0.06 * s, back - 0.004], [x * 1.25, top - 0.2 * s, back - 0.03 * s], [x * 1.35, 1.2 * s, back - 0.045 * s]], 0.013 * s));
      piece("head", "beads", xs.map((x) => ball(0.016 * s, x * 1.35, 1.2 * s, back - 0.045 * s, 10)), mClothes("gold"));
      break;
    }
    case "bunLow":
      parts.push(shell(0.012, 0.066, 0.21), ball(0.055 * s, 0, H.y[0] + 0.06 * s, back - 0.04 * s, 16)); break;
    case "buzz":
      parts.push(shell(0.005, 0.056, 0.2)); break;
    case "ponytailLow":
      parts.push(shell(0.01, 0.066, 0.2),
        tube([[0, H.y[0] + 0.05 * s, back - 0.015], [0, H.y[0] - 0.05 * s, back - 0.05 * s], [0, 1.27 * s, back - 0.045 * s]], 0.026 * s),
        ball(0.026 * s, 0, 1.27 * s, back - 0.045 * s, 10));
      piece("head", "scarf", boxR(-hw - 0.02, hw + 0.02, top - 0.07 * s, top - 0.035 * s, back - 0.02, front + 0.02, 0.012), mClothes("scarf"));
      break;
    case "shoulder":
      parts.push(shell(0.014, 0.066, 0.22),
        boxR(-hw - 0.03 * s, hw + 0.03 * s, 1.4 * s, top - 0.06 * s, back - 0.06 * s, back + 0.012, 0.018),
        boxR(hw - 0.006, hw + 0.03 * s, 1.43 * s, top - 0.04 * s, back + 0.01, front - 0.05 * s, 0.012),
        boxR(-hw - 0.03 * s, -hw + 0.006, 1.43 * s, top - 0.04 * s, back + 0.01, front - 0.05 * s, 0.012),
        `box(${f(0.2 * s)}, ${f(0.022 * s)}, ${f(0.034 * s)}) | bevel(all, 0.008, segs=2) | rot(0, 12, 0) | ${k.mv(0.012 * s, top - 0.056 * s, front + 0.008)}`); break;
    case "twists": {
      parts.push(shell(0.008, 0.06, 0.19));
      const g = [-0.08, -0.027, 0.027, 0.08];
      g.forEach((x, a) => [-0.07, 0, 0.07].forEach((z, b) => {
        const tx = (x / 0.08) * 14, tz = (z / 0.07) * 12;
        parts.push(`cyl(${f(0.017 * s)}, ${f(0.075 * s)}, segs=8) | rot(${f(-tz)}, ${f(tx)}, 0) | ${k.mv(x * s, top + 0.018 * s, z * s)}`);
      }));
      break;
    }
    default: throw new Error(`${p.id}: no hair style ${look.hair}`);
  }
  piece("head", "hair", parts, HR);
}

// ====================================================================================================
// outfits: base colours for the body pieces, plus extras. All staff share `uniform` exactly.
const V = (w, s, half, depth) => [[-half * w, 0], [half * w, 0], [0, -depth * s]];
const lapel = (w, s, a, b, c, d) => [[a * w, 0], [b * w, 0], [c * w, -d * s], [0, -(d - 0.045) * s]];

function cape(k) {
  const { s, w, piece, ox } = k;
  const secs = [[0.9, 0.35, 0.215], [1.2, 0.34, 0.2], [1.37, 0.32, 0.17], [1.43, 0.15, 0.125], [1.462, 0.068, 0.064]];
  const ellipse = (rx, rz, n = 28) => Array.from({ length: n }, (_, j) => {
    const a = (2 * Math.PI * j) / n;
    return `(${f(rx * Math.cos(a) + k.offX)}, ${f(-(rz * Math.sin(a) + 0.006))})`;
  });
  piece("spine", "cape", `loft([${secs.map(([y, rx, rz]) => `(${f(y * s + k.offY)}, [${ellipse(rx * w, rz * w).join(", ")}])`).join(", ")}])`, mClothes("cape"));
}

const OUTFITS = {
  uniform: {
    top: "espresso", hips: "espresso", sleeve: "3q", legs: "black", shoes: "black", sole: "sole",
    extras: ({ s, w, ut, lt, hipX, B: body, piece, boxR }) => {
      const fz = ut.d / 2;
      piece("spine", "collar", boxR(-0.074 * s, 0.074 * s, 1.4 * s, 1.448 * s, -0.07 * s, 0.076 * s, 0.012), mClothes("espressoLight"));
      piece("spine", "apron_bib", boxR(-ut.w * 0.31, ut.w * 0.31, 1.08 * s, 1.33 * s, fz - 0.004, fz + 0.008, 0.004), mClothes("cognac"));
      const sx = ut.w * 0.25;
      const strap = (x) => [
        boxR(x - 0.015, x + 0.015, 1.32 * s, 1.428 * s, fz - 0.004, fz + 0.008, 0.003),
        boxR(x - 0.015, x + 0.015, 1.412 * s, 1.432 * s, -fz - 0.008, fz + 0.008, 0.003),
        boxR(x - 0.015, x + 0.015, 1.06 * s, 1.43 * s, -fz - 0.008, -fz + 0.004, 0.003),
      ];
      piece("spine", "apron_straps", [...strap(sx), ...strap(-sx)], mClothes("cognac"));
      piece("spine", "badge", boxR(0.035 * w, 0.09 * w, 1.275 * s, 1.297 * s, fz + 0.006, fz + 0.013, 0.002), mClothes("brass"));
      const lz = lt.d / 2;
      piece("hips", "apron_waist", boxR(-lt.w / 2 - 0.004, lt.w / 2 + 0.004, 0.84 * s, 1.04 * s, lz - 0.004, lz + 0.008, 0.004), mClothes("cognac"));
      piece("hips", "apron_tie", boxR(-lt.w / 2 - 0.006, lt.w / 2 + 0.006, 1.03 * s, 1.058 * s, -lz - 0.006, lz + 0.006, 0.005), mClothes("cognac"));
      piece("hips", "apron_pocket", boxR(-0.11 * w, -0.015 * w, 0.88 * s, 0.95 * s, lz + 0.006, lz + 0.014, 0.003), mClothes("cognacDark"));
      piece("hips", "comb", boxR(-0.045 * w, -0.036 * w, 0.93 * s, 0.985 * s, lz + 0.008, lz + 0.012, 0.0015), mClothes("ink"));
      // the split-leg apron's two panels follow the thighs
      for (const [side, sx2] of [["l", 1], ["r", -1]]) {
        const u = body.uleg, x = sx2 * hipX;
        piece(`uleg_${side}`, "apron_panel", boxR(x - u.w / 2 - 0.006, x + u.w / 2 + 0.006, 0.56 * s, 0.86 * s, u.d / 2 - 0.004, u.d / 2 + 0.009, 0.004), mClothes("cognac"));
      }
    },
  },
  manager: {
    top: "camel", hips: "camel", sleeve: "long", legs: "camel", shoes: "tan", sole: "sole", heel: true,
    extras: ({ s, w, ut, lt, piece, boxR, flat, mirrorU }) => {
      const fz = ut.d / 2, y = 1.425 * s;
      piece("spine", "blouse", flat(V(w, s, 0.058, 0.17), 0.006, 0, y, fz - 0.002), mClothes("cream"));
      const lp = lapel(w, s, 0.058, 0.104, 0.032, 0.215);
      piece("spine", "lapels", [flat(lp, 0.009, 0, y, fz - 0.002), flat(mirrorU(lp), 0.009, 0, y, fz - 0.002)], mClothes("camelDark"));
      piece("spine", "button", boxR(-0.009 * s, 0.009 * s, 1.12 * s, 1.138 * s, fz - 0.002, fz + 0.008, 0.004), mClothes("gold"));
      piece("spine", "pendant", `cyl(${f(0.011 * s)}, 0.012, segs=18, axis=y, at=${OFF.P(0, 1.335 * s, fz + 0.002)})`, mClothes("gold"));
      const lz = lt.d / 2;
      piece("hips", "flaps", [boxR(0.035 * w, 0.125 * w, 0.95 * s, 0.975 * s, lz - 0.002, lz + 0.006, 0.003), boxR(-0.125 * w, -0.035 * w, 0.95 * s, 0.975 * s, lz - 0.002, lz + 0.006, 0.003)], mClothes("camelDark"));
    },
  },
  owner: {
    top: "charcoal", hips: "charcoal", sleeve: "long", legs: "charcoal", shoes: "oxford", sole: "sole",
    extras: ({ s, w, ut, piece, boxR, flat, mirrorU }) => {
      const fz = ut.d / 2, y = 1.425 * s;
      piece("spine", "shirt", flat(V(w, s, 0.046, 0.14), 0.006, 0, y, fz - 0.002), mClothes("white"));
      const cp = [[0.012 * w, 0.004 * s], [0.058 * w, 0.004 * s], [0.03 * w, -0.04 * s]];
      piece("spine", "collar", [flat(cp, 0.008, 0, y, fz), flat(mirrorU(cp), 0.008, 0, y, fz)], mClothes("white"));
      const lp = lapel(w, s, 0.046, 0.108, 0.055, 0.19);
      piece("spine", "lapels", [flat(lp, 0.009, 0, y, fz - 0.002), flat(mirrorU(lp), 0.009, 0, y, fz - 0.002)], mClothes("charcoalDark"));
      const btn = [];
      for (const by of [1.09, 1.145, 1.2]) for (const bx of [-0.045, 0.045]) btn.push(boxR(bx * w - 0.0085 * s, bx * w + 0.0085 * s, by * s - 0.0085 * s, by * s + 0.0085 * s, fz - 0.002, fz + 0.007, 0.004));
      piece("spine", "buttons", btn, mClothes("horn"));
      piece("spine", "pocket_square", flat([[-0.022 * w, 0], [0.022 * w, 0], [0.014 * w, 0.022 * s], [-0.002 * w, 0.03 * s], [-0.016 * w, 0.02 * s]], 0.008, 0.108 * w, 1.302 * s, fz - 0.001), mClothes("cognac"));
      piece("spine", "pocket", boxR(0.08 * w, 0.136 * w, 1.296 * s, 1.304 * s, fz - 0.002, fz + 0.005, 0.002), mClothes("charcoalDark"));
    },
  },
  capeShirt: {
    top: "shirtBlue", hips: "navyChino", sleeve: "long", legs: "navyChino", shoes: "oxford", sole: "sole",
    extras: (k) => cape({ ...k, offX: OFF.x, offY: OFF.y }),
  },
  capePlum: {
    top: "plum", hips: "mustard", sleeve: "long", legs: "mustard", shoes: "tan", sole: "sole",
    extras: (k) => cape({ ...k, offX: OFF.x, offY: OFF.y }),
  },
  knit: {
    top: "sage", hips: "jeans", sleeve: "long", legs: "jeans", shoes: "trainer", sole: "gum",
    extras: ({ s, w, ut, piece, boxR, both, ax, B }) => {
      piece("spine", "hem", boxR(-ut.w / 2 - 0.006, ut.w / 2 + 0.006, 1.02 * s, 1.06 * s, -ut.d / 2 - 0.006, ut.d / 2 + 0.006, 0.008), mClothes("sageDark"));
      piece("spine", "neckband", boxR(-0.072 * s, 0.072 * s, 1.405 * s, 1.432 * s, -0.07 * s, 0.075 * s, 0.01), mClothes("sageDark"));
      both((side, sx) => piece(`larm_${side}`, "cuff", boxR(sx * ax - B.larm.w / 2 - 0.005, sx * ax + B.larm.w / 2 + 0.005, 0.87 * s, 0.905 * s, -B.larm.d / 2 - 0.005, B.larm.d / 2 + 0.005, 0.006), mClothes("sageDark")));
      void w;
    },
  },
  hoodie: {
    top: "navy", hips: "navy", sleeve: "long", legs: "joggers", shoes: "black", sole: "trainer",
    extras: ({ s, w, ut, piece, boxR, P }) => {
      const fz = ut.d / 2;
      piece("spine", "hood", boxR(-0.125 * w, 0.125 * w, 1.34 * s, 1.47 * s, -fz - 0.075 * w, -fz + 0.035, 0.035), mClothes("navyDark"));
      piece("spine", "pocket", boxR(-0.11 * w, 0.11 * w, 1.06 * s, 1.16 * s, fz - 0.002, fz + 0.008, 0.006), mClothes("navyDark"));
      piece("spine", "strings", [-0.035, 0.035].map((x) => `cyl(0.004, ${f(0.09 * s)}, segs=8, at=${P(x * w, 1.345 * s, fz + 0.007)})`), mClothes("white"));
      piece("spine", "towel", `torus(${f(0.13 * s)}, ${f(0.04 * s)}, segs=32, rings=12) | scale(1.42, 1.0, 0.8) | ${OFF.mv(0, 1.435 * s, -0.005)}`, mClothes("towel"));
    },
  },
  blouse: {
    top: "blush", hips: "white", sleeve: "short", sleeveColor: "blush", legs: "white", shoes: "tan", sole: "sole",
    extras: ({ s, ut, piece, boxR }) => {
      const fz = ut.d / 2;
      piece("spine", "placket", boxR(-0.012, 0.012, 1.06 * s, 1.41 * s, fz - 0.002, fz + 0.004, 0.002), mClothes("blushLight"));
      piece("spine", "collar", [boxR(-0.075 * s, -0.012, 1.395 * s, 1.425 * s, fz - 0.02, fz + 0.006, 0.006), boxR(0.012, 0.075 * s, 1.395 * s, 1.425 * s, fz - 0.02, fz + 0.006, 0.006)], mClothes("blushLight"));
    },
  },
  jacketWoman: {
    top: "terracotta", hips: "terracotta", sleeve: "long", legs: "umber", shoes: "black", sole: "sole",
    extras: ({ s, w, ut, lt, piece, boxR, flat, mirrorU, both, hipX, B }) => {
      const fz = ut.d / 2, y = 1.425 * s;
      piece("spine", "top", flat(V(w, s, 0.05, 0.13), 0.006, 0, y, fz - 0.002), mClothes("cream"));
      const lp = lapel(w, s, 0.05, 0.1, 0.03, 0.19);
      piece("spine", "lapels", [flat(lp, 0.009, 0, y, fz - 0.002), flat(mirrorU(lp), 0.009, 0, y, fz - 0.002)], mClothes("terracottaDark"));
      piece("hips", "belt", boxR(-lt.w / 2 - 0.007, lt.w / 2 + 0.007, 1.0 * s, 1.036 * s, -lt.d / 2 - 0.007, lt.d / 2 + 0.007, 0.006), mClothes("belt"));
      piece("hips", "buckle", boxR(-0.022 * w, 0.022 * w, 0.996 * s, 1.04 * s, lt.d / 2 + 0.004, lt.d / 2 + 0.011, 0.003), mClothes("brass"));
      both((side, sx) => piece(`lleg_${side}`, "boot", boxR(sx * hipX - B.lleg.w / 2 - 0.006, sx * hipX + B.lleg.w / 2 + 0.006, 0.05 * s, 0.2 * s, -B.lleg.d / 2 - 0.006, B.lleg.d / 2 + 0.006, 0.012), mClothes("black")));
    },
  },
  denim: {
    top: "denim", hips: "khaki", sleeve: "long", legs: "khaki", shoes: "trainer", sole: "gum",
    extras: ({ s, w, ut, lt, piece, boxR }) => {
      const fz = ut.d / 2;
      piece("spine", "tee", boxR(-0.05 * w, 0.05 * w, 1.03 * s, 1.418 * s, fz - 0.002, fz + 0.004, 0.003), mClothes("white"));
      piece("spine", "trim", [
        boxR(0.05 * w, 0.115 * w, 1.355 * s, 1.425 * s, fz - 0.002, fz + 0.009, 0.004), boxR(-0.115 * w, -0.05 * w, 1.355 * s, 1.425 * s, fz - 0.002, fz + 0.009, 0.004),
        boxR(0.062 * w, 0.145 * w, 1.215 * s, 1.29 * s, fz - 0.002, fz + 0.008, 0.004), boxR(-0.145 * w, -0.062 * w, 1.215 * s, 1.29 * s, fz - 0.002, fz + 0.008, 0.004),
        boxR(-ut.w / 2 - 0.006, ut.w / 2 + 0.006, 1.02 * s, 1.058 * s, -ut.d / 2 - 0.006, ut.d / 2 + 0.006, 0.008),
      ], mClothes("denimDark"));
      piece("hips", "belt", boxR(-lt.w / 2 - 0.007, lt.w / 2 + 0.007, 1.0 * s, 1.034 * s, -lt.d / 2 - 0.007, lt.d / 2 + 0.007, 0.006), mClothes("belt"));
    },
  },
};

// things held in a hand (the hand bone carries them). The cup is built for the "hold" pose (forearm raised, see
// HOLD_X in peopleMotion.js): it lies along +z here and stands upright once the forearm comes up.
const HOLD = {
  tablet: ({ s, B, ax, piece, boxR }) => piece("hand_l", "tablet", boxR(ax + B.hand.w / 2 - 0.002, ax + B.hand.w / 2 + 0.011, 0.69 * s, 0.94 * s, -0.088 * s, 0.088 * s, 0.006), mClothes("graphite")),
  comb: ({ s, B, ax, piece, boxR }) => piece("hand_r", "comb", boxR(-ax - 0.005, -ax + 0.005, 0.66 * s, 0.79 * s, B.hand.d / 2 - 0.03, B.hand.d / 2 - 0.022, 0.002), mClothes("ink")),
  cup: ({ s, B, ax, piece, P }) => {
    const x = -ax + B.hand.w / 2 + 0.03 * s, y = 0.815 * s;
    piece("hand_r", "cup", `cyl(${f(0.034 * s)}, ${f(0.092 * s)}, segs=24, axis=y, at=${P(x, y, 0.006)})`, mClothes("ceramic"));
    piece("hand_r", "coffee", `cyl(${f(0.028 * s)}, 0.006, segs=20, axis=y, at=${P(x, y, 0.006 + 0.046 * s)})`, mClothes("coffee"));
  },
  tote: ({ s, w, ax, piece, boxR, tube }) => {
    const x = -ax;
    piece("hand_r", "tote", boxR(x - 0.035 * w, x + 0.035 * w, 0.48 * s, 0.745 * s, -0.15 * s, 0.15 * s, 0.012), mClothes("tote"));
    piece("hand_r", "handles", tube([[x, 0.74 * s, -0.09 * s], [x, 0.83 * s, -0.035 * s], [x, 0.83 * s, 0.035 * s], [x, 0.74 * s, 0.09 * s]], 0.0075), mClothes("cognac"));
  },
};

// the current person's lineup offset, for the few helpers defined outside buildPerson
const OFF = { x: 0, y: 0, P: null, mv: null };

L.push("# Salon people — generated by models/people.mjs from src/world/peopleKit.js. Do not edit by hand.");
CAST.forEach((p, i) => {
  const [ox, oy] = lineupOffset(i);
  OFF.x = ox; OFF.y = oy;
  OFF.P = (x, y, z) => `(${f(x + ox)}, ${f(-z)}, ${f(y + oy)})`;
  OFF.mv = (x, y, z) => `move(${f(x + ox)}, ${f(-z)}, ${f(y + oy)})`;
  buildPerson(p, i);
});

mkdirSync(new URL("./.build/", import.meta.url), { recursive: true });
writeFileSync(OUT, `${L.join("\n")}\n`);
console.log(`people.sculta: ${CAST.length} people, ${used.size} pieces`);

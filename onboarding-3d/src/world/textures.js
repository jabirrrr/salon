// Surface textures for the salon, made in code (no image downloads), each a seamless tile.
// A texture carries only *detail*: RGB is a light/dark multiplier around 1 (so the colour itself still comes from the
// material, and every colour scheme keeps working) and A is a height map for the soft relief (finishes.js).
import * as THREE from "three";

// ── tileable noise ───────────────────────────────────────────────────────────────────────────────────────────────
function hash(x, y, s) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const wrap = (v, p) => ((v % p) + p) % p;
function vnoise(x, y, px, py, s) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(wrap(x0, px), wrap(y0, py), s), b = hash(wrap(x0 + 1, px), wrap(y0, py), s);
  const c = hash(wrap(x0, px), wrap(y0 + 1, py), s), d = hash(wrap(x0 + 1, px), wrap(y0 + 1, py), s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
/** Fractal noise over the unit tile; fx, fy = cells across the tile at the first octave (whole numbers, so it tiles). */
function fbm(u, v, fx, fy, octaves, s) {
  let sum = 0, amp = 1, norm = 0;
  for (let o = 0; o < octaves; o++) { sum += amp * vnoise(u * fx, v * fy, fx, fy, s + o * 17); norm += amp; amp *= 0.5; fx *= 2; fy *= 2; }
  return sum / norm;
}
/** Cellular noise: distances to the nearest (f1) and second-nearest (f2) random point, gx × gy cells; ax stretches x. */
function cells(u, v, gx, gy, s, ax = 1) {
  const x = u * gx, y = v * gy, cx = Math.floor(x), cy = Math.floor(y);
  let f1 = 9, f2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const gxx = cx + i, gyy = cy + j, wx = wrap(gxx, gx), wy = wrap(gyy, gy);
    const dx = (gxx + hash(wx, wy, s) - x) * ax, dy = gyy + hash(wx, wy, s + 99) - y;
    const d = dx * dx + dy * dy;
    if (d < f1) { f2 = f1; f1 = d; id = hash(wx, wy, s + 7); } else if (d < f2) f2 = d;
  }
  return { f1: Math.sqrt(f1), f2: Math.sqrt(f2), id };
}
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ── the finishes: (u, v) in the tile → [r, g, b multipliers, height] ─────────────────────────────────────────────
const KINDS = {
  /** limewash plaster: soft cloudy mottling and a fine grain */
  plaster: { size: 512, fn: (u, v) => {
    const a = fbm(u, v, 3, 3, 5, 1), b = fbm(u, v, 28, 28, 2, 7);
    const m = 0.97 + 0.09 * (a - 0.5) + 0.03 * (b - 0.5);
    return [m, m, m * 0.995, 0.55 * a + 0.45 * b];
  } },
  /** travertine: soft horizontal banding and small elongated pores */
  travertine: { size: 512, fn: (u, v) => {
    const band = fbm(u, v, 2, 7, 4, 3), fine = fbm(u, v, 12, 48, 2, 5);
    const p = cells(u, v, 18, 56, 11, 0.35), pore = p.id > 0.78 ? 1 - smooth(0.08, 0.2, p.f1) : 0;
    const m = (0.965 + 0.1 * (band - 0.5) + 0.03 * (fine - 0.5)) * (1 - 0.12 * pore);
    return [m, m * (1 - 0.01 * pore), m * (1 - 0.035 * (0.55 - band) - 0.03 * pore), 0.6 + 0.3 * (band - 0.5) - 0.55 * pore];
  } },
  /** pale oak: straight grain lines running up the tile, fine fibres */
  oak: { size: 512, fn: (u, v) => wood(u, v, 30, 2.2, 0.17, 5) },
  /** walnut: wider, wavier, darker grain */
  walnut: { size: 512, fn: (u, v) => wood(u, v, 22, 3.6, 0.3, 13) },
  /** leather: a fine pebble grain with soft creases between the pebbles */
  leather: { size: 256, fn: (u, v) => {
    const c = cells(u, v, 22, 22, 21), crease = 1 - smooth(0.0, 0.22, c.f2 - c.f1), n = fbm(u, v, 8, 8, 2, 23);
    const m = 0.985 - 0.07 * crease + 0.03 * (n - 0.5);
    return [m, m, m, 0.85 - 0.7 * crease + 0.1 * (n - 0.5)];
  } },
  /** bouclé: tight little loops of yarn, two layers so they don't line up */
  boucle: { size: 256, fn: (u, v) => {
    const a = cells(u, v, 26, 26, 31), b = cells(u, v, 19, 19, 37);
    const h = Math.max(1 - smooth(0.0, 0.55, a.f1), 0.85 * (1 - smooth(0.0, 0.6, b.f1)));
    const n = fbm(u, v, 16, 16, 2, 39), m = 0.86 + 0.16 * h + 0.04 * (n - 0.5);
    return [m, m, m * 0.99, 0.8 * h + 0.2 * n];
  } },
  /** brushed champagne metal: long fine streaks */
  brushed: { size: 256, fn: (u, v) => {
    const s = fbm(u, v, 1, 96, 3, 41), t = fbm(u, v, 3, 8, 2, 43);
    const m = 0.97 + 0.08 * (s - 0.5) + 0.03 * (t - 0.5);
    return [m, m, m, s];
  } },
  /** forecourt stone: four slabs per tile with joints, a light speckle */
  paving: { size: 512, fn: (u, v) => {
    const su = (u * 2) % 1, sv = (v * 2) % 1, edge = Math.min(su, 1 - su, sv, 1 - sv);
    const joint = 1 - smooth(0.006, 0.016, edge), tone = hash(Math.floor(u * 2), Math.floor(v * 2), 47);
    const n = fbm(u, v, 6, 6, 4, 45), m = (0.93 + 0.14 * (n - 0.5) + 0.05 * (tone - 0.5)) * (1 - 0.3 * joint);
    return [m, m, m * 0.99, 0.7 + 0.2 * (n - 0.5) - 0.6 * joint];
  } },
  /** glazed ceramic: a few dark specks in the glaze */
  speckle: { size: 256, fn: (u, v) => {
    const c = cells(u, v, 20, 20, 51), speck = c.id > 0.72 ? 1 - smooth(0.04, 0.09, c.f1) : 0;
    const m = 1 - 0.45 * speck;
    return [m, m * 0.98, m * 0.95, 1 - 0.5 * speck];
  } },
};

function wood(u, v, lines, wave, depth, s) {
  const w = u * lines + wave * fbm(u, v, 2, 3, 3, s);   // whole lines across the tile, so it repeats cleanly
  const ring = 0.5 + 0.5 * Math.cos(2 * Math.PI * w), grain = ring ** 4;
  const fibre = fbm(u, v, 64, 3, 2, s + 4);
  const m = 0.99 - depth * grain - 0.07 * (fibre - 0.5);
  return [m, m - 0.02 * grain, m - 0.06 * grain, 1 - 0.75 * grain + 0.15 * (fibre - 0.5)];
}

const cache = new Map();
/** The texture for one finish (made once, then shared). */
export function finishTexture(kind) {
  if (cache.has(kind)) return cache.get(kind);
  const { size, fn } = KINDS[kind];
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = fn((x + 0.5) / size, (y + 0.5) / size), i = (y * size + x) * 4;
    for (let k = 0; k < 4; k++) data[i + k] = Math.round(255 * clamp01(px[k]));
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);   // DataTexture: no canvas alpha premultiply
  tex.colorSpace = THREE.NoColorSpace;   // plain multipliers and heights, not colours
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  cache.set(kind, tex);
  return tex;
}
export const FINISH_KINDS = Object.keys(KINDS);

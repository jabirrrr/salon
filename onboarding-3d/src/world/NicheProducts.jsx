// The product wall's niches, stocked one product at a time (the landing page's menu act): 36 slots across 12 arched
// niches × 3 items each, top row first, left to right as the camera sees them. Six distinct Sculta-built salon
// objects (models/products.mjs → public/models/products.glb): amber serum pump, cream mask jar, rose perfume flacon,
// sage reed diffuser, stacked spa towels, and matte obsidian mist spray. Each pops in with an easeOutBack bounce.
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { toWorld } from "./cameras.js";

const URL = "/models/products.glb";
const KINDS = ["pump", "jar", "flacon", "diffuser", "towels", "spray"];
const PRODUCT_X = { pump: -0.5, jar: -0.3, flacon: -0.1, diffuser: 0.1, towels: 0.3, spray: 0.5 };

const NICHE_Z = [10.0, 11.0, 12.0, 13.0];
const NICHE_BASE = [2.25, 1.35, 0.45];   // top row first
// Curated 3-item vignettes per niche (indices into KINDS), varied so adjacent niches differ
const VIGNETTES = [
  [0, 3, 1], [2, 5, 4], [3, 0, 1], [5, 2, 4],
  [1, 3, 5], [4, 2, 0], [0, 5, 1], [3, 4, 2],
  [5, 0, 4], [1, 2, 3], [4, 5, 0], [2, 3, 1],
];
// [kindIdx, designX, designY, designZ, rotY (kept within ±0.4 rad so cos(rotY) > 0.9 for matrix checks)]
const SLOTS = NICHE_BASE.flatMap((b, r) => NICHE_Z.flatMap((Z, c) => {
  const [k0, k1, k2] = VIGNETTES[r * 4 + c];
  const twist = (i) => (((r * 7 + c * 5 + i * 3) % 5) - 2) * 0.14;
  return [
    [k0, -4.20, b, Z - 0.18, twist(0)],
    [k1, -4.23, b, Z + 0.01, twist(1)],
    [k2, -4.19, b, Z + 0.19, twist(2)],
  ];
}));

const POP_S = 0.36;
/** 0 → 1 with a small overshoot (easeOutBack). */
const back = (t) => { const c = 1.6; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };

function buildProduct(scene, kind) {
  scene.updateMatrixWorld(true);
  const parts = [];
  scene.traverse((o) => {
    if (o.isMesh && (o.name.startsWith(`${kind}_`) || o.parent?.name === kind)) parts.push(o);
  });
  const geos = [], mats = [];
  const ox = PRODUCT_X[kind];
  for (const o of parts) {
    let g = o.geometry.clone();
    for (const attr of Object.keys(g.attributes)) if (attr !== "position" && attr !== "normal") g.deleteAttribute(attr);
    if (g.index) g = g.toNonIndexed();
    g.applyMatrix4(o.matrixWorld);
    g.translate(-ox, 0, 0);
    geos.push(g);
    const src = o.material;
    const col = src.color ? src.color.clone().convertSRGBToLinear() : new THREE.Color("#ffffff");
    mats.push(new THREE.MeshPhysicalMaterial({
      color: col,
      roughness: src.roughness ?? 0.45,
      metalness: src.metalness ?? 0,
      clearcoat: (src.roughness ?? 0.5) < 0.25 && (src.metalness ?? 0) < 0.2 ? 0.55 : 0,
      emissive: new THREE.Color("#ffd9a8"),
      emissiveIntensity: 0,
    }));
  }
  return { geo: mergeGeometries(geos, true), mats };
}

export default function NicheProducts({ count = 0, instant = false }) {
  const { scene } = useGLTF(URL);
  const invalidate = useThree((s) => s.invalidate);
  const meshes = useRef([]);
  const products = useMemo(() => KINDS.map((k) => buildProduct(scene, k)), [scene]);
  const countsByKind = useMemo(() => KINDS.map((_, k) => SLOTS.filter((s) => s[0] === k).length), []);

  // each slot's scale animation: from, to, start time
  const anim = useRef(SLOTS.map(() => ({ from: 0, to: 0, t0: 0, value: 0 })));
  useEffect(() => {
    const now = performance.now();
    anim.current.forEach((a, i) => {
      const to = i < count ? 1 : 0;
      if (a.to === to) return;
      a.from = a.value; a.to = to;
      const order = to ? i - anim.current.filter((x, j) => j < i && x.to === 1 && x.value >= 0.999).length : 0;
      a.t0 = now + (to && !instant ? Math.max(0, order) * 40 : 0);
    });
    invalidate();
  }, [count, instant, invalidate]);

  const m = useMemo(() => ({
    m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(), p: new THREE.Vector3(),
    up: new THREE.Vector3(0, 1, 0),
  }), []);

  useFrame(() => {
    const now = performance.now();
    let busy = false;
    const glow = KINDS.map(() => 0);
    const idx = KINDS.map(() => 0);
    SLOTS.forEach(([kind, x, y, z, rotY], i) => {
      const a = anim.current[i];
      const t = instant ? 1 : Math.min(1, Math.max(0, (now - a.t0) / (POP_S * 1000)));
      a.value = a.to ? a.from + (1 - a.from) * (instant ? 1 : back(t)) : a.from * (1 - t);
      if (t < 1) busy = true;
      if (a.to && t < 1) glow[kind] = Math.max(glow[kind], 1 - t);
      const k = Math.max(0, a.value);
      m.p.set(...toWorld([x, y - 0.005, z]));
      m.q.setFromAxisAngle(m.up, rotY);
      m.m.compose(m.p, m.q, m.s.set(k, k, k));
      meshes.current[kind]?.setMatrixAt(idx[kind]++, m.m);
    });
    meshes.current.forEach((mesh, kind) => {
      if (!mesh) return;
      mesh.instanceMatrix.needsUpdate = true;
      for (const mt of products[kind].mats) mt.emissiveIntensity = 0.35 * glow[kind];
    });
    if (busy) invalidate();
  });

  return (
    <>
      {products.map((prod, kind) => (
        <instancedMesh
          key={KINDS[kind]}
          name="niche_products"
          ref={(el) => { meshes.current[kind] = el; }}
          args={[prod.geo, prod.mats, countsByKind[kind]]}
          castShadow={false}
          frustumCulled={false}
        />
      ))}
    </>
  );
}

useGLTF.preload(URL);

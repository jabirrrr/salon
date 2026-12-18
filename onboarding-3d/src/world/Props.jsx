// The salon's life (realism pass, Checkpoint 2): plants and flowers, wall art and decor, and the products on the
// ledges. The plants, vases, cushions and picture frames are CC0 models (Poly Haven) packed into props.glb by
// tools/process-props.mjs; the art in the frames and the labelled bottles are drawn here, in code.
// Positions are in design metres (X right as you walk in, Y up, Z into the salon) and go through toWorld().
// Planters, the hair dryer, brushes and towels are part of salon.glb (models/salon.mjs).
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { toWorld } from "./cameras.js";

export const propsUrl = (phone) => `/models/props${phone ? "-512" : ""}.glb`;

const deg = (d) => (d * Math.PI) / 180;
// design yaw → world yaw: the salon is mirrored in X (cameras.js), so a turn to the right becomes a turn to the left
const yawW = (d) => -deg(d);

/** Where each model goes. `yaw` is the design yaw in degrees (0 = the model's front faces the door, design −Z). */
const PLACES = [
  // plants, in the planters built in salon.mjs (soil heights match)
  { name: "fern", at: [-3.9, 0.5, 3.25], scale: 1.1, yaw: 30 },
  { name: "calathea", at: [3.95, 0.29, 6.0], scale: 1.25, yaw: -20 },
  { name: "anthurium", at: [-3.95, 0.41, 15.15], scale: 1.3, yaw: 140 },
  { name: "desk_plant", at: [-0.72, 1.09, 5.88], scale: 1.15, yaw: 0 },
  // the reference pass: a tall plant at the far end of the station row, small plants on the long counter (under two of
  // the sconces) and on the lit alcove's shelves
  { name: "calathea", at: [3.95, 0.285, 14.3], scale: 1.3, yaw: 40 },
  { name: "desk_plant", at: [4.3, 0.9, 8.7], scale: 0.72, yaw: 30 },
  { name: "desk_plant", at: [4.3, 0.9, 11.1], scale: 0.72, yaw: -40 },
  { name: "desk_plant", at: [-1.95, 1.735, 15.8], scale: 0.7, yaw: 10 },
  { name: "desk_plant", at: [-2.62, 2.315, 15.8], scale: 0.62, yaw: 70 },
  // vases
  { name: "brass_vase", at: [2.9, 0, 1.2], scale: 1.1, yaw: 0 },
  { name: "ceramic_vase", at: [2.75, 0.46, 3.75], scale: 0.85, yaw: 0 },
  // cushions on the bouclé lounge chairs (their backs face into the room)
  { name: "pillow_a", at: [2.15, 0.36, 4.5], scale: 0.6, yaw: 200, tint: "#9c5f38" },
  { name: "pillow_b", at: [3.35, 0.36, 4.5], scale: 0.6, yaw: 160, tint: "#c9b79c" },
  // framed art: above the bed, on the right wall by the lounge, on the left wall between the panel and the niches
  { name: "frame_wide", at: [2.7, 1.45, 15.975], scale: 1.4, yaw: 180, art: 0 },
  { name: "frame_tall", at: [4.485, 1.2, 4.3], scale: 1.15, yaw: -90, art: 1 },
  { name: "frame_tall", at: [-4.485, 1.2, 8.25], scale: 1.15, yaw: 90, art: 2 },
];

// ---------- art for the frames, in the salon's palette ----------
const PALETTE = { cream: "#f3ebdf", sand: "#e2d2bb", terracotta: "#b9774e", cognac: "#a8683e", walnut: "#5a3d2b", ink: "#2c2119", sage: "#9aa38b", gold: "#c39a55" };
function artTexture(kind, w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  g.fillStyle = PALETTE.cream; g.fillRect(0, 0, w, h);
  const rng = ((seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647))(11 + kind * 31);
  if (kind === 0) {           // three overlapping arches on a horizon (landscape)
    g.fillStyle = PALETTE.sand; g.fillRect(0, h * 0.68, w, h * 0.32);
    [[0.3, PALETTE.terracotta, 0.36], [0.52, PALETTE.walnut, 0.3], [0.7, PALETTE.gold, 0.22]].forEach(([cx, col, r]) => {
      g.fillStyle = col; g.globalAlpha = 0.9;
      g.beginPath(); g.moveTo(w * (cx - r / 2), h * 0.86); g.lineTo(w * (cx - r / 2), h * (0.86 - r)); g.arc(w * cx, h * (0.86 - r), (w * r) / 2, Math.PI, 0); g.lineTo(w * (cx + r / 2), h * 0.86); g.fill();
    });
  } else if (kind === 1) {    // a low sun over two soft hills (portrait)
    g.fillStyle = PALETTE.cognac; g.beginPath(); g.arc(w * 0.5, h * 0.42, w * 0.24, 0, Math.PI * 2); g.fill();
    g.fillStyle = PALETTE.sand; g.beginPath(); g.ellipse(w * 0.3, h * 0.9, w * 0.55, h * 0.26, 0, Math.PI, 0); g.fill();
    g.fillStyle = PALETTE.walnut; g.beginPath(); g.ellipse(w * 0.78, h * 0.96, w * 0.5, h * 0.24, 0, Math.PI, 0); g.fill();
  } else {                    // a single botanical line drawing (portrait)
    g.strokeStyle = PALETTE.ink; g.lineWidth = Math.max(2, w / 160); g.lineCap = "round";
    g.beginPath(); g.moveTo(w * 0.5, h * 0.9); g.bezierCurveTo(w * 0.48, h * 0.6, w * 0.56, h * 0.4, w * 0.5, h * 0.12); g.stroke();
    for (let i = 0; i < 7; i++) {
      const y = h * (0.78 - i * 0.09), side = i % 2 ? 1 : -1, len = w * (0.16 + rng() * 0.08);
      g.fillStyle = i % 3 === 0 ? PALETTE.sage : "rgba(0,0,0,0)";
      g.beginPath(); g.moveTo(w * 0.5, y);
      g.quadraticCurveTo(w * 0.5 + side * len * 0.6, y - h * 0.08, w * 0.5 + side * len, y - h * 0.02);
      g.quadraticCurveTo(w * 0.5 + side * len * 0.5, y + h * 0.01, w * 0.5, y);
      g.fill(); g.stroke();
    }
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 2600; i++) {   // a little paper grain
    g.fillStyle = `rgba(60,40,25,${0.02 + rng() * 0.03})`;
    g.fillRect(rng() * w, rng() * h, 1.5, 1.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** UVs for a flat panel from its own corners (the two widest axes become u and v). */
function planarUV(geo) {
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox, size = [max.x - min.x, max.y - min.y, max.z - min.z];
  const [a, b] = [0, 1, 2].sort((i, j) => size[j] - size[i]).slice(0, 2).sort((i, j) => i - j);
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)];
    uv[2 * i] = (v[a] - min.getComponent(a)) / size[a];
    uv[2 * i + 1] = (v[b] - min.getComponent(b)) / size[b];
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

// ---------- labelled bottles (lathe, so the label wraps with real UVs) ----------
// profile: base → body → shoulder → neck → pump; rows spaced evenly so the label sits on the body's middle third
const PROFILE = [[0, 0], [0.03, 0], [0.032, 0.008], ...Array.from({ length: 9 }, (_, i) => [0.032, 0.02 + i * 0.012]), [0.03, 0.128], [0.02, 0.142], [0.013, 0.15], [0.013, 0.165], [0.016, 0.168], [0.016, 0.19], [0.006, 0.195], [0.006, 0.205], [0, 0.205]]
  .map(([r, y]) => new THREE.Vector2(r, y));
const V = (row) => row / (PROFILE.length - 1);   // LatheGeometry's v for a profile row
const BOTTLES = [
  { body: "#efe6d8", label: "#2c2119", text: "#efe6d8", name: "Nourishing Shampoo" },
  { body: "#3a2a20", label: "#e9dcc7", text: "#3a2a20", name: "Repair Mask" },
  { body: "#9c5a2c", label: "#f1e6d4", text: "#5a3d2b", name: "Hair Oil" },
];
function bottleTexture({ body, label, text, name }) {
  const w = 512, h = 256, c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  const y = (v) => h * (1 - v);   // canvas rows run top-down, v runs bottom-up
  g.fillStyle = body; g.fillRect(0, 0, w, h);
  g.fillStyle = "#1a1410"; g.fillRect(0, 0, w, y(V(15)));   // the pump, dark
  // the label wraps the front half: u 0..0.5 faces the room (rotated in place, below)
  const top = y(V(10)), bot = y(V(4));
  g.fillStyle = label; g.fillRect(w * 0.04, top, w * 0.42, bot - top);
  g.fillStyle = text; g.textAlign = "center";
  g.font = `600 ${Math.round((bot - top) * 0.2)}px Georgia, serif`;
  g.fillText("SALON DESK", w * 0.25, top + (bot - top) * 0.42);
  g.font = `${Math.round((bot - top) * 0.15)}px Georgia, serif`;
  g.fillText(name, w * 0.25, top + (bot - top) * 0.72);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const COUNTER_TOP = 0.9, STATIONS = [6.9, 8.1, 9.3, 10.5, 11.7, 12.9];   // the long counter (models/salon.mjs)
// [style, design x, y, z, world yaw°]: the label faces the bottle's local +X. On the counter (design X 4.38 → world
// −4.38) the room is world +X, so no turn; on the manicure table a quarter turn faces the label toward the door
const BOTTLE_SPOTS = [
  ...STATIONS.flatMap((z, i) => [[0, 4.38, COUNTER_TOP, z + 0.14, 0], [1, 4.38, COUNTER_TOP, z + 0.27, 0], ...(i % 2 ? [] : [[2, 4.4, COUNTER_TOP, z + 0.4, 0]])]),
  [2, 0.82, 0.74, 13.78, 80], [0, 0.9, 0.74, 13.7, 95], [1, 0.74, 0.74, 13.86, 110],
];

function Bottles() {
  const geometry = useMemo(() => new THREE.LatheGeometry(PROFILE, 36), []);
  const styles = useMemo(() => BOTTLES.map((b) => new THREE.MeshStandardMaterial({ map: bottleTexture(b), roughness: 0.45 })), []);
  const refs = useRef([]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
    BOTTLES.forEach((_, k) => {
      const mesh = refs.current[k];
      const spots = BOTTLE_SPOTS.filter(([style]) => style === k);
      spots.forEach(([, x, y, z, yaw], i) => {
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), deg(yaw));
        mesh.setMatrixAt(i, m.compose(p.set(...toWorld([x, y, z])), q, s));
      });
      mesh.count = spots.length;
      mesh.instanceMatrix.needsUpdate = true;
    });
  }, []);
  return BOTTLES.map((_, k) => (
    <instancedMesh key={k} ref={(el) => { refs.current[k] = el; }} args={[geometry, styles[k], 12]} castShadow receiveShadow />
  ));
}

/** Every prop, placed. Suspends (with the salon) until props.glb is in. */
/** place: optional new spots by "name:n" (the n-th of that name), e.g. the landing page moves the desk plant off the laptop's spot */
export default function Props({ phone, place = {} }) {
  const { scene } = useGLTF(propsUrl(phone), false, true);   // meshopt-compressed (tools/process-props.mjs)
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const placed = useMemo(() => {
    const arts = [artTexture(0, 1024, 683), artTexture(1, 683, 1024), artTexture(2, 683, 1024)];
    const seen = {};
    return PLACES.map((p) => {
      const nth = (seen[p.name] = (seen[p.name] ?? -1) + 1);
      const at = place[`${p.name}:${nth}`] ?? p.at;
      const src = scene.getObjectByName(p.name);
      if (!src) return null;
      const o = src.clone(true);
      o.position.set(...toWorld(at));
      o.rotation.set(0, yawW(p.yaw), 0);
      o.scale.setScalar(p.scale);
      o.traverse((m) => {
        if (!m.isMesh) return;
        const glass = m.material.transparent || /glass/i.test(m.material.name);
        if (glass) {
          // the frames' glass is a refractive (transmission) material: it renders black here, and real picture glass
          // is barely visible anyway. A thin, faintly reflective pane instead.
          m.material = new THREE.MeshStandardMaterial({ color: "#ffffff", transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0, depthWrite: false });
        }
        m.castShadow = !glass;
        m.receiveShadow = !glass;
        if (p.tint) {
          // the cushions came with a loud zigzag print: keep their shape and fabric weave, make them plain
          m.material = m.material.clone();
          m.material.map = null;
          m.material.color.set(p.tint);
          m.material.roughness = 0.85;
          m.material.needsUpdate = true;
        }
        if (/artwork/i.test(m.material.name) && p.art != null) {
          if (!m.geometry.attributes.uv) planarUV(m.geometry);   // packing dropped the unused UVs with the old painting
          m.material = m.material.clone();
          m.material.map = arts[p.art];
          m.material.color.set("#ffffff");
          m.material.roughness = 0.9;
          m.material.normalMap = null;
          m.material.needsUpdate = true;
        }
      });
      return o;
    }).filter(Boolean);
  }, [scene]);
  // the props cast the sun's shadow too: redraw it once they are in
  useLayoutEffect(() => { gl.shadowMap.needsUpdate = true; invalidate(); }, [placed, gl, invalidate]);
  return (
    <>
      {placed.map((o, i) => <primitive key={i} object={o} />)}
      <Bottles />
    </>
  );
}

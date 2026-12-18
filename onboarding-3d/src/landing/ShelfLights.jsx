// The lit shelves on the landing page: instead of backs that glow like lightboxes (LandingWorld's mood turns
// light_alcove and light_niche_* down), small warm bulbs hang at the top and light what's below them
// (Mohamed, 2026-12-15: "light bulb on the top… make it mild"; then "do the niches").
//   AlcoveBulb  the arched shelf alcove above the basins: one bulb, with a real spotlight onto its two shelves
//   NicheBulbs  the product wall's 12 niches: a bulb in each, and the light it throws painted as soft pools on the
//               niche's back, floor and side walls (12 real lamps would cost every pixel of the room; these are 8
//               draw calls). The sides matter from the far end of the room, where the backs are seen edge-on.
// Both come on with the product wall (lit.products), easing up like the zones do. Design coordinates (toWorld).
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { toWorld } from "../world/cameras.js";

const BRASS = { color: "#c9a46a", metalness: 1, roughness: 0.32 };
const WARM = "#ffcf96";

/** 0…1, easing up (or down) over ms after a delay when `on` changes; asks for frames while it moves. */
function useWarmUp(on, ms, delay) {
  const st = useRef({ value: 0, from: 0, target: 0, t0: -1 });
  return (now, invalidate) => {
    const s = st.current, target = on ? 1 : 0;
    if (target !== s.target) { s.from = s.value; s.target = target; s.t0 = now; }
    const t = Math.min(1, Math.max(0, (now - s.t0 - delay) / (ms / 1000)));
    s.value = s.from + (s.target - s.from) * t * t * (3 - 2 * t);
    if (s.t0 >= 0 && t < 1) invalidate();
    return s.value;
  };
}

// ---- the alcove: centre x -2.3, arch crown 3.12 m, recess z 15.68…15.93
const AL = { x: -2.3, crown: 3.12, z: 15.8, bulb: 2.95 };   // the globe 17 cm under the crown, 65 cm above the top shelf
const AL_LIGHT = { intensity: 3.4, emissive: 16 };          // the globe far brighter than the wall it lights, so it reads as the source

function AlcoveBulb({ on }) {
  const spot = useRef(), glow = useRef(), bulb = useRef();
  const level = useWarmUp(on, 1200, 0.35);
  useLayoutEffect(() => {
    spot.current.target.position.set(...toWorld([AL.x, 1.45, AL.z + 0.06]));
    spot.current.target.updateMatrixWorld();
  }, []);
  useFrame(({ clock, invalidate }) => {
    const v = level(clock.elapsedTime, invalidate);
    spot.current.intensity = AL_LIGHT.intensity * v;
    glow.current.intensity = 0.12 * v;   // only a hint on the crown: a brightly lit crown swallows the globe
    bulb.current.emissiveIntensity = AL_LIGHT.emissive * v;
  });
  const at = (y) => toWorld([AL.x, y, AL.z]);
  return (
    <group>
      <mesh position={at(AL.crown - 0.006)}><cylinderGeometry args={[0.024, 0.024, 0.012, 20]} /><meshStandardMaterial {...BRASS} /></mesh>
      <mesh position={at((AL.crown + AL.bulb) / 2 + 0.02)}><cylinderGeometry args={[0.003, 0.003, AL.crown - AL.bulb - 0.04, 8]} /><meshStandardMaterial {...BRASS} /></mesh>
      <mesh position={at(AL.bulb + 0.055)}><cylinderGeometry args={[0.013, 0.016, 0.032, 16]} /><meshStandardMaterial {...BRASS} /></mesh>
      <mesh position={at(AL.bulb)}>
        <sphereGeometry args={[0.042, 24, 16]} />
        <meshStandardMaterial ref={bulb} color="#fff3df" emissive="#ffc988" emissiveIntensity={0} roughness={0.25} />
      </mesh>
      <spotLight ref={spot} position={at(AL.bulb - 0.03)} color={WARM} intensity={0} distance={2.4} decay={2} angle={1.05} penumbra={0.9} />
      <pointLight ref={glow} position={at(AL.bulb + 0.02)} color={WARM} intensity={0} distance={0.7} decay={2} />
    </group>
  );
}

// ---- the niches (models/salon.mjs "product_wall"): 0.7 m wide arches, crown 0.8 m above each floor, recessed from the
// wall face (x -4.05) back to x -4.35
const NICHE_Z = [10.0, 11.0, 12.0, 13.0];
const NICHE_BASE = [0.45, 1.35, 2.25];
const N = { x: -4.2, back: -4.336, w: 0.7, h: 0.8, straight: 0.45, depth: 0.3, drop: 0.11 };   // straight: the sides below the arch's curve   // the globe 11 cm under the crown
const NICHES = NICHE_BASE.flatMap((b) => NICHE_Z.map((z) => ({ b, z })));
const NICHE_LIGHT = { emissive: 12, back: 0.85, floor: 0.75, side: 0.9 };

/** A soft light pool, white → clear: centre (cx, cy) in 0…1, radii (rx, ry). */
function poolTexture(cx, cy, rx, ry) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.setTransform(rx / ry, 0, 0, 1, 0, 0);   // an ellipse: a circle stretched
  const grad = g.createRadialGradient((cx * 128) / (rx / ry), cy * 128, 0, (cx * 128) / (rx / ry), cy * 128, ry * 128);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.3, "rgba(255,255,255,0.5)");
  grad.addColorStop(0.75, "rgba(255,255,255,0.1)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128 / (rx / ry), 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function NicheBulbs({ on }) {
  const level = useWarmUp(on, 1200, 0.2);
  const refs = useRef({});
  const parts = useMemo(() => {
    const pool = (map) => new THREE.MeshBasicMaterial({ map, color: WARM, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const brass = new THREE.MeshStandardMaterial(BRASS);
    const parts = {
      cap: [new THREE.CylinderGeometry(0.016, 0.016, 0.01, 16), brass],
      rod: [new THREE.CylinderGeometry(0.0025, 0.0025, N.drop - 0.05, 6), brass],
      socket: [new THREE.CylinderGeometry(0.009, 0.011, 0.022, 12), brass],
      bulb: [new THREE.SphereGeometry(0.026, 20, 14), new THREE.MeshStandardMaterial({ color: "#fff3df", emissive: "#ffc988", emissiveIntensity: 0, roughness: 0.25 })],
      // the bulb's light on the niche's back (brightest just under it) and on its floor (a pool around the products)
      back: [new THREE.PlaneGeometry(N.w, N.h), pool(poolTexture(0.5, 0.18, 0.55, 0.85))],
      floor: [new THREE.PlaneGeometry(N.depth, N.w), pool(poolTexture(0.5, 0.5, 0.6, 0.55))],
    };
    // the sides: only their straight part, brightest just under the curve and clear again at it (no seam where it starts)
    const side = pool(poolTexture(0.5, 0.4, 0.9, 0.4));
    parts.sideA = [new THREE.PlaneGeometry(N.depth, N.straight), side];   // the wall on the niche's nearer-the-door side
    parts.sideB = [new THREE.PlaneGeometry(N.depth, N.straight), side];
    return parts;
  }, []);

  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    const place = (key, pos, rot = [0, 0, 0]) => {
      const mesh = refs.current[key];
      NICHES.forEach(({ b, z }, i) => {
        o.position.set(...toWorld(pos(b, z)));
        o.rotation.set(...rot);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };
    const crown = (b) => b + N.h;
    place("cap", (b, z) => [N.x, crown(b) - 0.005, z]);
    place("rod", (b, z) => [N.x, crown(b) - (N.drop - 0.05) / 2 - 0.005, z]);
    place("socket", (b, z) => [N.x, crown(b) - N.drop + 0.035, z]);
    place("bulb", (b, z) => [N.x, crown(b) - N.drop, z]);
    place("back", (b, z) => [N.back, b + N.h / 2, z], [0, -Math.PI / 2, 0]);                       // faces the room
    place("floor", (b, z) => [N.x, b + 0.003, z], [-Math.PI / 2, 0, 0]);
    place("sideA", (b, z) => [N.x, b + N.straight / 2, z - N.w / 2 + 0.003]);                         // faces into the niche
    place("sideB", (b, z) => [N.x, b + N.straight / 2, z + N.w / 2 - 0.003], [0, Math.PI, 0]);              // lies on the niche floor
  }, []);

  useFrame(({ clock, invalidate }) => {
    const v = level(clock.elapsedTime, invalidate);
    parts.bulb[1].emissiveIntensity = NICHE_LIGHT.emissive * v;
    parts.back[1].opacity = NICHE_LIGHT.back * v;
    parts.floor[1].opacity = NICHE_LIGHT.floor * v;
    parts.sideA[1].opacity = NICHE_LIGHT.side * v;
  });

  return (
    <group userData={{ noReflect: true }}>
      {Object.entries(parts).map(([key, [geo, mat]]) => (
        <instancedMesh key={key} ref={(m) => { refs.current[key] = m; }} args={[geo, mat, NICHES.length]} frustumCulled={false}
          renderOrder={parts[key][1].blending === THREE.AdditiveBlending ? 1 : 0} />
      ))}
    </group>
  );
}

export default function ShelfLights({ on }) {
  return (
    <>
      <AlcoveBulb on={on} />
      <NicheBulbs on={on} />
    </>
  );
}

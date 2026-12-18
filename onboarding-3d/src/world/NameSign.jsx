// The reception sign (the reference pass): the salon's own name, in brass letters on the fluted panel behind the desk.
// It follows what the owner types in step 1 ("SALON DESK" until then) and lights up warmly with the desk lights.
// Flat brass type (drei <Text>, troika-three-text: no extra download beyond the font) with a faint shadow offset behind
// it, so the letters read as standing a centimetre off the wall.
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import * as THREE from "three";
import { useFlow } from "../onboarding/store.js";
import { toWorld } from "./cameras.js";
import { easeInOut } from "./zones.js";

const FONT = "/fonts/cormorant-500.woff";   // Cormorant Garamond 500, from @fontsource (the panels' display face)
const AT = toWorld([-4.405, 2.25, 5.75]);     // on the fluted oak panel (left wall, design Z 3.4 … 6.8), toward the desk, in the front-desk view
const YAW = -Math.PI / 2;                     // facing into the room (design +X, world −X)
const GLOW_MS = 1200;                         // the desk zone's warm-up (zones.js)

function Sign({ name, lit }) {
  const invalidate = useThree((s) => s.invalidate);
  const brass = useMemo(() => new THREE.MeshStandardMaterial({ color: "#c9a865", metalness: 0.85, roughness: 0.3, emissive: "#ffc98a", emissiveIntensity: 0 }), []);
  const shade = useMemo(() => new THREE.MeshBasicMaterial({ color: "#3a2a1e", transparent: true, opacity: 0.28, depthWrite: false }), []);
  const glow = useRef({ from: 0, to: 0, t0: 0, value: 0 });
  useEffect(() => {
    const g = glow.current;
    g.from = g.value; g.to = lit ? 1 : 0; g.t0 = performance.now();
    invalidate();
  }, [lit, invalidate]);
  useFrame(() => {
    const g = glow.current;
    if (g.value === g.to) return;
    const k = Math.min(1, (performance.now() - g.t0) / GLOW_MS);
    g.value = k >= 1 ? g.to : g.from + (g.to - g.from) * easeInOut(k);
    brass.emissiveIntensity = 0.32 * g.value;
    invalidate();
  });
  const text = (name || "Salon Desk").trim().toUpperCase().slice(0, 40);
  const common = { font: FONT, fontSize: 0.155, letterSpacing: 0.16, anchorX: "center", anchorY: "middle", maxWidth: 1.9, lineHeight: 1.25, textAlign: "center" };
  return (
    <group position={AT} rotation={[0, YAW, 0]}>
      <Text {...common} material={shade} position={[0.012, -0.014, -0.006]}>{text}</Text>
      <Text {...common} material={brass}>{text}</Text>
    </group>
  );
}

/** name: overrides the store's salon name (the look-dev page's ?name=); lit: the desk zone is on */
export default function NameSign({ name, lit }) {
  const typed = useFlow((s) => s.draft.business.salonName);
  return (
    <Suspense fallback={null}>
      <Sign name={name ?? typed} lit={lit} />
    </Suspense>
  );
}

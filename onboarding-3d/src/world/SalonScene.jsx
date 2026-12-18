// The 3D salon: the model with real (photo-scanned) finishes, its light, and the four light zones that warm up as the
// owner finishes each step. Light (realism pass): a small built-in studio for reflections and fill, the sun through
// the arched back window casting soft shadows (drawn once), a daylight panel in the window (desktop), the zone lamps,
// and soft contact shadows under everything. The "camera" (occlusion, glow, tone mapping) is Post.jsx.
// Used by the onboarding (World.jsx) and the look-dev room (LookDev.jsx). It never owns the camera.
import { lazy, memo, Suspense, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, useGLTF, useTexture } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ZONES, ZONE_IDS, ON_EMISSIVE, easeInOut } from "./zones.js";
import { toWorld } from "./cameras.js";
import { applyFinish, TEXTURE_STRENGTH, useScans } from "./finishes.js";
import { applyScheme, DEFAULT_SCHEME } from "./schemes.js";
import { useRoomReflections } from "./reflections.js";
import Props from "./Props.jsx";
// the reception sign: its text renderer (troika) is ~45 KB, so it loads as its own chunk after the salon
const NameSign = lazy(() => import("./NameSign.jsx"));

const WindowLight = lazy(() => import("./WindowLight.jsx"));   // desktop only, its own download

export const MODEL_URL = "/models/salon.glb";
const WINDOW_VIEW_URL = "/textures/window-view.webp";
const KEEP_APART = new Set(["ceiling", "floor", "forecourt"]);   // not merged with others of the same material
const DOOR_HINGE = { door_l: -1.3, door_r: 1.3 };
const DOOR_MAX_RAD = (75 * Math.PI) / 180;
const MORNING = new THREE.Color("#fff8f0");
const LATE = new THREE.Color("#ffd6a0");

/** UVs for the window plane from its own X/Y extent (the picture fills the opening, arch included). */
function windowUV(geo) {
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox, p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[2 * i] = (p.getX(i) - min.x) / (max.x - min.x);
    uv[2 * i + 1] = (p.getY(i) - min.y) / (max.y - min.y);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}



/**
 * The model, prepared once:
 *  - every part that shares a material is merged into one mesh (≈ 30 draw calls instead of ~140; performance.md),
 *    except the floor (it gets its own travertine texture), forecourt and ceiling;
 *  - the whole salon is mirrored in X (design "right" = three.js −X, see cameras.js toWorld);
 *  - colours fixed: the model stores sRGB values that three.js reads as linear (everything came out paler and flatter);
 *  - finishes: the photo-scans (or code textures) on every material that has one;
 *  - shadows: every solid piece casts and receives the sun's shadow (not glass, the sky, or the light fittings);
 *  - fittings start off, glass doesn't write depth.
 */
function fixColourSpace(m) {
  if (m.userData.cs) return;
  m.userData.cs = true;
  m.color?.convertSRGBToLinear();
  m.emissive?.convertSRGBToLinear();
}
function useSalon(scans, view) {
  const { scene } = useGLTF(MODEL_URL);
  return useMemo(() => {
    scene.updateMatrixWorld(true);
    const buckets = new Map();
    const doorLeaves = { door_l: [], door_r: [] };
    let niche = null;   // the product wall gets its own copy of travertine, so a colour scheme can paint it alone
    scene.traverse((o) => {
      if (!o.isMesh) return;
      fixColourSpace(o.material);
      let material = o.material;
      if (o.name === "product_wall") {
        if (!niche) {
          niche = Object.assign(material.clone(), { name: "niche" });
          niche.userData = { cs: true };   // clone() copies the stone's finish flag but not its shader patch; start clean
        }
        material = niche;
      }
      const doorSide = o.name.startsWith("door_l_") ? "door_l" : o.name.startsWith("door_r_") ? "door_r" : null;
      const g = o.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
      g.applyMatrix4(o.matrixWorld);
      if (doorSide) {
        g.translate(-DOOR_HINGE[doorSide], 0, 0);   // put hinge axis on local x = 0
        doorLeaves[doorSide].push({ material, geometry: g, name: o.name });
        return;
      }
      const key = `${material.uuid}${KEEP_APART.has(o.name) ? `:${o.name}` : ""}`;
      if (!buckets.has(key)) buckets.set(key, { material, apart: KEEP_APART.has(o.name), part: o.name, geos: [] });
      buckets.get(key).geos.push(g);
    });
    const group = new THREE.Group();
    group.scale.x = -1;
    group.position.y = -0.005;   // the floor sits 5 mm under y = 0, where the floor shadow lies (see FloorShadows)
    const mats = {};   // the light fittings and the sky, which the zones animate
    const all = {};    // every material by name, for the colour schemes
    for (const { material: m, part, geos } of buckets.values()) {
      const allIndexed = geos.every((g) => g.index);
      const merged = mergeGeometries(allIndexed ? geos : geos.map((g) => (g.index ? g.toNonIndexed() : g)), false);
      if (part === "floor" && !m.userData.floorReady) {
        m.userData.floorReady = true;
        m.color.set("#e9dcc7");   // the travertine floor's colour; slabs, joints and stone come from finishes.js "floor"
      }
      all[m.name] = m;
      applyFinish(m, m.name, scans);   // travertine, plaster, walnut, leather, bouclé, brushed brass… (finishes.js)
      const isLight = m.name.startsWith("light_");
      if (isLight) { m.emissiveIntensity = 0; mats[m.name] = m; }
      if (m.name === "sky") {
        // the arched window shows a soft garden (tools/fetch-window.sh) instead of a flat white glow
        mats.sky = m;
        windowUV(merged);
        view.colorSpace = THREE.SRGBColorSpace;   // a photo: colours, not data
        m.map = view; m.emissiveMap = view;
        m.color.set("#ffffff"); m.emissive.set("#ffffff");
        m.emissiveIntensity = 1;
        m.needsUpdate = true;
      }
      if (m.transparent) m.depthWrite = false;
      if (m.name === "mirror") m.envMapIntensity = 1.3;
      const mesh = new THREE.Mesh(merged, m);
      mesh.name = m.name;
      const solid = !m.transparent && !isLight && m.name !== "sky";
      mesh.castShadow = solid;
      mesh.receiveShadow = solid;
      group.add(mesh);
    }
    const hinges = {};
    for (const side of ["door_l", "door_r"]) {
      const hinge = new THREE.Group();
      hinge.name = side;
      hinge.position.set(DOOR_HINGE[side], 0, 0);
      for (const { material, geometry, name } of doorLeaves[side]) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = name;
        const solid = !material.transparent;
        mesh.castShadow = solid;
        mesh.receiveShadow = solid;
        hinge.add(mesh);
      }
      group.add(hinge);
      hinges[side] = hinge;
    }
    return { group, mats, all, doorL: hinges.door_l, doorR: hinges.door_r, drawables: group.children.length };
  }, [scene, scans, view]);
}

/** Light levels (tuned by eye on the look-dev page). */
// sunlight is far brighter than the room's ambient light: that contrast is what makes the window patch read as sun
// realism pass 2: the window light a little lower (Mohamed: "too bright")
const SUN = { base: 7.5, late: 1.0 };
const FILL = { hemi: 0.22, env: 0.5, window: 2.4 };

/**
 * The mood: how the room's daylight weighs against its lamps (the landing page, 2026-12-15: Mohamed found the room
 * too bright for the lights to read). Multipliers on the levels above:
 *   ambient  the sky dome and the room's reflections (what lights everything evenly)
 *   sun      the sun and the window's light spill        sky   the view through the window
 *   lamps    the zones' lights (pools on the floor, the mirrors, the shelves)   glow  the fittings' own glow
 *   warm     0…1: the sky dome's colour from daylight white towards lamplight amber (dim neutral light reads grey)
 *   glowBy   { [fitting material]: multiplier } on top of glow (the landing page softens the alcove's back)
 * MOOD_DAY is the onboarding's look, unchanged. The object is read every frame, so a page may change it in place.
 */
export const MOOD_DAY = { ambient: 1, sun: 1, sky: 1, lamps: 1, glow: 1, warm: 0 };
const HEMI_SKY = new THREE.Color("#fffaf3"), HEMI_SKY_WARM = new THREE.Color("#ffcf98");
const HEMI_GROUND = new THREE.Color("#d9cbb6"), HEMI_GROUND_WARM = new THREE.Color("#c08d5c");

/** The sun never moves, so its shadow is drawn once (and again only if asked), not every frame. */
function ShadowsOnce() {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [gl, invalidate]);
  return null;
}

/** Warms each zone's fittings and lamps up (or down) when the zone is switched; staggered inside the zone. */
function Zones({ mats, lit, sun, quality, mood = MOOD_DAY, windowShine }) {
  const moodRef = useRef(mood);
  moodRef.current = mood;
  const lampRefs = useRef({});
  const sunRef = useRef();
  const hemiRef = useRef();
  const state = useRef(Object.fromEntries(ZONE_IDS.map((id) => [id, { target: 0, from: 0, t0: 0, value: 0 }])));
  const sunState = useRef({ value: sun, target: sun });
  const scene = useThree((s) => s.scene);
  const windowLevel = useRef(FILL.window);

  useLayoutEffect(() => {
    sunRef.current.target.position.set(...toWorld([0, 0, 11]));
    sunRef.current.target.updateMatrixWorld();
    // spotlights aim at their own point (the backwash basins)
    ZONE_IDS.forEach((id) => ZONES[id].points.forEach((p, i) => {
      const l = lampRefs.current[`${id}-${i}`];
      if (l?.isSpotLight) { l.target.position.set(...toWorld(p.aim)); l.target.updateMatrixWorld(); }
    }));
  }, []);

  useFrame(({ clock, invalidate }, dt) => {
    const now = clock.elapsedTime;
    const md = moodRef.current;
    let warmth = 0;
    let ramping = false;   // on-demand rendering: keep asking for frames until every ramp has finished   // how much of the salon is lit, 0…1 (the four zones, eased)
    for (const id of ZONE_IDS) {
      const z = ZONES[id];
      const st = state.current[id];
      const target = lit[id] ? 1 : 0;
      if (target !== st.target) { st.from = st.value; st.target = target; st.t0 = now; }
      const level = (delay) => st.from + (st.target - st.from) * easeInOut((now - st.t0 - delay) / (z.ms / 1000));
      st.value = level(0);
      if (now - st.t0 < z.ms / 1000 + 0.6 && st.t0 > 0) ramping = true;
      warmth += st.value / ZONE_IDS.length;
      for (const m of z.mats) if (mats[m.name]) mats[m.name].emissiveIntensity = ON_EMISSIVE * (m.gain ?? 1) * level(m.delay) * md.glow * (md.glowBy?.[m.name] ?? 1);
      z.points.forEach((p, i) => { const l = lampRefs.current[`${id}-${i}`]; if (l) l.intensity = p.intensity * level(p.delay) * md.lamps; });
    }
    // the sun: morning → late morning; "open" pushes it all the way
    const s = sunState.current;
    s.target = lit.open ? 1 : sun;
    s.value += (s.target - s.value) * (1 - Math.exp(-3.5 * Math.min(dt, 0.1)));   // settles in ~1.5 s at any frame rate
    if (sunRef.current) { sunRef.current.color.copy(MORNING).lerp(LATE, s.value); sunRef.current.intensity = (SUN.base + SUN.late * s.value) * md.sun; }
    // the room itself: a quiet, slightly dim morning before opening, filling up as each part comes on
    if (hemiRef.current) {
      hemiRef.current.intensity = (FILL.hemi + 0.1 * warmth + 0.08 * s.value) * md.ambient;
      hemiRef.current.color.copy(HEMI_SKY).lerp(HEMI_SKY_WARM, md.warm ?? 0);
      hemiRef.current.groundColor.copy(HEMI_GROUND).lerp(HEMI_GROUND_WARM, md.warm ?? 0);
    }
    scene.environmentIntensity = (FILL.env + 0.22 * warmth) * md.ambient;
    windowLevel.current = FILL.window * (0.85 + 0.4 * s.value) * md.sun;
    if (mats.sky) mats.sky.emissiveIntensity = (0.55 + 0.65 * s.value) * md.sky;
    if (ramping || Math.abs(s.target - s.value) > 0.002) invalidate();
  });

  return (
    <>
      <hemisphereLight ref={hemiRef} args={["#fffaf3", "#d9cbb6", FILL.hemi]} />
      {/* the sun, low through the arched back window: its frame and mullions throw the window's shape across the
          floor and the backwash. The shadow is soft (PCF radius) and drawn once (ShadowsOnce). */}
      <directionalLight ref={sunRef} position={toWorld([2.2, 6.5, 26])} intensity={SUN.base} color="#fff3e3" castShadow
        shadow-mapSize={quality === "high" ? [2048, 2048] : [1024, 1024]} shadow-radius={quality === "high" ? 5 : 3}
        shadow-bias={-0.0004} shadow-normalBias={0.025}
        shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9}
        shadow-camera-near={2} shadow-camera-far={40} />
      {/* daylight spilling from the window into the back of the room (desktop: area lights cost more) */}
      {quality === "high" && <Suspense fallback={null}><WindowLight level={() => windowLevel.current} shine={windowShine} /></Suspense>}
      {ZONE_IDS.flatMap((id) => ZONES[id].points.map((p, i) => {
        const key = `${id}-${i}`, ref = (el) => { lampRefs.current[key] = el; };
        return p.kind === "spot"
          ? <spotLight key={key} ref={ref} position={toWorld(p.pos)} color={p.color} intensity={0} distance={p.distance} decay={2} angle={p.angle} penumbra={p.penumbra} />
          : <pointLight key={key} ref={ref} position={toWorld(p.pos)} color={p.color} intensity={0} distance={p.distance} decay={2} />;
      }))}
    </>
  );
}

/**
 * The salon. Props:
 *   lit       { desk, stations, products, open } — which zones are on (they warm up when switched)
 *   sun       0 (morning) … 1 (late morning)
 *   quality   "high" | "low" (phones: a coarser shadow pass)
 *   scheme    a colour scheme id from schemes.js (default: walnut, Mohamed's pick; "champagne" = the model's own colours)
 *   textures  surface textures on (true) or plain (false)
 *   signName  the reception sign's text (look-dev ?name=); otherwise the salon name typed in step 1
 *   propPlaces  move props for a page (Props.jsx `place`)
 *   nicheProducts  the 36 bottles and jars in the product wall's niches (false: the landing page fills them itself)
 *   mood      daylight against lamps (MOOD_DAY above; the landing page dims the day so its lamps glow)
 *   windowShine  false: the floor and mirrors reflect the arched window itself, not the light panel in it (WindowLight.jsx)
 */
export default function SalonScene({ lit, sun = 0.25, quality = "high", scheme = DEFAULT_SCHEME, textures = true, signName, nicheProducts = true, propPlaces, mood = MOOD_DAY, windowShine = true, doors = 1, onReady }) {
  const scans = useScans(quality === "low");
  const view = useTexture(WINDOW_VIEW_URL);
  const { group, mats, all, doorL, doorR, drawables } = useSalon(scans, view);
  const invalidate = useThree((s) => s.invalidate);
  const doorsRef = useRef(doors);
  doorsRef.current = doors;
  const syncDoors = () => {
    const raw = typeof doorsRef.current === "function" ? doorsRef.current() : doorsRef.current;
    const rad = Math.max(0, Math.min(1, raw)) * DOOR_MAX_RAD;
    if (doorL) doorL.rotation.y = -rad;
    if (doorR) doorR.rotation.y = rad;
  };
  useLayoutEffect(() => { syncDoors(); invalidate(); }, [doorL, doorR, doors, invalidate]);
  useFrame(syncDoors);
  // the room's own reflection: mirrors, brass, ceramics and (the reference pass) the glossy floor
  const reflective = useMemo(() => ["mirror", "champagne", "ceramic", "floor"].map((n) => all[n]).filter(Boolean), [all]);
  const mirrors = useMemo(() => group.children.filter((m) => m.name === "mirror"), [group]);
  useRoomReflections({ materials: reflective, hide: mirrors, lit, size: quality === "high" ? 256 : 128 });
  useLayoutEffect(() => { onReady?.({ drawables }); }, [drawables, onReady]);
  useLayoutEffect(() => { applyScheme(all, scheme); invalidate(); }, [all, scheme, invalidate]);
  useLayoutEffect(() => {
    for (const name of ["amber", "frosted"]) { const m = group.getObjectByName(name); if (m) m.visible = nicheProducts; }   // the niche bottles and jars
    invalidate();
  }, [group, nicheProducts, invalidate]);
  useLayoutEffect(() => { TEXTURE_STRENGTH.value = textures ? 1 : 0; invalidate(); }, [textures, invalidate]);
  useLayoutEffect(() => { invalidate(); }, [mood, invalidate]);
  return (
    <>
      <color attach="background" args={["#EEE6DA"]} />
      <fog attach="fog" args={["#EEE6DA", 20, 48]} />
      {/* the light studio the materials reflect: a warm room tone, a soft ceiling panel, a floor bounce (so the
          ceiling isn't black), the arched window, the open doors and two long side washes — baked once */}
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#d3ccc1"]} />
        <Lightformer form="rect" intensity={1.4} position={[0, 4.4, 8]} rotation-x={Math.PI / 2} scale={[8, 15, 1]} color="#fffaf4" />
        <Lightformer form="rect" intensity={2.4} position={[0, 0.1, 8]} rotation-x={-Math.PI / 2} scale={[9, 16, 1]} color="#f1e8db" />
        <Lightformer form="rect" intensity={2.5} position={toWorld([0, 2.2, 17.5])} scale={[3, 3.6, 1]} color="#fff2dc" />
        <Lightformer form="rect" intensity={2} position={toWorld([0, 2.0, -3])} rotation-y={Math.PI} scale={[4, 3.5, 1]} color="#fffaf2" />
        <Lightformer form="rect" intensity={0.8} position={[-4.4, 2, 8]} rotation-y={Math.PI / 2} scale={[14, 3, 1]} color="#f3e6d2" />
        <Lightformer form="rect" intensity={0.8} position={[4.4, 2, 8]} rotation-y={-Math.PI / 2} scale={[14, 3, 1]} color="#f3e6d2" />
      </Environment>
      <primitive object={group} />
      <Props phone={quality === "low"} place={propPlaces} />
      <Suspense fallback={null}><NameSign name={signName} lit={!!lit.desk} /></Suspense>
      <Zones mats={mats} lit={lit} sun={sun} quality={quality} mood={mood} windowShine={windowShine} />
      <ShadowsOnce />
      <FloorShadows quality={quality} />
    </>
  );
}

/**
 * Soft floor shadows: one blurred top-down pass of everything up to 1.25 m, made once at load and then frozen. It
 * grounds every piece and gently darkens the floor along the wall bases.
 * Must stay at the world origin: drei blurs it by drawing a plane fixed at the origin through the shadow camera, so
 * any offset (even 4 mm up, or 8 m along the room) blurs nothing and the shadow comes out empty. Hence a square
 * centred on the door that reaches the back wall, and the salon lowered 5 mm so the shadow lies on the floor.
 * memo: a re-render would redraw it; nothing it depends on ever changes.
 */
const FloorShadows = memo(function FloorShadows({ quality }) {
  return (
    <ContactShadows position={[0, 0, 0]} scale={[10, 34]} far={1.25} frames={1} color="#4f3d2b"
      opacity={0.95} blur={quality === "high" ? 2.0 : 1.8} resolution={quality === "high" ? 1024 : 512} />
  );
});

useGLTF.preload(MODEL_URL);

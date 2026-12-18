// The landing page's two devices (models: models/devices.mjs → public/models/devices.glb, sizes in deviceKit.js):
//   the laptop on the reception counter: its lid opens as the camera settles on the desk and closes as it leaves;
//   the iPad, held: it rides on the camera (a child of it, so it never lags), rises in front of the station row, moves
//   to the right for the menu and lowers at the end.
// Their screens are real markup (drei <Html transform>) sized so the text is about 1:1 when the camera is at rest:
// decorative (aria-hidden, no pointer events), the page's captions carry the meaning. Everything follows the scroll.
import { useEffect, useMemo, useRef } from "react";
import { createPortal, useFrame, useThree } from "@react-three/fiber";
import { Html, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { LAPTOP, LAPTOP_AT, TABLET } from "../world/deviceKit.js";
import { toWorld } from "../world/cameras.js";
import { landing, onP, span } from "./landingStore.js";
import { fillDistance, lidAt, TABLET_FILL, tabletAt } from "./story.js";
import DayView from "./screens/DayView.jsx";
import TabletScreen from "./screens/TabletScreen.jsx";

const URL = "/models/devices.glb";
const CSS_PX = 0.025;   // drei Html transform: one CSS pixel is 0.025 world units × the group's scale

/** Sculta stores sRGB colours that three.js reads as linear (as in SalonScene). */
function fixColour(m) {
  if (m.userData.cs) return;
  m.userData.cs = true;
  m.color?.convertSRGBToLinear();
  m.emissive?.convertSRGBToLinear();
}

/** One mesh per material for every mesh under `root` (skipping `skip`), in `space`'s own coordinates. */
function mergeInto(root, space, skip) {
  root.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(space.matrixWorld).invert();
  const buckets = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (let p = o.parent; p; p = p.parent) if (p === skip) return;
    fixColour(o.material);
    const g = o.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const list = buckets.get(o.material) ?? [];
    list.push(g.index ? g : g);
    buckets.set(o.material, list);
  });
  const group = new THREE.Group();
  for (const [m, geos] of buckets) {
    const all = geos.every((g) => g.index) ? geos : geos.map((g) => (g.index ? g.toNonIndexed() : g));
    if (m.name === "dev_screen") m.emissiveIntensity = 0.04;   // a dark display (the page draws on top of it)
    const mesh = new THREE.Mesh(mergeGeometries(all, false), m);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/** A screen's markup, faded by a value from the scroll (0 hidden … 1 shown). */
function Fader({ fade, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const set = (p) => { const k = fade(p); if (ref.current) { ref.current.style.opacity = String(k); ref.current.style.visibility = k > 0.01 ? "visible" : "hidden"; } };
    set(landing.p);
    return onP(set);
  }, [fade]);
  return <div ref={ref} style={{ opacity: 0, visibility: "hidden" }}>{children}</div>;
}

function Laptop() {
  const { scene } = useGLTF(URL);
  const invalidate = useThree((s) => s.invalidate);
  const { root, lid } = useMemo(() => {
    const src = scene.getObjectByName("laptop");
    const srcLid = src.getObjectByName("lid");
    const root = new THREE.Group();
    root.add(mergeInto(src, src, srcLid));
    const lid = new THREE.Group();
    lid.position.copy(srcLid.position);   // the hinge
    lid.add(mergeInto(srcLid, srcLid, null));
    root.add(lid);
    root.position.set(...toWorld([LAPTOP_AT.x, LAPTOP_AT.y - 0.005, LAPTOP_AT.z]));   // the salon sits 5 mm low
    root.rotation.y = (-LAPTOP_AT.face * Math.PI) / 180;
    return { root, lid };
  }, [scene]);
  useEffect(() => onP((p) => { lid.rotation.x = (lidAt(p) * Math.PI) / 180; }), [lid]);
  if (import.meta.env.DEV) window.__lpLid = lid;
  useEffect(() => { lid.rotation.x = (lidAt(landing.p) * Math.PI) / 180; invalidate(); }, [lid, invalidate]);
  const scale = LAPTOP.display.w / (LAPTOP.css.w * CSS_PX);
  const shown = useMemo(() => (p) => {
    const open = (LAPTOP.closed - lidAt(p)) / (LAPTOP.closed - (-10));
    return span(open, 0.8, 1);
  }, []);
  return (
    <>
      <primitive object={root} />
      {createPortal(
        <Html transform pointerEvents="none" scale={scale} position={[0, LAPTOP.display.cy, LAPTOP.lid.t + 0.0011 - 0.004 + 0.0008]} zIndexRange={[4, 0]}>
          <Fader fade={shown}>
            <div className="screen screen--laptop" style={{ width: LAPTOP.css.w, height: LAPTOP.css.h }} aria-hidden="true"><DayView /></div>
          </Fader>
        </Html>,
        lid,
      )}
    </>
  );
}

function Tablet() {
  const { scene } = useGLTF(URL);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const group = useMemo(() => {
    const src = scene.getObjectByName("tablet");
    const g = new THREE.Group();
    g.add(mergeInto(src, src, null));
    g.userData.noReflect = true;   // the room's reflection picture never shows a floating iPad
    g.visible = false;
    return g;
  }, [scene]);
  useEffect(() => { camera.add(group); return () => { camera.remove(group); }; }, [camera, group]);
  if (import.meta.env.DEV) window.__lpTablet = group;
  // the held pose, every frame (after the camera has moved: LandingRig runs first)
  useFrame(() => {
    const { shown, right } = tabletAt(landing.p);
    group.visible = shown > 0.001;
    if (!group.visible) return;
    const fov = camera.fov;
    const aspect = size.width / size.height;
    const share = TABLET_FILL.centre + (TABLET_FILL.right - TABLET_FILL.centre) * right;
    const d = fillDistance(TABLET.display.h, share, fov);
    const halfW = d * Math.tan((fov * Math.PI) / 360) * aspect, halfH = d * Math.tan((fov * Math.PI) / 360);
    const xCentre = 0.03 * halfW, xRight = halfW - TABLET.w / 2 - 0.07 * halfW;
    const e = shown * shown * (3 - 2 * shown);
    group.position.set(xCentre + (xRight - xCentre) * right, 0.07 * halfH - (1 - e) * (halfH + TABLET.h), -d);
    group.rotation.set(-(1 - e) * 0.7, (1 - e) * 0.15, 0);
  });
  const scale = TABLET.display.w / (TABLET.css.w * CSS_PX);
  const px = TABLET.css.w / TABLET.display.w;   // page pixels per metre of screen
  // the black border is drawn with the page too: the mirrors' glow spills over the 3D one and made its corners look uneven
  const look = { width: TABLET.css.w, height: TABLET.css.h, borderRadius: TABLET.display.r * px, boxShadow: `0 0 0 ${TABLET.border * px}px #0c0906` };
  const shown = useMemo(() => (p) => span(tabletAt(p).shown, 0.85, 1), []);
  return createPortal(
    <Html transform pointerEvents="none" scale={scale} position={[0, 0, TABLET.t / 2 + 0.0016]} zIndexRange={[6, 5]}>
      <Fader fade={shown}>
        <div className="screen screen--tablet" style={look} aria-hidden="true"><TabletScreen /></div>
      </Fader>
    </Html>,
    group,
  );
}

export default function Devices() {
  return (
    <>
      <Laptop />
      <Tablet />
    </>
  );
}

useGLTF.preload(URL);

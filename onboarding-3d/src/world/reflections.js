// Mirrors, brass and ceramics reflect *this salon*, not a grey studio (realism pass): a 360° picture of the room is
// taken from the station row and becomes their reflection. It is retaken whenever the lights change (once the zone
// has finished warming up), so the mirrors show the lamps coming on. Six small renders each time; never per frame.
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { toWorld } from "./cameras.js";
import { ROOM_BOX } from "./finishes.js";

const CAPTURE_AT = toWorld([2.7, 1.45, 10.2]);   // between the chairs and the mirrors, at seated eye height
ROOM_BOX.capture.set(...CAPTURE_AT);              // the glossy floor's box projection starts its rays from here
const SETTLE_MS = 2300;                           // after a light change: the longest zone ramp, plus a little

/**
 * materials  the materials that should reflect the room (by reference)
 * hide       meshes to hide while the picture is taken (the mirrors themselves; also anything marked
 *            userData.noReflect, such as the walkers: a still picture of someone mid-stride would look frozen)
 * lit        the zones that are on: a change schedules a new picture
 */
export function useRoomReflections({ materials, hide, lit, size = 256 }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  const { rt, cam } = useMemo(() => {
    const target = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const camera = new THREE.CubeCamera(0.05, 40, target);
    camera.position.set(...CAPTURE_AT);
    return { rt: target, cam: camera };
  }, [size]);
  const due = useRef(0);   // when the next picture should be taken (performance.now), 0 = none

  // the first picture right away, then one after every light change has settled
  const key = JSON.stringify(lit);
  const first = useRef(true);
  useEffect(() => {
    const wait = first.current ? 0 : SETTLE_MS;
    first.current = false;
    due.current = performance.now() + wait;
    const t = setTimeout(() => invalidate(), wait + 16);   // sleep until it's due: no frames drawn while waiting
    invalidate();
    return () => clearTimeout(t);
  }, [key, invalidate]);
  useEffect(() => () => rt.dispose(), [rt]);

  useFrame(() => {
    if (!due.current) return;
    if (performance.now() < due.current) return;
    due.current = 0;
    const out = [...hide];
    scene.traverse((o) => { if (o.userData.noReflect && o.visible) out.push(o); });
    out.forEach((m) => { m.visible = false; });
    cam.update(gl, scene);
    out.forEach((m) => { m.visible = true; });
    for (const m of materials) {
      if (m.envMap !== rt.texture) { m.envMap = rt.texture; m.needsUpdate = true; }
    }
    invalidate();
  });
}

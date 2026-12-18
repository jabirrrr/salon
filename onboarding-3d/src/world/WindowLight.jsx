// Daylight spilling from the arched window into the back of the room: a soft panel of light in the window opening
// (desktop only). Its own download: three.js's area-light tables are ~100 KB gzipped, and phones never use them.
import { useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { UniformsLib } from "three";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { toWorld } from "./cameras.js";

RectAreaLightUniformsLib.init();

/**
 * level()  the intensity to use this frame (the zones and the sun drive it)
 * shine    false: only its soft light. The panel is a plain rectangle, so shiny surfaces mirrored a rectangle: the glossy
 *          floor under an arched window, and blank white panes in the mirrors. Without it they show the window itself,
 *          arch, bars and garden, from the room's reflection picture (reflections.js).
 */
export default function WindowLight({ level, shine = true }) {
  const ref = useRef();
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    if (shine) return;
    // this table holds only the strength of an area light's shine (three.js, RE_Direct_RectArea); this is the page's one area light
    for (const t of [UniformsLib.LTC_FLOAT_2, UniformsLib.LTC_HALF_2]) { t.image.data.fill(0); t.needsUpdate = true; }
  }, [shine]);
  useLayoutEffect(() => { ref.current.lookAt(...toWorld([0, 1.1, 9])); invalidate(); }, [invalidate]);
  useFrame(() => { if (ref.current) ref.current.intensity = level(); });
  return <rectAreaLight ref={ref} position={toWorld([0, 2.3, 15.8])} width={2.3} height={3.3} color="#fff1dc" intensity={level()} />;
}

// 3D or still pictures? Decided before the 3D code is even downloaded (adapted from cinematic-onboarding/src/film/env.js
// and immersive-onboarding/src/stage/capability.js). Still pictures when: no WebGL, data saver, a 2g/3g connection,
// a low-power device, the 3D failed earlier, or the prototype switch says so. "?mode=3d" forces 3D for testing.
import { useEffect, useState } from "react";
import { useFlow } from "../onboarding/store.js";

const MQ_REDUCE = "(prefers-reduced-motion: reduce)";
const MQ_PHONE = "(max-width: 767px)";

function useQuery(query) {
  const [on, setOn] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const f = () => setOn(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, [query]);
  return on;
}
export const usePhone = () => useQuery(MQ_PHONE);

let webgl = null;
function hasWebGL() {
  if (webgl !== null) return webgl;
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") ?? c.getContext("webgl");
    webgl = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();   // give the probe's context back straight away
  } catch { webgl = false; }
  return webgl;
}

// The browser's "3g" is a guess, mostly from how long answers take: a busy computer or a good 4G connection with slow
// answers gets it too. So it counts only when the measured speed (Mbps) is low as well.
const reallySlow = (c) => ["slow-2g", "2g"].includes(c?.effectiveType) || (c?.effectiveType === "3g" && c.downlink < 0.7);

/** once: judge the connection that way, when the page opens, and keep to it (the landing page). Otherwise every render asks
 *  again and "3g" is enough for still pictures: a guess that changes mid-visit takes the 3D away. */
export function useEnv({ once = false } = {}) {
  const forceMode = useFlow((s) => s.forceMode);
  const forceReduce = useFlow((s) => s.forceReduce);
  const failed = useFlow((s) => s.threeFailed);
  const osReduce = useQuery(MQ_REDUCE);
  const phone = useQuery(MQ_PHONE);
  const reduce = forceReduce || osReduce;
  const conn = navigator.connection;
  const saveData = !!conn?.saveData;
  const [slowAtFirst] = useState(() => reallySlow(conn));
  const slow = once ? slowAtFirst : ["slow-2g", "2g", "3g"].includes(conn?.effectiveType);
  // Chrome / Android report these; Safari does not (then 3D is simply allowed). deviceMemory is capped at 8.
  const lowPower = (typeof navigator.deviceMemory === "number" && navigator.deviceMemory < 4)
    || (typeof navigator.hardwareConcurrency === "number" && navigator.hardwareConcurrency < 4);

  let reason = null;
  if (forceMode === "stills") reason = "switched to still pictures";
  else if (failed) reason = `3D stopped: ${failed}`;
  else if (!hasWebGL()) reason = "no WebGL on this device";
  else if (forceMode !== "3d") {
    if (saveData) reason = "data saver";
    else if (slow) reason = "slow connection";
    else if (lowPower) reason = "low-power device";
  }
  return { threeD: reason === null, reason, reduce, phone };
}

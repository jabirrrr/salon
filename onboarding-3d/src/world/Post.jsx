// The "camera" of the salon (realism pass): what turns a clean 3D render into a photograph-like image.
//   high (desktop)  the post chain (PostChain.jsx): occlusion, glow, Neutral tone mapping, vignette, grain, SMAA.
//                   It is its own download (~260 KB gzipped): the salon shows first with the same tone curve, and the
//                   chain joins a moment later.
//   low (phones)    no chain, never downloaded: the renderer's own Neutral tone mapping only
// Neutral keeps the warm creams, the travertine and the cognac true (AgX greyed them; ACES pushed them orange).
import { lazy, Suspense } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

const PostChain = lazy(() => import("./PostChain.jsx"));
const RENDERER_CURVES = { agx: THREE.AgXToneMapping, neutral: THREE.NeutralToneMapping, aces: THREE.ACESFilmicToneMapping };

/** The renderer's own tone mapping (phones, and desktops until the chain has loaded). */
function RendererToneMapping({ mode, exposure }) {
  const gl = useThree((s) => s.gl);
  useFrame(() => {
    if (gl.toneMapping !== mode) gl.toneMapping = mode;
    if (gl.toneMappingExposure !== exposure) gl.toneMappingExposure = exposure;
  });
  return null;
}

export default function Post({ tier = "high", exposure = 1.1, curve = "neutral", bloom }) {
  const own = <RendererToneMapping mode={RENDERER_CURVES[curve] ?? THREE.NeutralToneMapping} exposure={exposure} />;
  if (tier !== "high") return own;
  return (
    <Suspense fallback={own}>
      <PostChain exposure={exposure} curve={curve} bloom={bloom} />
    </Suspense>
  );
}

// The desktop post chain (loaded separately by Post.jsx, so phones never download it): soft occlusion in corners and
// under furniture (N8AO), a glow around the lit fittings (bloom on anything brighter than white), Neutral tone
// mapping, a light vignette, faint grain, SMAA edges. Rendering stays on demand.
import { useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Bloom, EffectComposer, N8AO, Noise, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";

/** Keeps the renderer's tone mapping as this tier needs it (R3F sets ACES when the canvas is created). */
export function RendererToneMapping({ mode, exposure }) {
  const gl = useThree((s) => s.gl);
  useFrame(() => {
    if (gl.toneMapping !== mode) gl.toneMapping = mode;
    if (gl.toneMappingExposure !== exposure) gl.toneMappingExposure = exposure;
  });
  return null;
}

export const CURVES = { agx: [THREE.AgXToneMapping, ToneMappingMode.AGX], neutral: [THREE.NeutralToneMapping, ToneMappingMode.NEUTRAL], aces: [THREE.ACESFilmicToneMapping, ToneMappingMode.ACES_FILMIC] };

// bloom: { intensity, threshold, radius } (the landing page lets its lamps glow more); default as tuned for the onboarding
const BLOOM = { intensity: 0.45, threshold: 1.15, radius: 0.65 };

export default function PostChain({ exposure, curve, bloom }) {
  const b = { ...BLOOM, ...bloom };
  const passCurve = (CURVES[curve] ?? CURVES.neutral)[1];
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [invalidate]);   // draw a frame with the chain as soon as it arrives
  return (
    <>
      <RendererToneMapping mode={THREE.NoToneMapping} exposure={exposure} />
      <EffectComposer multisampling={0} frameBufferType={THREE.HalfFloatType} enableNormalPass={false}>
        <N8AO aoRadius={0.75} distanceFalloff={0.7} intensity={2.1} quality="medium" color="#1c120b" />
        <Bloom mipmapBlur luminanceThreshold={b.threshold} luminanceSmoothing={0.2} intensity={b.intensity} radius={b.radius} />
        <ToneMapping mode={passCurve} />
        <Vignette offset={0.3} darkness={0.42} />
        <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.035} />
        <SMAA />
      </EffectComposer>
    </>
  );
}

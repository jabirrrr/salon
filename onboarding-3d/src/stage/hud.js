// Gate C: the device read-out, switched on with ?hud in any build. It is how the laptop and the phone are measured
// for real (the Claude app's browser pane throttles WebGL, so its numbers mean nothing).
// FrameMeter (World.jsx, inside the 3D canvas) calls frameDrawn() for every frame actually drawn; DeviceHud turns the
// counts into frame rates for each part of the flow.
export const HUD_ON = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("hud");

export const meter = { frames: 0, last: 0, worst: 0, gpu: "", pixels: "" };

export function frameDrawn(now) {
  const gap = meter.last ? now - meter.last : 0;
  // a gap over 250 ms is the canvas resting (nothing to draw), not a stutter
  if (gap < 250) meter.worst = Math.max(meter.worst, gap);
  meter.last = now;
  meter.frames += 1;
}

/** "ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x…) Direct3D11 …)" → "NVIDIA GeForce RTX 4060 Laptop GPU" */
export function shortGpu(name) {
  const angle = /ANGLE \([^,]*,\s*([^,(]+)/.exec(name ?? "");
  return (angle ? angle[1] : name ?? "unknown").trim();
}

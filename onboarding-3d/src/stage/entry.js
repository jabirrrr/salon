// The welcome scroll, shared between the page (Welcome.jsx writes how far you've scrolled) and the 3D camera
// (CameraRig reads it every frame). A plain object, not React state: the camera must not re-render React to move.
export const entry = {
  progress: 0,          // 0 = outside the doors, 1 = under the arch
  invalidate: null,     // set by the 3D world: ask it for a frame when the scroll moves
};

// Puts real surface finishes on the salon's materials.
//   scan finishes   CC0 photo-scans (public/materials, made by tools/process-materials.cjs): colour detail, a normal map
//                   and an occlusion/roughness map — travertine, plaster, walnut, leather, bouclé, brushed brass
//   code finishes   the code-made textures (textures.js) for the pieces with no scan: ceramic, forecourt paving
// The exported model has no texture coordinates, so every map is projected from the three axes and blended by which way
// the surface faces ("triplanar"): it works on any shape, at a fixed size in metres, with no seams to hide.
import * as THREE from "three";
import { useTexture } from "@react-three/drei";
import { finishTexture } from "./textures.js";

/**
 * Each material's finish.
 *   scan: which scan · metres: one tile of it · rough: roughness range the scan's roughness maps onto ·
 *   ao: how much the scan's occlusion darkens indirect light · normal: relief strength · swap: turn the scan 90°
 *   (wood grain runs up the fluted panel) · detail: strength of the second, finer sample (realism pass 2) ·
 *   slabs: the floor's slab layout, each slab its own cut, with grooved joints · tint: how much of the scan's colour shows
 *   (1 = all; the glossy floor keeps faint veins) · boxEnv: reflections box-projected onto the room (the glossy floor) ·
 *   kind/bump: a code texture (no scan).
 */
export const FINISHES = {
  plaster:    { scan: "plaster",    metres: 2.6,  rough: [0.82, 0.98], ao: 0.5, normal: 0.6, detail: 0.8 },
  ceiling:    { scan: "plaster",    metres: 2.6,  rough: [0.84, 0.98], ao: 0.5, normal: 0.5, detail: 0.6 },
  travertine: { scan: "travertine", metres: 1.3,  rough: [0.3, 0.58],  ao: 0.8, normal: 0.8, detail: 1.0 },
  niche:      { scan: "travertine", metres: 1.3,  rough: [0.34, 0.62], ao: 0.8, normal: 0.8, detail: 1.0 },
  floor:      { scan: "travertine", metres: 2.1,  rough: [0.05, 0.15], ao: 0.6, normal: 0.25, detail: 0.8, slabs: true, tint: 0.5, boxEnv: true },
  oak:        { scan: "walnut",     metres: 1.0,  rough: [0.36, 0.6],  ao: 0.5, normal: 0.7, detail: 0.6, swap: true },   // the fluted panel, cabinets, bed base
  walnut:     { scan: "walnut",     metres: 0.8,  rough: [0.36, 0.6],  ao: 0.5, normal: 0.7, detail: 0.6, swap: true },   // trolley, book, brushes
  leather:    { scan: "leather",    metres: 0.32, rough: [0.36, 0.6],  ao: 0.6, normal: 0.9, detail: 0.8 },
  boucle:     { scan: "boucle",     metres: 0.24, rough: [0.86, 1.0],  ao: 0.9, normal: 1.0, detail: 0.5 },
  champagne:  { scan: "brass",      metres: 0.45, rough: [0.2, 0.42],  ao: 0.3, normal: 0.35, detail: 0.4 },
  towel:      { scan: "boucle",     metres: 0.12, rough: [0.88, 1.0],  ao: 0.9, normal: 1.0, detail: 0.5 },   // terry cloth
  paving:     { kind: "paving",     metres: 1.4,  bump: 0.7,  rough: 0.1 },
  ceramic:    { kind: "speckle",    metres: 0.35, bump: 0.15, rough: 0.1 },
};
export const SCANS = ["travertine", "plaster", "walnut", "leather", "boucle", "brass"];

/** One switch for every finish: 1 = on, 0 = plain (look-dev compares the two). */
export const TEXTURE_STRENGTH = { value: 1 };

/** Loads every scan (suspends until they're in). Phones get the smaller maps. */
export function useScans(phone = false) {
  const suffix = phone ? "-512" : "";
  const urls = SCANS.flatMap((s) => ["color", "normal", "orm"].map((m) => `/materials/${s}/${m}${suffix}.webp`));
  const tex = useTexture(urls);
  const out = {};
  SCANS.forEach((s, i) => {
    const [color, normal, orm] = tex.slice(i * 3, i * 3 + 3);
    for (const t of [color, normal, orm]) {
      t.colorSpace = THREE.NoColorSpace;   // detail multipliers, normals and roughness: data, not colours
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    }
    out[s] = { color, normal, orm };
  });
  return out;
}

const VERT_DECL = /* glsl */ `
varying vec3 vTriPos;
varying vec3 vTriN;`;
const VERT_BODY = /* glsl */ `
  vTriPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vTriN = normalize(mat3(modelMatrix) * objectNormal);`;

// ---------- scan finishes: colour detail, triplanar normal map (whiteout blend), occlusion + roughness ----------
// Realism pass 2: each scan is read at three scales — its own, a finer turned one (crisp grain up close, and no visible
// repeats) and a much larger one (gentle tone drift across big surfaces). The floor adds its slab layout: each 1.2 × 0.6 m
// slab shows its own cut of the stone and tone, and the joints are shallow grooves (in the normal, not just painted).
const SCAN_DECL = /* glsl */ `
varying vec3 vTriPos;
varying vec3 vTriN;
uniform sampler2D triCol, triNor, triOrm;
uniform float triScale, triAO, triNormal, triSwap, triStrength, triDetail, triTint;
uniform vec2 triRough;
vec3 triW, triSgn;
struct TriUV { vec2 x; vec2 y; vec2 z; };
void triSetup(vec3 n) {
  triW = pow(abs(n), vec3(4.0));                  // each face takes the projection it faces most
  triW /= (triW.x + triW.y + triW.z);
  triSgn = vec3(n.x < 0.0 ? -1.0 : 1.0, n.y < 0.0 ? -1.0 : 1.0, n.z < 0.0 ? -1.0 : 1.0);
}
TriUV triUVs(vec3 p) {
  TriUV u;
  u.x = vec2(-p.z * triSgn.x, p.y);               // u runs to the viewer's right on every side (no mirrored scans)
  u.y = vec2(p.x * triSgn.y, p.z);
  u.z = vec2(p.x * triSgn.z, p.y);
  if (triSwap > 0.5) { u.x = u.x.yx; u.y = u.y.yx; u.z = u.z.yx; }
  return u;
}
vec4 triTexU(sampler2D t, TriUV u) {
  return texture2D(t, u.x) * triW.x + texture2D(t, u.y) * triW.y + texture2D(t, u.z) * triW.z;
}
vec3 triNormalWorldU(vec3 n, TriUV u, float strength) {
  vec3 tx = texture2D(triNor, u.x).xyz * 2.0 - 1.0;
  vec3 ty = texture2D(triNor, u.y).xyz * 2.0 - 1.0;
  vec3 tz = texture2D(triNor, u.z).xyz * 2.0 - 1.0;
  if (triSwap > 0.5) { tx.xy = tx.yx; ty.xy = ty.yx; tz.xy = tz.yx; }
  tx.xy *= strength; ty.xy *= strength; tz.xy *= strength;
  tx.x *= -triSgn.x; ty.x *= triSgn.y; tz.x *= triSgn.z;   // follow the u flips above
  tx.z *= triSgn.x; ty.z *= triSgn.y; tz.z *= triSgn.z;
  tx = vec3(tx.xy + n.zy, abs(tx.z) * n.x);       // whiteout blend (Ben Golus, "Normal Mapping for a Triplanar Shader")
  ty = vec3(ty.xy + n.xz, abs(ty.z) * n.y);
  tz = vec3(tz.xy + n.xy, abs(tz.z) * n.z);
  return normalize(tx.zyx * triW.x + ty.xzy * triW.y + tz.xyz * triW.z);
}
float triHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
`;

// ---------- code finishes: pattern + relief from a height map ----------
const CODE_DECL = /* glsl */ `
varying vec3 vTriPos;
varying vec3 vTriN;
uniform sampler2D triMap;
uniform float triScale, triBump, triRoughVar, triStrength;
vec4 triSampleCode() {
  vec3 n = normalize(vTriN);
  vec3 w = pow(abs(n), vec3(4.0));
  w /= (w.x + w.y + w.z);
  vec3 p = vTriPos * triScale;
  return texture2D(triMap, p.zy) * w.x + texture2D(triMap, p.xz) * w.y + texture2D(triMap, p.xy) * w.z;
}
vec3 triPerturb(vec3 surfPos, vec3 surfNorm, vec2 dHdxy, float faceDir) {
  vec3 sx = normalize(dFdx(surfPos));
  vec3 sy = normalize(dFdy(surfPos));
  vec3 r1 = cross(sy, surfNorm);
  vec3 r2 = cross(surfNorm, sx);
  float det = dot(sx, r1) * faceDir;
  vec3 grad = sign(det) * (dHdxy.x * r1 + dHdxy.y * r2);
  return normalize(abs(det) * surfNorm - grad);
}`;

// ---------- box-projected reflections (the glossy floor) ----------
// The room's reflection is one 360° picture taken at a point (reflections.js). Looked up as-is, a floor would reflect
// the room as if it were infinitely far away; box projection traces each reflected ray to the room's walls first, so
// the halos, the window and the lamps land where they really are. After codercat / 0beqz (as in drei's
// useBoxProjectedEnv), with the capture point kept apart from the box's centre, for three.js r187's chunk names.
export const ROOM_BOX = { min: new THREE.Vector3(-4.5, 0, 0), max: new THREE.Vector3(4.5, 4.2, 16), capture: new THREE.Vector3() };
function boxProjectEnv(shader) {
  shader.defines = { ...(shader.defines ?? {}), BOX_ENV: "" };
  Object.assign(shader.uniforms, { boxMin: { value: ROOM_BOX.min }, boxMax: { value: ROOM_BOX.max }, boxCapture: { value: ROOM_BOX.capture } });
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>
uniform vec3 boxMin, boxMax, boxCapture;
vec3 boxProject(vec3 dir, vec3 pos) {
  vec3 d = normalize(dir);
  vec3 t = max((boxMax - pos) / d, (boxMin - pos) / d);
  return pos + d * min(min(t.x, t.y), t.z) - boxCapture;
}`)
    .replace("#include <envmap_physical_pars_fragment>", THREE.ShaderChunk.envmap_physical_pars_fragment.replace(
      "reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );",
      "reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );\n\t\t\treflectVec = boxProject( reflectVec, vTriPos );"));
}

/** Gives a material its finish (once). `scans` comes from useScans(). */
export function applyFinish(material, name, scans) {
  const f = FINISHES[name];
  if (!f || material.userData.finish) return;
  material.userData.finish = name;
  if (f.scan) {
    const s = scans?.[f.scan];
    if (!s) return;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        triCol: { value: s.color }, triNor: { value: s.normal }, triOrm: { value: s.orm },
        triScale: { value: 1 / f.metres }, triAO: { value: f.ao }, triNormal: { value: f.normal },
        triSwap: { value: f.swap ? 1 : 0 }, triRough: { value: new THREE.Vector2(...f.rough) }, triStrength: TEXTURE_STRENGTH,
        triDetail: { value: f.detail ?? 0.6 }, triTint: { value: f.tint ?? 1 },
      });
      if (f.boxEnv) boxProjectEnv(shader);
      if (f.slabs) shader.defines = { ...(shader.defines ?? {}), TRI_SLABS: "" };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>${VERT_DECL}`)
        .replace("#include <fog_vertex>", `#include <fog_vertex>${VERT_BODY}`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>${SCAN_DECL}`)
        .replace("#include <map_fragment>", `#include <map_fragment>
  vec3 triGeoN = normalize(vTriN);
  triSetup(triGeoN);
  vec3 triPw = vTriPos;
  float triSlabTone = 1.0, triGroove = 0.0;
  vec3 triGrooveTilt = vec3(0.0);
#ifdef TRI_SLABS
  {
    // 1.2 x 0.6 m slabs in running bond, laid out in floor metres
    float row = floor(vTriPos.z / 0.6);
    float shift = mod(row, 2.0) * 0.6;
    float col = floor((vTriPos.x + shift) / 1.2);
    vec2 id = vec2(col, row);
    triPw.xz += vec2(triHash(id), triHash(id + 17.31)) * 9.0;      // each slab its own cut of the stone
    triSlabTone = 0.95 + 0.09 * triHash(id + 5.7);
    vec2 inSlab = vec2(mod(vTriPos.x + shift, 1.2), mod(vTriPos.z, 0.6));
    vec2 toEdge = vec2(min(inSlab.x, 1.2 - inSlab.x), min(inSlab.y, 0.6 - inSlab.y));
    float d = min(toEdge.x, toEdge.y);
    float aa = max(fwidth(d), 0.0002);                              // one pixel of softening: no dashed lines far away
    triGroove = (1.0 - smoothstep(0.0035 - aa, 0.0035 + aa, d)) * clamp(0.0035 / aa, 0.35, 1.0);   // a 7 mm joint
    // the groove's walls slope down toward the joint line: tilt the normal that way
    vec2 dir = toEdge.x < toEdge.y
      ? vec2(inSlab.x < 0.6 ? -1.0 : 1.0, 0.0)
      : vec2(0.0, inSlab.y < 0.3 ? -1.0 : 1.0);
    triGrooveTilt = vec3(dir.x, 0.0, dir.y) * triGroove * 0.55;
  }
#endif
  vec3 triP = triPw * triScale;
  TriUV triUA = triUVs(triP);
  vec3 triPB = triP * 3.1;                                            // finer, turned ~37 degrees, shifted
  triPB.xz = mat2(0.799, -0.602, 0.602, 0.799) * triPB.xz;
  TriUV triUB = triUVs(triPB + vec3(0.37, 0.11, 0.73));
  TriUV triUC = triUVs(triP * 0.23 + vec3(0.5, 0.21, 0.35));         // much larger: tone drift
  float triNear = 1.0 - smoothstep(1.5, 7.0, length(vViewPosition)); // fine detail matters up close
  vec4 triOrmV = triTexU(triOrm, triUA);
  vec3 triColV = triTexU(triCol, triUA).rgb * 2.0;
  triColV *= mix(vec3(1.0), triTexU(triCol, triUB).rgb * 2.0, triDetail * (0.3 + 0.35 * triNear));
  float triMacro = dot(triTexU(triCol, triUC).rgb * 2.0, vec3(0.3333));
  triColV *= mix(1.0, triMacro, 0.28 * triDetail * (1.0 - triNear));
  triColV *= triSlabTone * mix(1.0, 0.7, triGroove);
  diffuseColor.rgb *= mix(vec3(1.0), triColV, triStrength * triTint);`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, mix(triRough.x, triRough.y, triOrmV.g) + 0.35 * triGroove, triStrength);`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  {
    vec3 triNA = triNormalWorldU(triGeoN, triUA, triNormal);
    vec3 triNB = triNormalWorldU(triGeoN, triUB, triNormal);
    vec3 triNw = normalize(triNA + (triNB - triGeoN) * triDetail * 0.6 * triNear + triGrooveTilt);
    vec3 triN = normalize((viewMatrix * vec4(triNw, 0.0)).xyz) * faceDirection;
    normal = normalize(mix(normal, triN, triStrength));
  }`)
        .replace("#include <aomap_fragment>", `#include <aomap_fragment>
  {
    float triOcc = mix(1.0, triOrmV.r, triAO * triStrength);
    reflectedLight.indirectDiffuse *= triOcc;
    reflectedLight.indirectSpecular *= triOcc;
  }`);
    };
    material.customProgramCacheKey = () => `triplanar-scan-3${f.slabs ? "-slabs" : ""}${f.boxEnv ? "-box" : ""}`;
  } else {
    const tex = finishTexture(f.kind);
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        triMap: { value: tex }, triScale: { value: 1 / f.metres }, triBump: { value: f.bump }, triRoughVar: { value: f.rough },
        triStrength: TEXTURE_STRENGTH,
      });
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>${VERT_DECL}`)
        .replace("#include <fog_vertex>", `#include <fog_vertex>${VERT_BODY}`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>${CODE_DECL}`)
        .replace("#include <map_fragment>", `#include <map_fragment>
  vec4 triTexC = triSampleCode();
  diffuseColor.rgb *= mix(vec3(1.0), triTexC.rgb, triStrength);`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
  roughnessFactor = clamp(roughnessFactor * (1.0 + triRoughVar * triStrength * (1.0 - 2.0 * triTexC.a)), 0.03, 1.0);`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  normal = triPerturb(-vViewPosition, normal, vec2(dFdx(triTexC.a), dFdy(triTexC.a)) * triBump * triStrength, faceDirection);`);
    };
    material.customProgramCacheKey = () => "triplanar-code-1";
  }
  material.needsUpdate = true;
}

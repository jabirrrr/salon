// The salon's people: 13 blocky figures built in Sculta (models/people.mjs → tools/process-people.mjs →
// public/models/people.glb, one mesh per person). Each mesh carries, per vertex, its colour, its roughness and
// metalness (_pbr) and the bone it follows (_bone). Here each becomes a SkinnedMesh on a 15-bone skeleton
// (peopleKit.js), so every person is one draw call, and peopleMotion.js poses it every frame.
//
// Layouts: "salon" (everyone at their place: the desk, the stations, the lounge, the back; three of them walk their
// loops from routes.js), and two lineups for the look-dev character sheet: "staff" (staff, manager, owner), "clients".
//
// The people clock (Checkpoint P2): the canvas draws on demand (0 frames when nothing moves), so with `clock` on, a
// gentle ticker asks for 30 frames a second (24 on phones) while people are moving. It stops when the tab is hidden
// (requestAnimationFrame sleeps), with reduced motion (people hold a natural pose), and on phones while a field has
// focus. Camera moves still run at full rate (CameraRig asks for every frame). People fade in once loaded.
// People are placed in design metres through toWorld() and are NOT inside the salon's mirrored group (nobody is
// mirrored: a pocket square stays on the left chest).
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { BONES, CAST, bodyOf } from "./peopleKit.js";
import { mixPose, poseOf } from "./peopleMotion.js";
import { makeRoute } from "./routes.js";
import { toWorld } from "./cameras.js";
import { useFlow } from "../onboarding/store.js";

export const PEOPLE_URL = "/models/people.glb";
export const PHONE_CAST = ["p01", "p02", "p06", "p07", "p09"];
const FADE_S = 0.8;

/** One material for everyone: vertex colours, with roughness and metalness read from the _pbr attribute. */
function peopleMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 _pbr;\nvarying vec2 vPbr;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n  vPbr = _pbr;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vPbr;")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = vPbr.x;")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\n  metalnessFactor = vPbr.y;");
  };
  m.customProgramCacheKey = () => "people-1";
  return m;
}

/** A soft round shadow under each person (the sun's shadow map is drawn once, so moving people can't use it). */
function blobTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(60,42,28,0.55)");
  grad.addColorStop(0.55, "rgba(60,42,28,0.22)");
  grad.addColorStop(1, "rgba(60,42,28,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Who stands where, for a layout. at: design metres (seated people: the hip joint over the seat). */
function castFor(layout, phone) {
  if (layout === "staff" || layout === "clients") {
    const list = CAST.filter((p) => (layout === "staff") === !!(p.staff || p.lead));
    const gap = 0.86, cx = -0.35;
    return list.map((p, k) => ({ p, at: [cx + (k - (list.length - 1) / 2) * gap, 0, 9.8], face: 180, posture: p.pose === "walk" ? "walk" : "stand", moving: p.pose === "walk", activity: "idle" }));
  }
  return CAST.filter((p) => !phone || PHONE_CAST.includes(p.id))
    .map((p) => ({ p, at: p.at, face: p.face, posture: p.pose, route: p.route && !phone ? makeRoute(p.route) : null }));
}

/** Builds one person: their mesh, skinned rigidly (weight 1) to the bone each piece follows. */
function makeFigure(source, p, material) {
  const body = bodyOf(p);
  const bones = {};
  for (const b of BONES) {
    const bone = new THREE.Bone();
    bone.name = b.name;
    const j = body.joints[b.name], pj = b.parent ? body.joints[b.parent] : [0, 0, 0];
    bone.position.set(j[0] - pj[0], j[1] - pj[1], j[2] - pj[2]);
    if (b.parent) bones[b.parent].add(bone);
    bones[b.name] = bone;
  }
  // The file is quantised (KHR_mesh_quantization): positions are 16-bit and the loader undoes that with the node's
  // own scale and offset. A skinned mesh needs real metres in the geometry, so: back to floats, then apply the node.
  const geometry = source.geometry.clone();
  for (const name of ["position", "normal"]) {
    const a = geometry.getAttribute(name);
    const out = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i += 1) { out[i * 3] = a.getX(i); out[i * 3 + 1] = a.getY(i); out[i * 3 + 2] = a.getZ(i); }
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(out, 3));
  }
  source.updateWorldMatrix(true, false);
  geometry.applyMatrix4(source.matrixWorld);
  const which = geometry.getAttribute("_bone");
  const n = which.count;
  const index = new Uint16Array(n * 4), weight = new Float32Array(n * 4);
  for (let i = 0; i < n; i += 1) { index[i * 4] = which.getX(i); weight[i * 4] = 1; }
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(index, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weight, 4));
  geometry.deleteAttribute("_bone");
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = p.id;
  mesh.add(bones.hips);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(BONES.map((b) => bones[b.name])));
  mesh.frustumCulled = false;   // the bind-pose bounds don't follow the pose
  mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.add(mesh);
  return { p, body, bones, mesh, group };
}

const ZERO = [0, 0, 0];
function applyPose(f, pose) {
  for (const b of BONES) {
    const v = pose.rot[b.name] ?? ZERO;
    f.bones[b.name].rotation.set(v[0], v[1], v[2]);
  }
  const h = f.body.joints.hips;
  f.bones.hips.position.set(h[0] + pose.hips[0], h[1] + pose.hips[1], h[2] + pose.hips[2]);
}

const yawOf = (designDeg) => (-designDeg * Math.PI) / 180;

/**
 * Props:
 *   layout    "salon" | "staff" | "clients"
 *   phone     the phone cast (5 people, nobody walks)
 *   still     hold every pose (reduced motion): walkers stand at their first stop
 *   freezeAt  a fixed time in seconds (still pictures: the same frame every time)
 *   clock     drive the frames (the flow's on-demand canvas); look-dev draws every frame anyway
 */
export default function People({ layout = "salon", phone = false, still = false, freezeAt = null, clock = false }) {
  const { scene } = useGLTF(PEOPLE_URL, false, true);   // meshopt-compressed (tools/process-people.mjs)
  const invalidate = useThree((s) => s.invalidate);
  const typing = useFlow((s) => s.typing);
  const material = useMemo(peopleMaterial, []);
  const blob = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }), CAST.length);
    m.renderOrder = 1;
    m.frustumCulled = false;
    m.userData.noReflect = true;   // the room's reflection is a still picture: walkers (and their shadows) stay out of it
    return m;
  }, []);
  const figures = useMemo(() => castFor(layout, phone).map((c) => {
    const source = scene.getObjectByName(c.p.id);
    if (!source) return null;
    const f = makeFigure(source, c.p, material);
    f.cast = c;
    f.group.position.set(...toWorld(c.at));
    f.group.rotation.y = yawOf(c.face);
    if (c.route) f.group.userData.noReflect = true;
    return f;
  }).filter(Boolean), [scene, material, layout, phone]);
  useEffect(() => () => figures.forEach((f) => f.mesh.geometry.dispose()), [figures]);   // a layout change frees the old figures

  // ---- the fade-in (none with reduced motion or a frozen still) ----
  const fade = useRef(still || freezeAt != null ? 1 : 0);
  useEffect(() => {
    const on = fade.current < 1;
    material.transparent = on; material.opacity = fade.current; material.needsUpdate = true;
    blob.material.opacity = fade.current;
    invalidate();
  }, [material, blob, invalidate]);

  // ---- the people clock ----
  const ticking = clock && !still && freezeAt == null && !(phone && typing);
  useEffect(() => {
    if (!ticking) { invalidate(); return undefined; }
    const every = 1000 / (phone ? 24 : 30);
    let id = 0, last = 0;
    const tick = (now) => {
      id = requestAnimationFrame(tick);
      if (now - last >= every - 2) { last = now; invalidate(); }
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [ticking, phone, invalidate]);

  const m4 = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(), v: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) }), []);
  useFrame((state, dt) => {
    const t = freezeAt ?? state.clock.elapsedTime;
    if (fade.current < 1) {
      fade.current = Math.min(1, fade.current + Math.min(dt, 0.1) / FADE_S);
      material.opacity = fade.current;
      blob.material.opacity = fade.current;
      if (fade.current >= 1) { material.transparent = false; material.needsUpdate = true; } else invalidate();
    }
    figures.forEach((f, i) => {
      const c = f.cast;
      let pose, x, z, face = c.face, seated = c.posture.startsWith("sit");
      if (c.route) {
        // a walker: where on the loop, which way they face, how fast (w blends standing ↔ walking)
        const r = c.route.sample(t, still);
        x = r.x; z = r.z; face = r.heading;
        const stand = poseOf(f.p, t, { still, posture: "stand", activity: r.act ?? "idle", body: f.body });
        pose = r.w > 0 ? mixPose(stand, poseOf(f.p, t, { posture: "walk", activity: "idle", body: f.body }), r.w) : stand;
        f.group.position.set(...toWorld([x, 0, z]));
        f.group.rotation.y = yawOf(face);
      } else {
        [x, , z] = c.at;
        pose = poseOf(f.p, t, { still: still || (c.posture === "walk" && !c.moving), posture: c.posture, activity: c.activity, body: f.body });
      }
      applyPose(f, pose);
      // its soft shadow, under the feet (or the seat), turned with the body
      const size = (seated ? 0.62 : 0.56) * f.body.s;
      m4.v.set(...toWorld([x, 0.004, z]));
      m4.q.setFromAxisAngle(m4.up, yawOf(face));
      m4.m.compose(m4.v, m4.q, m4.s.set(size, 1, size * (seated ? 1.2 : 0.8)));
      blob.setMatrixAt(i, m4.m);
    });
    blob.count = figures.length;
    blob.instanceMatrix.needsUpdate = true;
  });

  return (
    <group name="people" userData={{ count: figures.length, walkers: figures.filter((f) => f.cast.route).length }}>
      {figures.map((f) => <primitive key={f.p.id} object={f.group} />)}
      <primitive object={blob} />
    </group>
  );
}

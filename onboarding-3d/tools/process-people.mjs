// Packs the people Sculta built (models/.build/people.raw.glb, from tools/build-models.sh) into the one file the salon
// ships: public/models/people.glb, the same for computers and phones.
//
// Sculta exports ~400 pieces (<person>__<bone>__<piece>, one colour each). Shipped like that, glTF's per-mesh
// bookkeeping outweighs the shapes, so each person is merged here into ONE mesh, moved out of the lineup into person
// space (src/world/peopleKit.js lineupOffset), with per-vertex data:
//   COLOR_0  the piece's colour (linear, as glTF stores it)
//   _PBR     roughness, metalness (0..1, normalised bytes)
//   _BONE    which of the 15 bones the piece follows (BONE_INDEX)
// The page turns _BONE into skin weights (People.jsx): one draw call per person. Geometry is welded and compressed
// with meshopt (EXT_meshopt_compression); three.js reads it with useGLTF(url, false, true).
//   node tools/process-people.mjs
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BONE_INDEX, CAST, lineupOffset } from "../src/world/peopleKit.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });

const src = path.join(ROOT, "models", ".build", "people.raw.glb");
const raw = await io.read(src);

// gather every piece by person
const byPerson = new Map(CAST.map((p) => [p.id, []]));
for (const node of raw.getRoot().listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  const [pid, bone] = node.getName().split("__");
  if (!byPerson.has(pid)) throw new Error(`unknown person in ${node.getName()}`);
  if (!(bone in BONE_INDEX)) throw new Error(`unknown bone in ${node.getName()}`);
  byPerson.get(pid).push({ node, mesh, bone: BONE_INDEX[bone] });
}

// 4×4 column-major helpers
const xf = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
function normalMatrix(m) {
  const [a, b, c, d, e, f, g, h, i] = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]];
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  // inverse-transpose of the upper 3×3, as rows applied to (x, y, z)
  return [A / det, B / det, C / det, -(b * i - c * h) / det, (a * i - c * g) / det, -(a * h - b * g) / det, (b * f - c * e) / det, -(a * f - c * d) / det, (a * e - b * d) / det];
}

const out = new Document();
const buffer = out.createBuffer();
const scene = out.createScene("people");
out.getRoot().setDefaultScene(scene);
const material = out.createMaterial("people").setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(1).setMetallicFactor(0);
let triangles = 0;

CAST.forEach((p, i) => {
  const [ox, oy, oz] = lineupOffset(i);
  const pos = [], nor = [], colour = [], pbr = [], bone = [], idx = [];
  for (const piece of byPerson.get(p.id)) {
    const m = piece.node.getWorldMatrix();
    const nm = normalMatrix(m);
    for (const prim of piece.mesh.listPrimitives()) {
      const P = prim.getAttribute("POSITION"), N = prim.getAttribute("NORMAL");
      const mat = prim.getMaterial();
      const [r, g, b] = mat?.getBaseColorFactor() ?? [1, 1, 1, 1];
      const rough = mat?.getRoughnessFactor() ?? 0.8, metal = mat?.getMetallicFactor() ?? 0;
      const base = pos.length / 3;
      const v = [0, 0, 0], n = [0, 0, 0];
      for (let k = 0; k < P.getCount(); k += 1) {
        P.getElement(k, v);
        const w = xf(m, v[0], v[1], v[2]);
        pos.push(w[0] - ox, w[1] - oy, w[2] - oz);
        N.getElement(k, n);
        const nx = nm[0] * n[0] + nm[1] * n[1] + nm[2] * n[2], ny = nm[3] * n[0] + nm[4] * n[1] + nm[5] * n[2], nz = nm[6] * n[0] + nm[7] * n[1] + nm[8] * n[2];
        const len = Math.hypot(nx, ny, nz) || 1;
        nor.push(nx / len, ny / len, nz / len);
        colour.push(Math.round(r * 255), Math.round(g * 255), Math.round(b * 255));
        pbr.push(Math.round(rough * 255), Math.round(metal * 255));
        bone.push(piece.bone);
      }
      const I = prim.getIndices();
      if (I) for (const k of I.getArray()) idx.push(base + k);
      else for (let k = 0; k < P.getCount(); k += 1) idx.push(base + k);
    }
  }
  triangles += idx.length / 3;
  const acc = (type, array, normalized = false) => out.createAccessor().setType(type).setArray(array).setNormalized(normalized).setBuffer(buffer);
  const prim = out.createPrimitive()
    .setAttribute("POSITION", acc("VEC3", new Float32Array(pos)))
    .setAttribute("NORMAL", acc("VEC3", new Float32Array(nor)))
    .setAttribute("COLOR_0", acc("VEC3", new Uint8Array(colour), true))
    .setAttribute("_PBR", acc("VEC2", new Uint8Array(pbr), true))
    .setAttribute("_BONE", acc("SCALAR", new Uint8Array(bone)))
    .setIndices(acc("SCALAR", new Uint32Array(idx)))
    .setMaterial(material);
  const mesh = out.createMesh(p.id).addPrimitive(prim);
  scene.addChild(out.createNode(p.id).setMesh(mesh));
});

await out.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 12, quantizeNormal: 8 }));
const file = path.join(ROOT, "public", "models", "people.glb");
await io.write(file, out);
console.log(`people.glb: ${Math.round(statSync(file).size / 1024)} KB (raw ${Math.round(statSync(src).size / 1024)} KB) · ${CAST.length} people · ${Math.round(triangles / 1000)}k triangles (${Math.round(triangles / CAST.length / 100) / 10}k each)`);

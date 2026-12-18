// Packs the downloaded CC0 props (props-src/, from tools/fetch-props.sh) into the two files the salon ships:
//   public/models/props.glb       textures up to 1024 px (desktop)
//   public/models/props-512.glb   textures up to 512 px (phones)
// Each prop becomes one root node named after it, its base centred on the origin (so the salon places it by name,
// see src/world/props.js). From the specimen sets (several plants laid out side by side) only the chosen plant is kept.
// Textures are re-encoded as WebP with ffmpeg (EXT_texture_webp), geometry compressed with meshopt
// (EXT_meshopt_compression); three.js reads both (useGLTF(url, false, true) loads the meshopt decoder).
//   node tools/process-props.mjs
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTTextureWebP } from "@gltf-transform/extensions";
import { dedup, getBounds, mergeDocuments, meshopt, prune, unpartition } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, statSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const FF = "C:/Users/moham/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.1-full_build/bin/ffmpeg.exe";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// prop name → source model, which of its mesh nodes to keep (null = all), and its largest texture [desktop, phone]:
// only the three larger plants need 1024; small things (a 27 cm pot, vases, frames, cushions) look the same at 512
const PROPS = [
  { name: "fern", src: "fern_02", keep: ["fern_02_b"], tex: [1024, 512] },
  { name: "calathea", src: "calathea_orbifolia_01", keep: ["calathea_orbifolia_01_a"], tex: [1024, 512] },
  { name: "anthurium", src: "anthurium_botany_01", keep: ["anthurium_botany_01_c"], tex: [1024, 512] },
  { name: "desk_plant", src: "potted_plant_04", keep: null, tex: [512, 256] },
  { name: "brass_vase", src: "brass_vase_02", keep: null, tex: [512, 256] },
  { name: "ceramic_vase", src: "ceramic_vase_02", keep: null, tex: [512, 256] },
  { name: "frame_tall", src: "hanging_picture_frame_01", keep: null, tex: [512, 256], ownArt: true },
  { name: "frame_wide", src: "hanging_picture_frame_02", keep: null, tex: [512, 256], ownArt: true },
  { name: "pillow_a", src: "throw_pillows_01", keep: ["throw_pillows_01_pillow01"], tex: [512, 256] },
  { name: "pillow_b", src: "throw_pillows_01", keep: ["throw_pillows_01_pillow02"], tex: [512, 256] },
];

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
const tmp = mkdtempSync(path.join(tmpdir(), "props-"));

async function loadProp(p, tier) {
  const doc = await io.read(path.join(ROOT, "props-src", p.src, `${p.src}.gltf`));
  const root = doc.getRoot();
  // the frames get our own art at load (src/world/props.js): drop the paintings that came with them
  if (p.ownArt) for (const m of root.listMaterials()) if (/artwork/i.test(m.getName())) {
    m.setBaseColorTexture(null).setNormalTexture(null).setMetallicRoughnessTexture(null);
  }
  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  // one new root node named after the prop; the kept mesh nodes go under it, everything else is dropped
  const holder = doc.createNode(p.name);
  const keep = root.listNodes().filter((n) => n.getMesh() && (!p.keep || p.keep.includes(n.getName())));
  if (!keep.length) throw new Error(`${p.name}: nothing kept from ${p.src}`);
  for (const n of keep) {
    const wm = n.getWorldMatrix();
    n.getParentNode()?.removeChild(n);
    scene.removeChild(n);
    n.setMatrix(wm);   // keep where it was in the file, now relative to the holder
    holder.addChild(n);
  }
  for (const n of scene.listChildren()) scene.removeChild(n);
  scene.addChild(holder);
  // base centred on the origin: centre of x/z, lowest point at y = 0
  const b = getBounds(holder);
  holder.setTranslation([-(b.min[0] + b.max[0]) / 2, -b.min[1], -(b.min[2] + b.max[2]) / 2]);
  const wrap = doc.createNode(p.name);   // the name the salon looks up; the holder carries the centring offset
  scene.removeChild(holder);
  holder.setName(`${p.name}_mesh`);
  wrap.addChild(holder);
  scene.addChild(wrap);
  await doc.transform(prune());
  // textures → WebP at this prop's size (done per prop, before merging, so each keeps its own limit)
  for (const t of root.listTextures()) {
    const alpha = t.getMimeType() === "image/png" || /alpha|opacity/i.test(t.getName() + t.getURI());
    t.setImage(webp(t.getImage(), p.tex[tier], alpha)).setMimeType("image/webp").setURI(`${p.name}_${(t.getName() || "tex").replace(/[^\w-]/g, "_")}.webp`);
  }
  const size = b.max.map((v, i) => +(v - b.min[i]).toFixed(2));
  return { doc, size };
}

function webp(buf, maxSize, alpha) {
  const src = path.join(tmp, "in.bin"), out = path.join(tmp, "out.webp");
  writeFileSync(src, buf);
  execFileSync(FF, ["-v", "error", "-y", "-i", src, "-vf", `scale='min(${maxSize},iw)':-2:flags=lanczos`, ...(alpha ? ["-pix_fmt", "yuva420p"] : []), "-c:v", "libwebp", "-quality", "80", out]);
  return readFileSync(out);
}

for (const [suffix, tier] of [["", 0], ["-512", 1]]) {
  let target = null;
  for (const p of PROPS) {
    const { doc, size } = await loadProp(p, tier);
    if (!target) target = doc;
    else {
      mergeDocuments(target, doc);
    }
    if (suffix === "") console.log(`${p.name.padEnd(13)} ← ${p.src.padEnd(26)} ${size.join(" × ")} m`);
  }
  // one scene holding every prop
  const scenes = target.getRoot().listScenes();
  const main = scenes[0];
  for (const s of scenes.slice(1)) { for (const n of s.listChildren()) { s.removeChild(n); main.addChild(n); } s.dispose(); }
  target.getRoot().setDefaultScene(main);
  target.createExtension(EXTTextureWebP).setRequired(true);
  await target.transform(unpartition(), dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  const out = path.join(ROOT, "public", "models", `props${suffix}.glb`);
  await io.write(out, target);
  console.log(`wrote ${path.relative(ROOT, out)}: ${Math.round(statSync(out).size / 1024)} KB, ${target.getRoot().listTextures().length} textures`);
}
rmSync(tmp, { recursive: true, force: true });

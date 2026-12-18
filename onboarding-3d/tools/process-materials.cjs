// Turns the downloaded CC0 scans (materials-src/, from tools/fetch-materials.sh) into the files the salon ships:
//   public/materials/<name>/color{,-512}.webp   the colour's *detail*: each channel divided by its average (in linear
//                                               light) and halved, so 0.5 = average. The shader doubles it and the
//                                               material's colour (the Walnut & cognac tint) sets the final colour.
//   public/materials/<name>/normal{,-512}.webp  the normal map (OpenGL), unchanged apart from size
//   public/materials/<name>/orm{,-512}.webp     R = ambient occlusion, G = roughness (glTF's ORM layout, B unused)
// Pixels go through ffmpeg as raw RGB (the WinGet ffmpeg the other tools use); the maths is plain Node.
//   node tools/process-materials.cjs
const path = require("node:path");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");

const FF = "C:/Users/moham/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.1-full_build/bin/ffmpeg.exe";
const ROOT = path.join(__dirname, "..");
const SRC = path.join(ROOT, "materials-src");
const OUT = path.join(ROOT, "public", "materials");

// which scan each salon finish uses (picked from lab/materials/swatches.jpg)
// grey: keep only light/dark detail (dark, saturated scans turn to noise when each channel is divided by its average)
// sizes: [desktop, phone]; small repeating patterns (15–30 cm tiles) don't need 1024
const MATERIALS = [
  { name: "travertine", src: "Travertine009", sizes: [2048, 512] },   // desktop from the 2K scan (realism pass 2)                  // desk, ledges, tables, product wall, floor
  { name: "plaster", src: "PaintedPlaster017", sizes: [1024, 512], grey: true },     // walls and ceiling
  { name: "walnut", src: "black_walnut_veneer_02", sizes: [2048, 512], dataMax: 1024 },   // grain sharp in colour; relief at 1024 (size)             // all the wood (grain turned in the shader)
  { name: "leather", src: "brown_leather", sizes: [512, 256], grey: true },          // the chairs (tinted cognac)
  { name: "boucle", src: "curly_teddy_natural", sizes: [512, 256] },                 // lounge chairs and stools
  { name: "brass", src: "Metal012", sizes: [512, 256], grey: true },                 // brushed metal (tinted antique brass)
];

const readRaw = (file, size) => execFileSync(FF, ["-v", "error", "-i", file, "-vf", `scale=${size}:${size}:flags=lanczos`, "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"], { maxBuffer: 64 * 1024 * 1024 });
const writeWebp = (buf, size, file, quality) => execFileSync(FF, ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${size}x${size}`, "-i", "pipe:0", "-c:v", "libwebp", "-quality", String(quality), file], { input: buf });
const toLin = (b) => { const c = b / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const LIN = Float64Array.from({ length: 256 }, (_, i) => toLin(i));

let total = { "": 0, "-512": 0 };
for (const m of MATERIALS) {
  if (!fs.existsSync(path.join(SRC, m.src, "color.jpg"))) { console.error(`missing ${m.src}: run tools/fetch-materials.sh`); process.exitCode = 1; continue; }
  fs.mkdirSync(path.join(OUT, m.name), { recursive: true });
  for (const [size, suffix] of [[m.sizes[0], ""], [m.sizes[1], "-512"]]) {
    // above 1024, read the 2K scan if it was downloaded (tools/fetch-materials.sh)
    const big = path.join(SRC, `${m.src}-2k`);
    const dir = size > 1024 && fs.existsSync(path.join(big, "color.jpg")) ? big : path.join(SRC, m.src);
    // colour → detail around 0.5 (linear)
    const col = readRaw(path.join(dir, "color.jpg"), size);
    const mean = [0, 0, 0];
    for (let i = 0; i < col.length; i++) mean[i % 3] += LIN[col[i]];
    for (let c = 0; c < 3; c++) mean[c] /= col.length / 3;
    const det = Buffer.alloc(col.length);
    const W = [0.2126, 0.7152, 0.0722], meanLum = W[0] * mean[0] + W[1] * mean[1] + W[2] * mean[2];
    for (let i = 0; i < col.length; i += 3) {
      if (m.grey) {
        const lum = W[0] * LIN[col[i]] + W[1] * LIN[col[i + 1]] + W[2] * LIN[col[i + 2]];
        det[i] = det[i + 1] = det[i + 2] = Math.max(0, Math.min(255, Math.round((lum / meanLum) * 0.5 * 255)));
      } else {
        for (let c = 0; c < 3; c++) det[i + c] = Math.max(0, Math.min(255, Math.round((LIN[col[i + c]] / mean[c]) * 0.5 * 255)));
      }
    }
    writeWebp(det, size, path.join(OUT, m.name, `color${suffix}.webp`), 88);
    // normal map, as is
    const dsize = Math.min(size, m.dataMax ?? size);   // normal and ORM can be smaller than the colour
    writeWebp(readRaw(path.join(dir, "normal.jpg"), dsize), dsize, path.join(OUT, m.name, `normal${suffix}.webp`), 85);
    // ORM: occlusion (white when the scan has none) and roughness
    const rough = readRaw(path.join(dir, "rough.jpg"), dsize);
    const ao = fs.existsSync(path.join(dir, "ao.jpg")) ? readRaw(path.join(dir, "ao.jpg"), dsize) : null;
    const orm = Buffer.alloc(rough.length);
    for (let p = 0; p < rough.length; p += 3) { orm[p] = ao ? ao[p] : 255; orm[p + 1] = rough[p]; orm[p + 2] = 0; }
    writeWebp(orm, dsize, path.join(OUT, m.name, `orm${suffix}.webp`), 88);
    const bytes = ["color", "normal", "orm"].reduce((n, k) => n + fs.statSync(path.join(OUT, m.name, `${k}${suffix}.webp`)).size, 0);
    total[suffix] += bytes;
    if (suffix === "") console.log(`${m.name.padEnd(11)} ← ${m.src.padEnd(24)} mean colour ${mean.map((v) => v.toFixed(3)).join(" ")} · ${Math.round(bytes / 1024)} KB (${size})`);
  }
}
console.log(`shipped: ${Math.round(total[""] / 1024)} KB desktop, ${Math.round(total["-512"] / 1024)} KB phone`);

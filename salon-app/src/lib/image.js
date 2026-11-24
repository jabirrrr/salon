// Image type by MAGIC BYTES and metadata stripping for style photos (decision PHO-1). No native dependency:
// we walk the file structure and drop metadata blocks; pixels are never decoded or analysed.
// Anything that does not parse cleanly is refused (the caller answers 400).

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** "image/jpeg" | "image/png" | "image/webp" | null, from the first bytes only (never from a header or name). */
export function sniffType(b) {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b.subarray(0, 8).equals(PNG_SIG)) return "image/png";
  if (b.length >= 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}

class BadImage extends Error {}
const bad = (why) => { throw new BadImage(why); };
export const isBadImage = (e) => e instanceof BadImage;

/**
 * JPEG: keep SOI, the image tables and scans, APP0 "JFIF" and APP14 "Adobe" (needed to decode colours right);
 * drop every other APPn (EXIF/GPS, XMP, ICC, maker notes …) and COM. Anything after EOI is dropped.
 */
function stripJpeg(b) {
  const out = [b.subarray(0, 2)];                                   // SOI
  let i = 2;
  for (;;) {
    if (i >= b.length) bad("JPEG ends without EOI");
    if (b[i] !== 0xff) bad("JPEG marker expected");
    while (b[i] === 0xff && i < b.length) i++;                     // fill bytes
    if (i >= b.length) bad("JPEG truncated");
    const m = b[i]; i++;
    if (m === 0xd9) { out.push(Buffer.from([0xff, 0xd9])); break; } // EOI
    if (m === 0xd8 || m === 0x00) bad("unexpected JPEG marker");
    if ((m >= 0xd0 && m <= 0xd7) || m === 0x01) { out.push(Buffer.from([0xff, m])); continue; }
    if (i + 2 > b.length) bad("JPEG segment truncated");
    const len = b.readUInt16BE(i);
    if (len < 2 || i + len > b.length) bad("JPEG segment length");
    const data = b.subarray(i + 2, i + len);
    const segment = Buffer.concat([Buffer.from([0xff, m]), b.subarray(i, i + len)]);
    i += len;
    const keepApp0 = m === 0xe0 && data.toString("latin1", 0, 5) === "JFIF\0";
    const keepApp14 = m === 0xee && data.length === 12 && data.toString("latin1", 0, 5) === "Adobe";
    const isMeta = (m >= 0xe0 && m <= 0xef && !keepApp0 && !keepApp14) || m === 0xfe;
    if (!isMeta) out.push(segment);
    if (m === 0xda) {                                               // SOS: copy the entropy-coded data up to the next marker
      const start = i;
      while (i < b.length) {
        if (b[i] === 0xff && i + 1 < b.length) {
          const n = b[i + 1];
          if (n === 0x00 || (n >= 0xd0 && n <= 0xd7)) { i += 2; continue; }
          if (n === 0xff) { i++; continue; }
          break;
        }
        i++;
      }
      out.push(b.subarray(start, i));
    }
  }
  return Buffer.concat(out);
}

/** PNG: drop eXIf, tEXt, iTXt, zTXt and tIME chunks; nothing after IEND. */
function stripPng(b) {
  const DROP = new Set(["eXIf", "tEXt", "iTXt", "zTXt", "tIME"]);
  const out = [PNG_SIG];
  let i = 8, first = true;
  for (;;) {
    if (i + 12 > b.length) bad("PNG ends without IEND");
    const len = b.readUInt32BE(i);
    const type = b.toString("latin1", i + 4, i + 8);
    if (!/^[A-Za-z]{4}$/.test(type) || len > b.length || i + 12 + len > b.length) bad("PNG chunk");
    if (first && type !== "IHDR") bad("PNG must start with IHDR");
    first = false;
    if (!DROP.has(type)) out.push(b.subarray(i, i + 12 + len));
    i += 12 + len;
    if (type === "IEND") break;
  }
  return Buffer.concat(out);
}

/** WebP: drop EXIF and XMP chunks, clear their VP8X flags, and fix the RIFF size. */
function stripWebp(b) {
  const riff = b.readUInt32LE(4);
  if (riff < 4 || 8 + riff > b.length) bad("WebP RIFF size");
  const end = 8 + riff;
  const out = [];
  let i = 12;
  while (i < end) {
    if (i + 8 > end) bad("WebP chunk header");
    const fourcc = b.toString("latin1", i, i + 4);
    const size = b.readUInt32LE(i + 4);
    const padded = size + (size & 1);
    if (i + 8 + size > end) bad("WebP chunk size");
    let chunk = b.subarray(i, Math.min(i + 8 + padded, end));
    if (fourcc === "VP8X") {
      if (size < 10) bad("WebP VP8X");
      chunk = Buffer.from(chunk);
      chunk[8] &= ~0x0c;                                            // EXIF (0x08) and XMP (0x04) flags off
    }
    if (fourcc !== "EXIF" && fourcc !== "XMP ") out.push(chunk);
    i += 8 + padded;
  }
  if (!out.length) bad("WebP has no image data");
  const body = Buffer.concat(out);
  const head = Buffer.alloc(12);
  head.write("RIFF", 0, "latin1"); head.writeUInt32LE(4 + body.length, 4); head.write("WEBP", 8, "latin1");
  return Buffer.concat([head, body]);
}

/** Returns the bytes without metadata; throws a BadImage when the file does not parse. */
export function stripMetadata(type, bytes) {
  if (type === "image/jpeg") return stripJpeg(bytes);
  if (type === "image/png") return stripPng(bytes);
  if (type === "image/webp") return stripWebp(bytes);
  return bad("unsupported type");
}

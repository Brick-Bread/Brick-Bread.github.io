// Prints the plate for brick_bread's own seed to public/plate.svg at build time,
// with the same terrain code the reroll uses in the browser.
import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { PLATE, MAP, NAME_SEED, offsets, grid, contour, levels, type Seg } from "../src/noise.ts";

const G = grid(offsets(NAME_SEED), 5);

// chain segments into polylines so the paths stay small
function chain(segs: Seg[]) {
  const key = (x: number, y: number) => `${x.toFixed(2)},${y.toFixed(2)}`;
  const ends = new Map<string, number[]>();
  segs.forEach((s, i) => { for (const k of [key(s[0], s[1]), key(s[2], s[3])]) { const l = ends.get(k); if (l) l.push(i); else ends.set(k, [i]); } });
  const used = new Uint8Array(segs.length);
  const lines: number[][] = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const line = [segs[i][0], segs[i][1], segs[i][2], segs[i][3]];
    for (const fwd of [true, false]) {
      for (;;) {
        const tx = fwd ? line[line.length - 2] : line[0], ty = fwd ? line[line.length - 1] : line[1];
        const j = (ends.get(key(tx, ty)) || []).find((n) => !used[n]);
        if (j === undefined) break;
        used[j] = 1;
        const s = segs[j];
        const [nx, ny] = key(s[0], s[1]) === key(tx, ty) ? [s[2], s[3]] : [s[0], s[1]];
        if (fwd) line.push(nx, ny); else line.unshift(nx, ny);
      }
    }
    lines.push(line);
  }
  return lines;
}
const d = (segs: Seg[]) =>
  chain(segs).filter((l) => l.length > 6).map((l) => {
    let s = `M${l[0].toFixed(1)} ${l[1].toFixed(1)}`;
    for (let i = 2; i < l.length; i += 2) s += `L${l[i].toFixed(1)} ${l[i + 1].toFixed(1)}`;
    return s;
  }).join("");

// water tint as a tiny PNG (one pixel per grid cell), smoothed when scaled up
function png(w: number, h: number, rgba: Uint8Array) {
  const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
export function waterMask(Gr: typeof G) {
  const px = new Uint8Array(Gr.cols * Gr.rows * 4);
  for (let i = 0; i < Gr.g.length; i++) {
    const t = Math.max(0, Math.min(1, (MAP.water - Gr.g[i]) / 0.04));
    px.set([220, 231, 239, Math.round(255 * t)], i * 4);
  }
  return px;
}

const minor: Seg[] = [], index: Seg[] = [], shore: Seg[] = [];
for (const L of levels(G)) contour(G, L.level, L.shore ? shore : L.index ? index : minor);
const water = png(G.cols, G.rows, waterMask(G)).toString("base64");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PLATE.w} ${PLATE.h}">
<rect width="${PLATE.w}" height="${PLATE.h}" fill="#f6f8f5"/>
<image href="data:image/png;base64,${water}" x="${-G.step / 2}" y="${-G.step / 2}" width="${G.cols * G.step}" height="${G.rows * G.step}" preserveAspectRatio="none"/>
<g fill="none" stroke-linejoin="round" stroke-linecap="round">
<path d="${d(minor)}" stroke="#8b5e3c" stroke-opacity=".42" stroke-width=".8"/>
<path d="${d(index)}" stroke="#8b5e3c" stroke-opacity=".85" stroke-width="1.4"/>
<path d="${d(shore)}" stroke="#2f6a9e" stroke-width="1.6"/>
</g></svg>`;
mkdirSync(new URL("../public/", import.meta.url), { recursive: true });
writeFileSync(new URL("../public/plate.svg", import.meta.url), svg);
console.log(`plate.svg ${(svg.length / 1024).toFixed(0)} KB`);

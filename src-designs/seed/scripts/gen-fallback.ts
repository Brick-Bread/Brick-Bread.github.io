// Renders the default seed's contour map to public/fallback.svg at build time,
// using the same noise function as the live shader. Run: node scripts/gen-fallback.ts
import { writeFileSync, mkdirSync } from "node:fs";
import { MAP, height, offsets, defaultSeed } from "../src/noise.ts";

const W = 1600, H = 1000, S = 6;
const off = offsets(defaultSeed());
const cols = Math.floor(W / S) + 1, rows = Math.floor(H / S) + 1;
const g = new Float64Array(cols * rows);
let lo = Infinity, hi = -Infinity;
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  const v = height(c * S, r * S, off);
  g[r * cols + c] = v; lo = Math.min(lo, v); hi = Math.max(hi, v);
}

type P = [number, number];
function contour(level: number): P[][] {
  const segs: [P, P][] = [];
  const at = (c: number, r: number) => g[r * cols + c];
  const lerp = (a: number, b: number) => (level - a) / (b - a);
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
    const a = at(c, r), b = at(c + 1, r), d = at(c, r + 1), e = at(c + 1, r + 1);
    const pts: P[] = [];
    if ((a < level) !== (b < level)) pts.push([(c + lerp(a, b)) * S, r * S]);
    if ((b < level) !== (e < level)) pts.push([(c + 1) * S, (r + lerp(b, e)) * S]);
    if ((d < level) !== (e < level)) pts.push([(c + lerp(d, e)) * S, (r + 1) * S]);
    if ((a < level) !== (d < level)) pts.push([c * S, (r + lerp(a, d)) * S]);
    if (pts.length === 2) segs.push([pts[0], pts[1]]);
    else if (pts.length === 4) { segs.push([pts[0], pts[1]]); segs.push([pts[2], pts[3]]); }
  }
  // chain segments into polylines
  const key = (p: P) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
  const ends = new Map<string, number[]>();
  segs.forEach(([p, q], i) => { for (const k of [key(p), key(q)]) { if (!ends.has(k)) ends.set(k, []); ends.get(k)!.push(i); } });
  const used = new Uint8Array(segs.length);
  const lines: P[][] = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const line: P[] = [segs[i][0], segs[i][1]];
    for (const dir of [1, -1]) {
      for (;;) {
        const tip = dir === 1 ? line[line.length - 1] : line[0];
        const next = (ends.get(key(tip)) || []).find((j) => !used[j]);
        if (next === undefined) break;
        used[next] = 1;
        const [p, q] = segs[next];
        const add = key(p) === key(tip) ? q : p;
        if (dir === 1) line.push(add); else line.unshift(add);
      }
    }
    lines.push(line);
  }
  return lines;
}
const path = (lines: P[][]) =>
  lines.filter((l) => l.length > 3).map((l) => "M" + l.map((p, i) => `${i ? "L" : ""}${Math.round(p[0])} ${Math.round(p[1])}`).join("")).join("");

let land = "", landIdx = "", sea = "", shore = "";
const first = Math.ceil(lo / MAP.interval), last = Math.floor(hi / MAP.interval);
for (let k = first; k <= last; k++) {
  const level = k * MAP.interval;
  const d = path(contour(level));
  if (!d) continue;
  if (level < MAP.water) { if (k % 2 === 0) sea += d; }
  else if (k % 5 === 0) landIdx += d;
  else land += d;
}
shore = path(contour(MAP.water));

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">
<rect width="${W}" height="${H}" fill="#f3eee2"/>
<g fill="none" stroke-linejoin="round" stroke-linecap="round">
<path d="${sea}" stroke="#7aa4bf" stroke-opacity=".55" stroke-width="1"/>
<path d="${shore}" stroke="#4f86ab" stroke-width="2"/>
<path d="${land}" stroke="#9a6a40" stroke-opacity=".5" stroke-width="1"/>
<path d="${landIdx}" stroke="#8a5a32" stroke-opacity=".85" stroke-width="1.8"/>
</g></svg>`;
mkdirSync(new URL("../public/", import.meta.url), { recursive: true });
writeFileSync(new URL("../public/fallback.svg", import.meta.url), svg);
console.log(`fallback.svg ${(svg.length / 1024).toFixed(0)} KB, levels ${first}..${last}`);

// One terrain function for the build-time plate (Node) and the reroll (browser).
// The plate is 900 × 600 units. Places push the land up or down where they sit,
// so a reroll changes the country around them but a lake stays a lake.

export const PLATE = { w: 900, h: 600, cols: 8, rows: 6 };
export const MAP = { scale: 250, amps: [0.55, 0.27, 0.13, 0.065], shift: [17.31, 9.77], water: -0.16, interval: 0.06, base: 0.6 };

export type Kind = "water" | "hill" | "ridge" | "wood" | "fort" | "point" | "town" | "post";
export type Place = { id: string; name: string; kind: Kind; x: number; y: number; to?: [number, number]; lx?: number; ly?: number };

// Alphabetical, because the gazetteer is.
export const PLACES: Place[] = [
  { id: "brickhill", name: "Brickhill", kind: "hill", x: 190, y: 160 },
  { id: "folia", name: "Folia Ridge", kind: "ridge", x: 320, y: 420, to: [470, 520] },
  { id: "lively", name: "Lively Wood", kind: "wood", x: 335, y: 245 },
  { id: "keep", name: "Map Keep", kind: "fort", x: 140, y: 440 },
  { id: "notch", name: "Notch Island", kind: "point", x: 652, y: 248 },
  { id: "post", name: "Post", kind: "post", x: 500, y: 88 },
  { id: "sylant", name: "Sylant", kind: "town", x: 795, y: 485 },
  { id: "unstable", name: "Unstable Water", kind: "water", x: 600, y: 320 },
];

export const gridRef = (p: { x: number; y: number }) =>
  "ABCDEFGH"[Math.min(PLATE.cols - 1, Math.floor(p.x / (PLATE.w / PLATE.cols)))] + (Math.min(PLATE.rows - 1, Math.floor(p.y / (PLATE.h / PLATE.rows))) + 1);

export function fnv1a(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
export function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const NAME_SEED = fnv1a("brick_bread");
export function offsets(seed: number): [number, number] {
  const r = mulberry32(seed);
  return [20 + r() * 180, 20 + r() * 180];
}

// Ashima/Gustavson 2D simplex noise (webgl-noise, MIT).
const mod289 = (x: number) => x - Math.floor(x * (1 / 289)) * 289;
const permute = (x: number) => mod289((x * 34 + 1) * x);
const C0 = 0.211324865405187, C1 = 0.366025403784439, C2 = -0.577350269189626, C3 = 0.024390243902439;
export function snoise(vx: number, vy: number) {
  const s = (vx + vy) * C1;
  let ix = Math.floor(vx + s), iy = Math.floor(vy + s);
  const t = (ix + iy) * C0;
  const x0x = vx - ix + t, x0y = vy - iy + t;
  const i1x = x0x > x0y ? 1 : 0, i1y = x0x > x0y ? 0 : 1;
  const x1x = x0x + C0 - i1x, x1y = x0y + C0 - i1y;
  const x2x = x0x + C2, x2y = x0y + C2;
  ix = mod289(ix); iy = mod289(iy);
  const p0 = permute(permute(iy) + ix), p1 = permute(permute(iy + i1y) + ix + i1x), p2 = permute(permute(iy + 1) + ix + 1);
  let m0 = Math.max(0.5 - (x0x * x0x + x0y * x0y), 0), m1 = Math.max(0.5 - (x1x * x1x + x1y * x1y), 0), m2 = Math.max(0.5 - (x2x * x2x + x2y * x2y), 0);
  m0 *= m0; m0 *= m0; m1 *= m1; m1 *= m1; m2 *= m2; m2 *= m2;
  const fr = (v: number) => v - Math.floor(v);
  const xa = 2 * fr(p0 * C3) - 1, xb = 2 * fr(p1 * C3) - 1, xc = 2 * fr(p2 * C3) - 1;
  const ha = Math.abs(xa) - 0.5, hb = Math.abs(xb) - 0.5, hc = Math.abs(xc) - 0.5;
  const a0 = xa - Math.floor(xa + 0.5), a1 = xb - Math.floor(xb + 0.5), a2 = xc - Math.floor(xc + 0.5);
  m0 *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + ha * ha);
  m1 *= 1.79284291400159 - 0.85373472095314 * (a1 * a1 + hb * hb);
  m2 *= 1.79284291400159 - 0.85373472095314 * (a2 * a2 + hc * hc);
  return 130 * (m0 * (a0 * x0x + ha * x0y) + m1 * (a1 * x1x + hb * x1y) + m2 * (a2 * x2x + hc * x2y));
}

const gauss = (d2: number, s: number) => Math.exp(-d2 / (2 * s * s));
function segDist2(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  const qx = ax + t * dx - px, qy = ay + t * dy - py;
  return qx * qx + qy * qy;
}
/** What the places do to the land (independent of the seed). */
export function shaping(x: number, y: number) {
  let h = 0;
  for (const p of PLACES) {
    const d2 = (x - p.x) ** 2 + (y - p.y) ** 2;
    if (p.kind === "water") h -= 0.95 * gauss(d2, 92);
    else if (p.kind === "hill") h += 0.62 * gauss(d2, 52);
    else if (p.kind === "ridge") h += 0.42 * gauss(segDist2(x, y, p.x, p.y, p.to![0], p.to![1]), 30);
    else if (p.kind === "point") h += 0.85 * gauss(d2, 22);
    else if (p.kind === "town" || p.kind === "fort" || p.kind === "post" || p.kind === "wood") h += 0.22 * gauss(d2, 60);
  }
  return h;
}
export function noiseAt(x: number, y: number, off: [number, number]) {
  const u = x / MAP.scale, v = y / MAP.scale;
  let h = 0, f = 1;
  for (let o = 0; o < MAP.amps.length; o++) {
    h += MAP.amps[o] * snoise(u * f + off[0] + o * MAP.shift[0], v * f + off[1] + o * MAP.shift[1]);
    f *= 2;
  }
  return h * MAP.base;
}

/** Height grid for a seed, step in plate units. */
export function grid(off: [number, number], step: number) {
  const cols = Math.floor(PLATE.w / step) + 1, rows = Math.floor(PLATE.h / step) + 1;
  const g = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = c * step, y = r * step;
    g[r * cols + c] = noiseAt(x, y, off) + shaping(x, y);
  }
  return { g, cols, rows, step };
}

export type Seg = [number, number, number, number];
/** Marching squares: line segments where the grid crosses `level`. */
export function contour(G: { g: Float32Array; cols: number; rows: number; step: number }, level: number, out: Seg[] = []) {
  const { g, cols, rows, step: S } = G;
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
    const a = g[r * cols + c], b = g[r * cols + c + 1], d = g[(r + 1) * cols + c], e = g[(r + 1) * cols + c + 1];
    const pts: number[] = [];
    if ((a < level) !== (b < level)) pts.push((c + (level - a) / (b - a)) * S, r * S);
    if ((b < level) !== (e < level)) pts.push((c + 1) * S, (r + (level - b) / (e - b)) * S);
    if ((d < level) !== (e < level)) pts.push((c + (level - d) / (e - d)) * S, (r + 1) * S);
    if ((a < level) !== (d < level)) pts.push(c * S, (r + (level - a) / (d - a)) * S);
    if (pts.length >= 4) out.push([pts[0], pts[1], pts[2], pts[3]]);
    if (pts.length === 8) out.push([pts[4], pts[5], pts[6], pts[7]]);
  }
  return out;
}
export function levels(G: { g: Float32Array }) {
  let lo = Infinity, hi = -Infinity;
  for (const v of G.g) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const out: { level: number; index: boolean; shore: boolean }[] = [];
  for (let k = Math.ceil(MAP.water / MAP.interval); k * MAP.interval <= hi; k++) {
    const level = k * MAP.interval;
    if (level < MAP.water) continue;
    out.push({ level, index: k % 5 === 0, shore: false });
  }
  out.push({ level: MAP.water, index: false, shore: true });
  return out;
}

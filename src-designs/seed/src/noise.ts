// One terrain function, three runtimes: this file (browser CPU + Node build script)
// and its TSL twin in map.ts. Keep the constants in sync with MAP below.

export const MAP = {
  scale: 560,          // px per noise unit
  octaves: 4,
  amps: [0.55, 0.27, 0.13, 0.065],
  octShift: [17.31, 9.77],
  water: -0.2,         // sea level
  interval: 0.07,      // contour interval
  liftRadius: 170,     // px
};

/** FNV-1a, 32-bit. */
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
/** Seed → offset into noise space. Kept small so float32 on the GPU stays precise. */
export function offsets(seed: number): [number, number] {
  const r = mulberry32(seed);
  return [20 + r() * 180, 20 + r() * 180];
}
export const todayKey = (d = new Date()) => d.toISOString().slice(0, 10); // UTC: same map for everyone
export const dailySeed = (d = new Date()) => fnv1a(`brick_bread:${todayKey(d)}`);
export const defaultSeed = () => fnv1a("brick_bread");
/** Show a seed the way the game does: a signed integer. */
export const showSeed = (s: number) => (s | 0).toString();

// Ashima/Stefan Gustavson 2D simplex noise (webgl-noise, MIT).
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
  const p0 = permute(permute(iy) + ix);
  const p1 = permute(permute(iy + i1y) + ix + i1x);
  const p2 = permute(permute(iy + 1) + ix + 1);
  let m0 = Math.max(0.5 - (x0x * x0x + x0y * x0y), 0);
  let m1 = Math.max(0.5 - (x1x * x1x + x1y * x1y), 0);
  let m2 = Math.max(0.5 - (x2x * x2x + x2y * x2y), 0);
  m0 *= m0; m0 *= m0; m1 *= m1; m1 *= m1; m2 *= m2; m2 *= m2;
  const fr = (v: number) => v - Math.floor(v);
  const xa = 2 * fr(p0 * C3) - 1, xb = 2 * fr(p1 * C3) - 1, xc = 2 * fr(p2 * C3) - 1;
  const ha = Math.abs(xa) - 0.5, hb = Math.abs(xb) - 0.5, hc = Math.abs(xc) - 0.5;
  const a0 = xa - Math.floor(xa + 0.5), a1 = xb - Math.floor(xb + 0.5), a2 = xc - Math.floor(xc + 0.5);
  m0 *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + ha * ha);
  m1 *= 1.79284291400159 - 0.85373472095314 * (a1 * a1 + hb * hb);
  m2 *= 1.79284291400159 - 0.85373472095314 * (a2 * a2 + hc * hc);
  const g0 = a0 * x0x + ha * x0y, g1 = a1 * x1x + hb * x1y, g2 = a2 * x2x + hc * x2y;
  return 130 * (m0 * g0 + m1 * g1 + m2 * g2);
}

/** Terrain height at a page pixel for a given seed offset. Roughly −1…1. */
export function height(px: number, py: number, off: [number, number]) {
  const x = px / MAP.scale, y = py / MAP.scale;
  let h = 0, f = 1;
  for (let o = 0; o < MAP.octaves; o++) {
    h += MAP.amps[o] * snoise(x * f + off[0] + o * MAP.octShift[0], y * f + off[1] + o * MAP.octShift[1]);
    f *= 2;
  }
  return h;
}
/** Map units for labels: metres above sea level (a map convention, not a measurement). */
export const elevation = (h: number) => Math.max(0, Math.round((h - MAP.water) * 1500));

/** Local maxima on a coarse grid. */
export function summits(w: number, hgt: number, off: [number, number], step = 18, min = 0.22) {
  const cols = Math.ceil(w / step) + 1, rows = Math.ceil(hgt / step) + 1;
  const g = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) g[r * cols + c] = height(c * step, r * step, off);
  const out: { x: number; y: number; h: number }[] = [];
  for (let r = 1; r < rows - 1; r++)
    for (let c = 1; c < cols - 1; c++) {
      const v = g[r * cols + c];
      if (v < min) continue;
      let peak = true;
      for (let dr = -1; dr <= 1 && peak; dr++) for (let dc = -1; dc <= 1; dc++) {
        if ((dr || dc) && g[(r + dr) * cols + c + dc] >= v) { peak = false; break; }
      }
      if (peak) out.push(refine(c * step, r * step, v, off, step));
    }
  return out;
}
// climb to the true local maximum (sub-grid) so the marker sits on the drawn peak
function refine(x: number, y: number, h: number, off: [number, number], step: number) {
  let s = step / 2;
  while (s > 0.75) {
    let best = { x, y, h };
    for (const [dx, dy] of [[s, 0], [-s, 0], [0, s], [0, -s], [s, s], [-s, -s], [s, -s], [-s, s]]) {
      const v = height(x + dx, y + dy, off);
      if (v > best.h) best = { x: x + dx, y: y + dy, h: v };
    }
    if (best.x === x && best.y === y) s /= 2;
    else ({ x, y, h } = best);
  }
  return { x, y, h };
}

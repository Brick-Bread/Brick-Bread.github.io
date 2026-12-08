import * as THREE from "three";
import type { BoxInfo } from "../bus";
import data from "../../../shared/portfolio.json";

export const STENCIL = '"Big Shoulders Stencil Variable", Impact, sans-serif';
export const SANS = '"Archivo Variable", system-ui, sans-serif';
export const CREAM = "#f3ede1";
export const ATLAS = { cols: 4, rows: 8, w: 2048, h: 1536 };

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return [c, c.getContext("2d")!] as const;
}
function tex(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function fit(ctx: CanvasRenderingContext2D, text: string, font: (px: number) => string, px: number, maxW: number) {
  let s = px;
  ctx.font = font(s);
  while (ctx.measureText(text).width > maxW && s > 10) { s -= 2; ctx.font = font(s); }
  return s;
}

/** Corrugated steel: vertical ribs that multiply the instance colour. */
export function corrugation() {
  const [c, x] = canvas(64, 4);
  for (let i = 0; i < 64; i++) {
    const v = 0.5 + 0.5 * Math.cos((i / 64) * Math.PI * 2);
    const g = Math.round(255 * (0.8 + 0.2 * v));
    x.fillStyle = `rgb(${g},${g},${g})`;
    x.fillRect(i, 0, 1, 4);
  }
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(10, 1);
  return t;
}

/** One atlas for every container's side and roof markings. cell 2i = side, 2i+1 = roof. */
export function atlas(boxes: BoxInfo[]) {
  const [c, x] = canvas(ATLAS.w, ATLAS.h);
  const cw = ATLAS.w / ATLAS.cols, ch = ATLAS.h / ATLAS.rows;
  boxes.forEach((b, i) => {
    // side
    let k = 2 * i, ox = (k % ATLAS.cols) * cw, oy = Math.floor(k / ATLAS.cols) * ch;
    x.save(); x.translate(ox, oy);
    x.fillStyle = CREAM;
    x.textBaseline = "top";
    x.font = `800 34px ${STENCIL}`;
    x.fillText(b.code, 18, 14);
    x.font = `700 22px ${SANS}`;
    x.globalAlpha = 0.85;
    x.fillText("22G1", 18, 54);
    x.globalAlpha = 1;
    const s = fit(x, b.label.toUpperCase(), (p) => `800 ${p}px ${STENCIL}`, 112, cw - 40);
    x.font = `800 ${s}px ${STENCIL}`;
    x.textBaseline = "alphabetic";
    x.fillText(b.label.toUpperCase(), 16, ch - 22);
    x.textAlign = "right"; x.textBaseline = "top";
    x.font = `700 21px ${STENCIL}`;
    b.marks.slice(0, 3).forEach((m, j) => x.fillText(m.toUpperCase(), cw - 18, 16 + j * 24));
    x.restore();
    // roof
    k = 2 * i + 1; ox = (k % ATLAS.cols) * cw; oy = Math.floor(k / ATLAS.cols) * ch;
    x.save(); x.translate(ox, oy);
    x.fillStyle = CREAM;
    x.textAlign = "center"; x.textBaseline = "middle";
    const rs = fit(x, b.label.toUpperCase(), (p) => `800 ${p}px ${STENCIL}`, 120, cw - 60);
    x.font = `800 ${rs}px ${STENCIL}`;
    x.fillText(b.label.toUpperCase(), cw / 2, ch / 2 + 6);
    x.font = `800 26px ${STENCIL}`;
    x.globalAlpha = 0.8;
    x.fillText(b.code.split(" ").slice(1).join(" "), cw / 2, 26);
    x.restore();
  });
  const t = tex(c);
  t.generateMipmaps = true;
  return t;
}

/** Door end: locking bars, seam, hinges. Transparent, paints over any colour. */
export function doors() {
  const [c, x] = canvas(256, 256);
  x.strokeStyle = "rgba(0,0,0,0.45)"; x.lineWidth = 4;
  x.beginPath(); x.moveTo(128, 6); x.lineTo(128, 250); x.stroke();
  for (const bx of [38, 92, 164, 218]) {
    x.fillStyle = "rgba(0,0,0,0.35)"; x.fillRect(bx - 1, 8, 8, 240);
    x.fillStyle = "rgba(235,232,224,0.9)"; x.fillRect(bx - 3, 8, 6, 240);
    x.fillStyle = "rgba(235,232,224,1)"; x.fillRect(bx - 7, 118, 14, 22);
  }
  x.fillStyle = "rgba(0,0,0,0.4)";
  for (const hy of [30, 128, 222]) { x.fillRect(0, hy, 10, 14); x.fillRect(246, hy, 10, 14); }
  return tex(c);
}

/** Yard ground: concrete slabs, painted slots, the inspection bay, crane rails. */
export function ground(opts: { w: number; d: number; slots: [number, number][]; L: number; W: number; bay: [number, number]; rails: number[] }) {
  const s = 24;
  const [c, x] = canvas(opts.w * s, opts.d * s);
  const P = (wx: number, wz: number) => [(wx + opts.w / 2) * s, (wz + opts.d / 2) * s] as const;
  x.fillStyle = "#d9d3c6"; x.fillRect(0, 0, c.width, c.height);
  // slab joints
  x.strokeStyle = "rgba(27,42,70,0.08)"; x.lineWidth = 2;
  for (let gx = 0; gx <= opts.w; gx += 6) { x.beginPath(); x.moveTo(gx * s, 0); x.lineTo(gx * s, c.height); x.stroke(); }
  for (let gz = 0; gz <= opts.d; gz += 6) { x.beginPath(); x.moveTo(0, gz * s); x.lineTo(c.width, gz * s); x.stroke(); }
  // speckle
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = Math.random() < 0.5 ? "rgba(27,42,70,0.05)" : "rgba(255,255,255,0.12)";
    x.fillRect(Math.random() * c.width, Math.random() * c.height, 2, 2);
  }
  // slot outlines
  x.strokeStyle = "#e6a91c"; x.lineWidth = 4;
  for (const [sx, sz] of opts.slots) {
    const [a, b] = P(sx - opts.L / 2 - 0.15, sz - opts.W / 2 - 0.15);
    x.strokeRect(a, b, (opts.L + 0.3) * s, (opts.W + 0.3) * s);
  }
  // bay with hatching
  {
    const [a, b] = P(opts.bay[0] - opts.L / 2 - 0.6, opts.bay[1] - opts.W / 2 - 0.6);
    const bw = (opts.L + 1.2) * s, bh = (opts.W + 1.2) * s;
    x.save();
    x.beginPath(); x.rect(a, b, bw, bh); x.clip();
    x.fillStyle = "rgba(240,179,35,0.16)"; x.fillRect(a, b, bw, bh);
    x.strokeStyle = "rgba(230,169,28,0.9)"; x.lineWidth = 10;
    for (let i = -bh; i < bw; i += 34) { x.beginPath(); x.moveTo(a + i, b + bh); x.lineTo(a + i + bh, b); x.stroke(); }
    x.restore();
    x.strokeStyle = "#1b2a46"; x.lineWidth = 6; x.strokeRect(a, b, bw, bh);
    x.fillStyle = "#1b2a46"; x.font = `800 ${Math.round(s * 1.3)}px ${STENCIL}`; x.textBaseline = "top";
    x.fillText("BAY 01  ·  INSPECTION", a, b + bh + 10);
  }
  // rails
  for (const rz of opts.rails) {
    const [, b] = P(0, rz);
    x.fillStyle = "rgba(27,42,70,0.35)"; x.fillRect(0, b - 5, c.width, 4); x.fillRect(0, b + 3, c.width, 4);
  }
  // fade the edges into the page
  x.globalCompositeOperation = "destination-in";
  const g = x.createRadialGradient(c.width * 0.52, c.height * 0.5, c.height * 0.25, c.width * 0.52, c.height * 0.5, c.height * 0.62);
  g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  return tex(c);
}

/** Office sign: the real hardware list from data.servers. */
export function sign() {
  const [c, x] = canvas(1024, 600);
  x.fillStyle = "#1b2a46"; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#f0b323"; x.fillRect(0, 0, c.width, 96);
  x.fillStyle = "#1b2a46"; x.font = `800 64px ${STENCIL}`; x.textBaseline = "middle";
  x.fillText("YARD OFFICE · HARDWARE", 36, 52);
  const gib = (n: number) => (n >= 1000 ? `${+(n / 1000).toFixed(1)} TB` : `${n} GiB`);
  (data as any).servers.forEach((s: any, i: number) => {
    const y = 160 + i * 150;
    x.fillStyle = "#f0b323"; x.font = `800 58px ${STENCIL}`; x.textBaseline = "alphabetic";
    x.fillText(String(s.name).toUpperCase(), 36, y + 20);
    x.fillStyle = CREAM; x.font = `600 40px ${SANS}`;
    const line1 = s.cpu ? `${s.cpu} · ${s.cores} cores` : "storage";
    const line2 = [s.memGiB ? `${s.memGiB} GiB RAM` : null, `${gib(s.diskUsedGiB)} of ${gib(s.diskGiB)} used`].filter(Boolean).join(" · ");
    x.fillText(line1, 270, y);
    x.globalAlpha = 0.75; x.font = `500 34px ${SANS}`; x.fillText(line2, 270, y + 46); x.globalAlpha = 1;
  });
  return tex(c);
}

/** What you see through the open doors. */
export function interior(b: BoxInfo) {
  const [c, x] = canvas(512, 544);
  const g = x.createRadialGradient(256, 330, 20, 256, 300, 380);
  g.addColorStop(0, "#3b2d20"); g.addColorStop(1, "#0d0a08");
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = "rgba(255,255,255,0.05)"; x.lineWidth = 2;
  for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(256, 300); x.lineTo(i * 46, 544); x.stroke(); }
  x.fillStyle = "#f0b323"; x.textAlign = "center"; x.textBaseline = "middle";
  const s = fit(x, b.label.toUpperCase(), (p) => `800 ${p}px ${STENCIL}`, 120, 440);
  x.font = `800 ${s}px ${STENCIL}`; x.fillText(b.label.toUpperCase(), 256, 230);
  if (b.sub) { x.fillStyle = CREAM; x.font = `600 34px ${SANS}`; x.fillText(b.sub, 256, 310); }
  x.fillStyle = "rgba(243,237,225,0.7)"; x.font = `700 26px ${SANS}`; x.fillText("OPEN IN THE MANIFEST →", 256, 400);
  return tex(c);
}

import * as THREE from "three";
import type { BoxInfo } from "../bus";

export const STENCIL = '"Big Shoulders Stencil Variable", Impact, sans-serif';
export const SANS = '"Archivo Variable", system-ui, sans-serif';
const PAINT = "#f4f4f2";
export const ATLAS = { cols: 2, rows: 8, w: 1024, h: 1536 };

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return [c, c.getContext("2d")!] as const;
}
function tex(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function fit(x: CanvasRenderingContext2D, text: string, px: number, maxW: number) {
  let s = px;
  x.font = `800 ${s}px ${STENCIL}`;
  while (x.measureText(text).width > maxW && s > 10) { s -= 2; x.font = `800 ${s}px ${STENCIL}`; }
}

export function corrugation() {
  const [c, x] = canvas(64, 4);
  for (let i = 0; i < 64; i++) {
    const g = Math.round(255 * (0.8 + 0.1 * (1 + Math.cos((i / 64) * Math.PI * 2))));
    x.fillStyle = `rgb(${g},${g},${g})`;
    x.fillRect(i, 0, 1, 4);
  }
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(10, 1);
  return t;
}

/** The name painted on each container: cell 2i = side, 2i+1 = roof. */
export function atlas(boxes: BoxInfo[]) {
  const [c, x] = canvas(ATLAS.w, ATLAS.h);
  const cw = ATLAS.w / ATLAS.cols, ch = ATLAS.h / ATLAS.rows;
  boxes.forEach((b, i) => {
    for (const k of [2 * i, 2 * i + 1]) {
      const ox = (k % ATLAS.cols) * cw, oy = Math.floor(k / ATLAS.cols) * ch;
      x.save(); x.translate(ox, oy);
      x.fillStyle = PAINT; x.textAlign = "center"; x.textBaseline = "middle";
      fit(x, b.label, 120, cw - 60);
      x.fillText(b.label, cw / 2, ch / 2 + 6);
      x.restore();
    }
  });
  return tex(c);
}

export function doors() {
  const [c, x] = canvas(256, 256);
  x.strokeStyle = "rgba(0,0,0,0.45)"; x.lineWidth = 4;
  x.beginPath(); x.moveTo(128, 6); x.lineTo(128, 250); x.stroke();
  for (const bx of [38, 92, 164, 218]) {
    x.fillStyle = "rgba(0,0,0,0.35)"; x.fillRect(bx - 1, 8, 8, 240);
    x.fillStyle = "rgba(225,225,220,0.9)"; x.fillRect(bx - 3, 8, 6, 240);
    x.fillStyle = "rgba(225,225,220,1)"; x.fillRect(bx - 7, 118, 14, 22);
  }
  return tex(c);
}

/** Asphalt with the same painted bays, lane and gate as the 2D plan (1 px of plan = 1/30 m). */
export function ground(boxes: BoxInfo[], drop: { x: number; y: number }) {
  const s = 2; // canvas px per plan px
  const [c, x] = canvas(1000 * s, 620 * s);
  x.fillStyle = "#3a3d40"; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 5000; i++) {
    x.fillStyle = Math.random() < 0.5 ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.04)";
    x.fillRect(Math.random() * c.width, Math.random() * c.height, 2, 2);
  }
  x.scale(s, s);
  x.strokeStyle = "rgba(255,194,14,0.85)"; x.lineWidth = 2.5;
  for (const b of boxes) {
    const w = b.long ? 366 : 182;
    x.strokeRect(b.x - w / 2 - 8, b.y - 37 - 8, w + 16, 74 + 16);
  }
  x.setLineDash([22, 16]); x.lineWidth = 4; x.strokeStyle = "rgba(255,194,14,0.6)";
  x.beginPath(); x.moveTo(120, 566); x.lineTo(930, 566); x.stroke();
  x.setLineDash([]);
  x.strokeStyle = "#ffc20e"; x.lineWidth = 3;
  x.strokeRect(drop.x - 200, drop.y - 50, 400, 100);
  x.strokeStyle = "#6c7176"; x.lineWidth = 4;
  x.beginPath(); x.moveTo(40, 56); x.lineTo(960, 56); x.moveTo(40, 586); x.lineTo(960, 586); x.stroke();
  return tex(c);
}

export function interior(b: BoxInfo) {
  const [c, x] = canvas(512, 544);
  const g = x.createRadialGradient(256, 330, 20, 256, 300, 380);
  g.addColorStop(0, "#3b3020"); g.addColorStop(1, "#0d0b08");
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#ffc20e"; x.textAlign = "center"; x.textBaseline = "middle";
  fit(x, b.label, 110, 440);
  x.fillText(b.label, 256, 272);
  return tex(c);
}

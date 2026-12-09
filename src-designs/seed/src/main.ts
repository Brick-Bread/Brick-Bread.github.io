import "@fontsource-variable/overpass/wght.css";
import "@fontsource-variable/overpass/wght-italic.css";
import "./style.css";
import { PLATE, MAP, NAME_SEED, offsets, grid, contour, levels, type Seg } from "./noise";

// The plate loads as a printed SVG. Reroll redraws the land on a canvas;
// the places stay where they are, and the land around them changes.

const plate = document.querySelector<HTMLElement>(".plate")!;
const map = document.querySelector<HTMLElement>(".plate__map")!;
const canvas = document.getElementById("plate-canvas") as HTMLCanvasElement;
const reroll = document.getElementById("reroll") as HTMLButtonElement;
const back = document.getElementById("back") as HTMLButtonElement;
const seedOut = document.getElementById("seed")!;
const seedFrom = document.getElementById("seed-from")!;
const still = matchMedia("(prefers-reduced-motion: reduce)");
const STEP = 5;

type Grid = ReturnType<typeof grid>;
let seed = NAME_SEED;
let current: Grid | null = null;
let busy = false;

const ctx = canvas.getContext("2d")!;
const mask = document.createElement("canvas");
const mctx = mask.getContext("2d")!;

function draw(G: Grid) {
  const r = map.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(r.width * dpr)) { canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr); }
  const k = (r.width * dpr) / PLATE.w;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#f6f8f5";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // water tint: one pixel per grid cell, smoothed up, same as the printed plate
  mask.width = G.cols; mask.height = G.rows;
  const img = mctx.createImageData(G.cols, G.rows);
  for (let i = 0; i < G.g.length; i++) {
    const t = Math.max(0, Math.min(1, (MAP.water - G.g[i]) / 0.04));
    img.data[i * 4] = 220; img.data[i * 4 + 1] = 231; img.data[i * 4 + 2] = 239; img.data[i * 4 + 3] = Math.round(255 * t);
  }
  mctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.drawImage(mask, -G.step / 2, -G.step / 2, G.cols * G.step, G.rows * G.step);
  const minor: Seg[] = [], index: Seg[] = [], shore: Seg[] = [];
  for (const L of levels(G)) contour(G, L.level, L.shore ? shore : L.index ? index : minor);
  const stroke = (segs: Seg[], color: string, width: number) => {
    ctx.beginPath();
    for (const s of segs) { ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); }
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = "round"; ctx.stroke();
  };
  stroke(minor, "rgba(139,94,60,0.42)", 0.8);
  stroke(index, "rgba(139,94,60,0.85)", 1.4);
  stroke(shore, "#2f6a9e", 1.6);
}

function mix(a: Grid, b: Grid, t: number): Grid {
  const g = new Float32Array(a.g.length);
  for (let i = 0; i < g.length; i++) g[i] = a.g[i] + (b.g[i] - a.g[i]) * t;
  return { ...a, g };
}

function setSeed(s: number) {
  seed = s;
  seedOut.textContent = String(s | 0);
  seedFrom.textContent = s === NAME_SEED ? "from the name brick_bread." : "rerolled. The places stay where they were.";
  back.hidden = s === NAME_SEED;
}

function goTo(next: number) {
  if (busy) return;
  busy = true;
  reroll.disabled = back.disabled = true;
  const from = current || grid(offsets(seed), STEP);
  const to = grid(offsets(next), STEP);
  plate.classList.add("drawn");
  setSeed(next);
  const done = () => { current = to; draw(to); busy = false; reroll.disabled = back.disabled = false; };
  if (still.matches) return done();
  const t0 = performance.now(), D = 2000;
  const frame = (now: number) => {
    const p = Math.min(1, (now - t0) / D);
    const e = -(Math.cos(Math.PI * p) - 1) / 2; // sine.inOut
    draw(mix(from, to, e));
    if (p < 1) requestAnimationFrame(frame);
    else done();
  };
  requestAnimationFrame(frame);
}

reroll.hidden = false;
reroll.addEventListener("click", () => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  goTo(a[0]);
});
back.addEventListener("click", () => goTo(NAME_SEED));
let rt = 0;
addEventListener("resize", () => {
  if (!current || busy) return;
  clearTimeout(rt);
  rt = window.setTimeout(() => current && draw(current), 120);
});

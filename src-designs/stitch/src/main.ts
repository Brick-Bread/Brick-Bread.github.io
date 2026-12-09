import "@fontsource/jersey-10";
import "@fontsource-variable/literata";
import "./style.css";
import { CustomEase } from "gsap/CustomEase";
import { gsap } from "gsap";
import charts from "./generated/charts.json";
import { PALETTE } from "../scripts/chart.mjs";
import { Knitter, type ChartData, type Setup } from "./knit";

gsap.registerPlugin(CustomEase);
const reduce = matchMedia("(prefers-reduced-motion: reduce)");

// Yarn tension: stretched on the needle, a small give, then rest. Sampled for the worker.
const yarn = CustomEase.create("yarn", "M0,0 C0.18,0 0.24,1.16 0.46,1.1 0.62,1.05 0.72,0.99 1,1");
const LUT = Array.from({ length: 65 }, (_, i) => yarn(i / 64));

const toChart = (c: { cols: number; rows: number; cells: string }): ChartData => ({
  cols: c.cols, rows: c.rows, cells: Uint8Array.from(c.cells, (ch) => +ch),
});
const WIDE = toChart(charts.wide), NARROW = toChart(charts.narrow);

const art = document.querySelector<HTMLElement>("[data-panel]")!;
const canvas = art.querySelector<HTMLCanvasElement>(".sampler-canvas")!;
const again = document.querySelector<HTMLButtonElement>("[data-again]")!;

/* The canvas lives in a worker when it can, so knitting never blocks scrolling. */
type Msg = Record<string, unknown>;
let post: (m: Msg) => void;
const canOffscreen = "transferControlToOffscreen" in HTMLCanvasElement.prototype && typeof OffscreenCanvas !== "undefined" && !location.search.includes("main-thread");
let worker: Worker | null = null;
if (canOffscreen) { try { worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }); } catch { worker = null; } }
if (worker) {
  const off = canvas.transferControlToOffscreen();
  worker.postMessage({ type: "init", id: "s", canvas: off }, [off]);
  post = (m) => worker!.postMessage({ ...m, id: "s" });
} else {
  const k = new Knitter(canvas, (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h }));
  let running = false;
  const loop = (now: number) => { if (k.draw(now)) requestAnimationFrame(loop); else running = false; };
  post = (m) => {
    if (m.type === "setup") k.setup(m.setup as Setup);
    else if (m.type === "start") k.start(performance.now());
    else if (m.type === "pointer") k.pointer(m.x as number, m.y as number);
    else if (m.type === "leave") k.leave();
    if (!running) { running = true; requestAnimationFrame(loop); }
  };
}

let key = "";
function setup(animate: boolean, force = false) {
  const w = art.clientWidth;
  const chart = w < 560 ? NARROW : WIDE;
  const sw = Math.max(4, Math.min(10, Math.floor(w / chart.cols)));
  const sh = Math.max(3, Math.round(sw * 0.8));
  const k = `${chart.cols}:${sw}`;
  if (k === key && !force) return;
  key = k;
  canvas.style.width = `${chart.cols * sw}px`;
  canvas.style.height = `${chart.rows * sh}px`;
  post({ type: "setup", setup: { chart, sw, sh, animate, tug: !reduce.matches, palette: PALETTE, lut: LUT, dpr: Math.min(2, Math.round(devicePixelRatio || 1)) } });
}

// Shown finished.
setup(false);
art.classList.add("is-live");
again.hidden = reduce.matches;
reduce.addEventListener("change", () => { again.hidden = reduce.matches; setup(false, true); });

again.addEventListener("click", () => {
  setup(true, true);
  post({ type: "start" });
});

canvas.addEventListener("pointermove", (e) => {
  if (reduce.matches) return;
  const r = canvas.getBoundingClientRect();
  post({ type: "pointer", x: e.clientX - r.left, y: e.clientY - r.top });
});
canvas.addEventListener("pointerleave", () => post({ type: "leave" }));

let rt = 0;
addEventListener("resize", () => { clearTimeout(rt); rt = window.setTimeout(() => setup(false), 150); });

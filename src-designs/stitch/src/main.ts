import "@fontsource/jersey-10";
import "@fontsource/jersey-10-charted";
import "@fontsource-variable/literata";
import "./style.css";
import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import charts from "./generated/charts.json";
import { TILES, PALETTE } from "../scripts/chart.mjs";
import { Knitter, type ChartData, type Setup } from "./knit";

gsap.registerPlugin(CustomEase);
const root = document.documentElement;
const $ = <T extends Element = HTMLElement>(s: string, p: ParentNode = document) => p.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string, p: ParentNode = document) => Array.from(p.querySelectorAll(s)) as T[];

/* ---------------- motion ---------------- */
const mq = matchMedia("(prefers-reduced-motion: reduce)");
let motionPref = (root.dataset.motion as "system" | "on" | "off") || "system";
const reduced = () => motionPref === "off" || (motionPref === "system" && mq.matches);
function syncMotion() {
  root.classList.toggle("reduce", reduced());
  $$<HTMLButtonElement>("[data-motion-set]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.motionSet === motionPref)));
  if (reduced()) surfaces.forEach((s) => s.finish());
}
$$<HTMLButtonElement>("[data-motion-set]").forEach((b) =>
  b.addEventListener("click", () => {
    motionPref = b.dataset.motionSet as typeof motionPref;
    root.dataset.motion = motionPref;
    try { localStorage.setItem("stitch-motion", motionPref); } catch {}
    syncMotion();
  }),
);
mq.addEventListener("change", syncMotion);

/* ---------------- yarn tension, shared as a lookup table ---------------- */
// Stretched on the needle, a small overshoot as the yarn gives, then rest.
const yarn = CustomEase.create("yarn", "M0,0 C0.18,0 0.24,1.16 0.46,1.1 0.62,1.05 0.72,0.99 1,1");
const LUT = Array.from({ length: 65 }, (_, i) => yarn(i / 64));

/* ---------------- surfaces: worker first, main thread as fallback ---------------- */
let worker: Worker | null = null;
const canOffscreen = "transferControlToOffscreen" in HTMLCanvasElement.prototype && typeof OffscreenCanvas !== "undefined" && !location.search.includes("main-thread");
if (canOffscreen) {
  try { worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }); } catch { worker = null; }
}

type Surface = {
  canvas: HTMLCanvasElement;
  setup(s: Omit<Setup, "palette" | "lut" | "dpr">): void;
  start(): void;
  finish(): void;
  pointer(x: number, y: number): void;
  leave(): void;
  started: boolean;
  last?: Omit<Setup, "palette" | "lut" | "dpr">;
};
const surfaces: Surface[] = [];
let uid = 0;

function makeSurface(canvas: HTMLCanvasElement): Surface {
  const id = `k${uid++}`;
  let post: (m: Record<string, unknown>, t?: Transferable[]) => void;
  if (worker) {
    const off = canvas.transferControlToOffscreen();
    worker.postMessage({ type: "init", id, canvas: off }, [off]);
    post = (m, t) => worker!.postMessage({ ...m, id }, t ?? []);
  } else {
    const k = new Knitter(canvas, (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h }));
    let running = false;
    const loop = (now: number) => { if (k.draw(now)) requestAnimationFrame(loop); else running = false; };
    const kick = () => { if (!running) { running = true; requestAnimationFrame(loop); } };
    post = (m) => {
      if (m.type === "setup") k.setup(m.setup as Setup);
      else if (m.type === "start") k.start(performance.now());
      else if (m.type === "pointer") k.pointer(m.x as number, m.y as number);
      else if (m.type === "leave") k.leave();
      kick();
    };
  }
  const s: Surface = {
    canvas,
    started: false,
    setup(cfg) {
      s.last = cfg;
      const { chart, sw, sh } = cfg;
      canvas.style.width = `${chart.cols * sw}px`;
      canvas.style.height = `${chart.rows * sh}px`;
      post({ type: "setup", setup: { ...cfg, animate: cfg.animate && !reduced(), palette: PALETTE, lut: LUT, dpr: Math.min(2, Math.round(devicePixelRatio || 1)) } });
    },
    start() { if (s.started) return; s.started = true; post({ type: "start" }); },
    finish() { if (s.last) { s.started = true; s.setup({ ...s.last, animate: false }); } },
    pointer(x, y) { post({ type: "pointer", x, y }); },
    leave() { post({ type: "leave" }); },
  };
  surfaces.push(s);
  return s;
}

const toChart = (c: { cols: number; rows: number; cells: string }): ChartData => ({
  cols: c.cols, rows: c.rows, cells: Uint8Array.from(c.cells, (ch) => +ch),
});
const WIDE = toChart(charts.wide), NARROW = toChart(charts.narrow);

/* ---------------- the hero panel ---------------- */
const panelArt = $("[data-panel]");
const heroCanvas = $<HTMLCanvasElement>(".panel-canvas", panelArt);
const hero = makeSurface(heroCanvas);
let heroKey = "";
function sizeHero(first = false) {
  const w = panelArt.clientWidth;
  const chart = w < 640 ? NARROW : WIDE;
  const sw = Math.max(4, Math.floor(w / chart.cols));
  const sh = Math.max(3, Math.round(sw * 0.8));
  const key = `${chart.cols}:${sw}`;
  if (key === heroKey) return;
  heroKey = key;
  root.classList.toggle("narrow-chart", chart === NARROW);
  hero.setup({ chart, sw, sh, animate: !reduced() && (first || !hero.started), tug: true });
  return { sw, sh };
}
const heroSize = sizeHero(true);
panelArt.classList.add("is-live");
// Start once fonts and layout settle, so the knit is the first thing that moves.
requestAnimationFrame(() => setTimeout(() => hero.start(), 250));

heroCanvas.addEventListener("pointermove", (e) => {
  if (reduced()) return;
  const r = heroCanvas.getBoundingClientRect();
  hero.pointer(e.clientX - r.left, e.clientY - r.top);
});
heroCanvas.addEventListener("pointerleave", () => hero.leave());

/* ---------------- section bands, knitted as they come into view ---------------- */
type BandRec = { el: HTMLElement; s: Surface; key: string };
const bands: BandRec[] = $$(".band").map((el) => ({ el, s: makeSurface($("canvas", el)), key: "" }));
function bandChart(el: HTMLElement, sw: number): ChartData {
  const tile = TILES[el.dataset.tile as keyof typeof TILES];
  const colour = +(el.dataset.colour || 1);
  const cs = getComputedStyle(el);
  const inner = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const cols = Math.max(8, Math.floor(inner / sw));
  const rows = tile.length + 2;
  const cells = new Uint8Array(cols * rows);
  for (let r = 0; r < tile.length; r++)
    for (let c = 0; c < cols; c++) cells[(r + 1) * cols + c] = tile[r][c % tile[r].length] === "X" ? colour : 0;
  return { cols, rows, cells };
}
function sizeBands() {
  const sw = heroSize?.sw ?? 8, sh = heroSize?.sh ?? 6;
  for (const b of bands) {
    const chart = bandChart(b.el, sw);
    const key = `${chart.cols}:${sw}`;
    if (key === b.key) continue;
    b.key = key;
    b.s.setup({ chart, sw, sh, animate: !reduced() && !b.s.started, tug: false });
  }
}
sizeBands();
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    bands.find((b) => b.el === e.target)?.s.start();
    io.unobserve(e.target);
  }),
  { threshold: 0.6 },
);
bands.forEach((b) => io.observe(b.el));

let rt = 0;
addEventListener("resize", () => {
  clearTimeout(rt);
  rt = window.setTimeout(() => { sizeHero(); sizeBands(); }, 150);
});
syncMotion();

/* ---------------- copy the address, live status ---------------- */
const toast = $("[data-toast]");
let tt = 0;
function say(msg: string) {
  toast.textContent = msg; toast.classList.add("show");
  clearTimeout(tt); tt = window.setTimeout(() => toast.classList.remove("show"), 2400);
}
$$<HTMLButtonElement>("[data-copy]").forEach((b) =>
  b.addEventListener("click", async () => {
    const v = b.dataset.copy!;
    const st = $("[data-copy-state]", b);
    try { await navigator.clipboard.writeText(v); st.textContent = "Copied"; say(`${v} is on your clipboard`); }
    catch { say(`Copy didn't work here. The address is ${v}`); }
    setTimeout(() => (st.textContent = "Copy address"), 2400);
  }),
);
(async () => {
  const el = document.querySelector<HTMLElement>("[data-status]");
  if (!el) return;
  const KEY = "stitch-status";
  let d: { online?: boolean; players?: { online?: number } } | null = null;
  try { const c = JSON.parse(sessionStorage.getItem(KEY) || "null"); if (c && Date.now() - c.t < 300_000) d = c.d; } catch {}
  if (!d) {
    try {
      const ctl = new AbortController(); setTimeout(() => ctl.abort(), 6000);
      const r = await fetch("https://api.mcsrvstat.us/3/play.unstablemc.gg", { signal: ctl.signal });
      if (!r.ok) return; d = await r.json();
      try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d })); } catch {}
    } catch { return; }
  }
  if (!d?.online) return;
  const n = d.players?.online;
  el.textContent = typeof n === "number" ? `Online now, ${n} ${n === 1 ? "player" : "players"}` : "Online now";
  el.hidden = false;
})();

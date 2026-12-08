import "@fontsource-variable/schibsted-grotesk/wght.css";
import "@fontsource-variable/azeret-mono/wght.css";
import "./style.css";
import gsap from "gsap";
import { offsets, dailySeed, defaultSeed, showSeed, todayKey, height, elevation } from "./noise";
import { layout, draw, undraw, type Drawn } from "./leaders";
import type { MapApi } from "./map";

const html = document.documentElement;
const host = document.getElementById("map")!;
const svg = document.getElementById("leaders") as unknown as SVGSVGElement;
const seedOut = document.getElementById("seed") as HTMLOutputElement;
const seedSub = document.getElementById("seed-sub")!;
const coords = document.getElementById("coords")!;
const reroll = document.getElementById("reroll") as HTMLButtonElement;
const today = document.getElementById("today") as HTMLButtonElement;
const toast = document.getElementById("toast")!;
const prefersReduce = matchMedia("(prefers-reduced-motion: reduce)");
const fine = matchMedia("(pointer: fine)");

const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

let reduce = false;
let map: MapApi | null = null;
let starting = false;
let drawn: Drawn | null = null;
let seed = dailySeed();
let off = offsets(seed);
let busy = false;
let ready = false;

function setSeed(s: number, label: string) {
  seed = s;
  off = offsets(s);
  seedOut.value = showSeed(s);
  seedOut.textContent = showSeed(s);
  seedSub.textContent = label;
  today.hidden = s === dailySeed();
}

// ---------- motion ----------
function readMotion() {
  const m = store.get("seed-motion") || "system";
  html.dataset.motion = m;
  reduce = m === "off" || (m === "system" && prefersReduce.matches);
  document.querySelectorAll<HTMLButtonElement>(".motion button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.m === m)));
}
document.querySelectorAll<HTMLButtonElement>(".motion button").forEach((b) =>
  b.addEventListener("click", () => { store.set("seed-motion", b.dataset.m!); readMotion(); decide(); }),
);
prefersReduce.addEventListener("change", () => { readMotion(); decide(); });

// ---------- live map or flat fallback ----------
async function canGL() {
  try {
    if (document.createElement("canvas").getContext("webgl2")) return true;
    const gpu = (navigator as any).gpu;
    return !!(gpu && (await gpu.requestAdapter()));
  } catch { return false; }
}
const saveData = (navigator as any).connection?.saveData === true;

async function decide() {
  const live = !reduce && !saveData && (await canGL());
  if (live && !map && !starting) {
    starting = true;
    setSeed(dailySeed(), `brick_bread · ${todayKey()} (UTC)`);
    seedSub.textContent = "generating terrain…";
    try {
      const { createMap } = await import("./map");
      map = await createMap(host, off);
      seedSub.textContent = `brick_bread · ${todayKey()} (UTC)`;
      html.classList.add("live");
      host.title = `Rendered with ${map.backend}`;
      // the world rises out of the sea, then the labels find their peaks
      map.uniforms.reveal.value = 0;
      map.hold(true);
      gsap.to(map.uniforms.reveal, { value: 1, duration: 2, ease: "sine.inOut", onUpdate: map.request, onComplete: () => map?.hold(false) });
      await document.fonts.ready;
      drawn = layout(svg, off);
      draw(drawn, false, 1.1);
      gsap.delayedCall(2.6, () => { ready = true; });
    } catch (e) {
      console.warn("map unavailable, using the pre-rendered sheet", e);
      flat();
    } finally {
      starting = false;
    }
  } else if (!live && map) {
    map.destroy();
    map = null;
    flat();
  } else if (!live) flat();
}
function flat() {
  html.classList.remove("live");
  svg.replaceChildren();
  drawn = null;
  setSeed(defaultSeed(), "brick_bread · default map");
}

// ---------- reroll ----------
async function morphTo(next: number, label: string) {
  if (!map || busy) return;
  busy = true;
  reroll.disabled = true;
  const nextOff = offsets(next);
  if (drawn) undraw(drawn);
  map.uniforms.offB.value.set(...nextOff);
  map.uniforms.mix.value = 0;
  map.hold(true);
  setSeed(next, label);
  const m = map;
  gsap.to(m.uniforms.mix, {
    value: 1, duration: 2, ease: "sine.inOut", onUpdate: m.request,
    onComplete: () => {
      m.uniforms.offA.value.set(...nextOff);
      m.uniforms.mix.value = 0;
      m.hold(false);
      busy = false;
      reroll.disabled = false;
    },
  });
  // labels stay; leaders find the new peaks and redraw near the end of the morph
  gsap.delayedCall(1.4, () => { drawn = layout(svg, nextOff); draw(drawn, false); });
}
reroll.addEventListener("click", () => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  morphTo(a[0], "rerolled · labels stay put");
});
today.addEventListener("click", () => morphTo(dailySeed(), `brick_bread · ${todayKey()} (UTC)`));

// ---------- pointer: lift + coordinates ----------
let last: [number, number] | null = null;
function readout(x: number, y: number) {
  const py = y + scrollY;
  const W = document.documentElement.clientWidth;
  const h = height(x, py, off);
  coords.textContent = `X ${Math.round((x - W / 2) / 2)}  Z ${Math.round(py / 2)}  ${h < -0.2 ? "water" : `${elevation(h)} m`}`;
}
addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse") return;
  last = [e.clientX, e.clientY];
  if (map && !busy) map.pointer(e.clientX, e.clientY, true);
  if (html.classList.contains("live")) readout(e.clientX, e.clientY);
}, { passive: true });
document.documentElement.addEventListener("pointerleave", () => { if (map && last) map.pointer(last[0], last[1], false); });
addEventListener("scroll", () => {
  if (last && map && fine.matches) map.pointer(last[0], last[1], true);
  if (last && html.classList.contains("live")) readout(last[0], last[1]);
}, { passive: true });

let rt = 0;
const relayout = () => {
  clearTimeout(rt);
  rt = window.setTimeout(() => { if (map && !busy && ready) { drawn = layout(svg, off); draw(drawn, true); } }, 200);
};
addEventListener("resize", relayout);
new ResizeObserver(relayout).observe(document.getElementById("main")!);

// ---------- copy ----------
let tt = 0;
document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((b) =>
  b.addEventListener("click", async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(b.dataset.copy!); ok = true; } catch { /* ignore */ }
    toast.textContent = ok ? `Copied ${b.dataset.copy}` : b.dataset.copy!;
    toast.classList.add("on");
    clearTimeout(tt);
    tt = window.setTimeout(() => toast.classList.remove("on"), 2200);
  }),
);

readMotion();
decide();

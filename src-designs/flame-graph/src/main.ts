import "@fontsource-variable/red-hat-text";
import "@fontsource-variable/red-hat-mono";
import "./style.css";

document.documentElement.classList.add("js");
const graph = document.querySelector<HTMLElement>("[data-graph]")!;
const frames = Array.from(graph.querySelectorAll<HTMLAnchorElement>("a.f"));
const reduce = matchMedia("(prefers-reduced-motion: reduce)");

type F = { el: HTMLAnchorElement; id: string; x0: number; x1: number; d: number; parent: F | null };
const byId = new Map<string, F>();
for (const el of frames) {
  const s = el.style;
  const f: F = { el, id: el.dataset.id!, x0: +s.getPropertyValue("--x0"), x1: +s.getPropertyValue("--x1"), d: +s.getPropertyValue("--d"), parent: null };
  const parentLi = el.parentElement!.parentElement!.closest("li");
  const pa = parentLi?.querySelector<HTMLAnchorElement>(":scope > a.f");
  if (pa) f.parent = byId.get(pa.dataset.id!) ?? null;
  byId.set(f.id, f);
}
const setGw = () => graph.style.setProperty("--gw", `${graph.clientWidth}px`);
setGw();
addEventListener("resize", setGw);
const ancestors = (f: F) => { const a: F[] = []; for (let p = f.parent; p; p = p.parent) a.push(p); return a; };

/* ---------- zoom: the clicked frame fills the width (0.5 s, expo out) ---------- */
let view = { x0: 0, x1: 1 };
let zoomed: F = byId.get("root")!;
let raf = 0;
const ease = (t: number) => (t === 1 ? 1 : 1 - 2 ** (-10 * t));
function setView(v: { x0: number; x1: number }) {
  view = v;
  graph.style.setProperty("--vx0", String(v.x0));
  graph.style.setProperty("--vx1", String(v.x1));
}
function zoomTo(f: F, instant = false) {
  zoomed = f;
  const anc = new Set(ancestors(f));
  for (const g of byId.values()) {
    g.el.classList.toggle("anc", anc.has(g));
    g.el.classList.toggle("out", g.x1 <= f.x0 + 1e-6 || g.x0 >= f.x1 - 1e-6);
  }
  cancelAnimationFrame(raf);
  const from = { ...view }, to = { x0: f.x0, x1: f.x1 };
  if (instant || reduce.matches) { setView(to); return; }
  const t0 = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - t0) / 500), k = ease(t);
    setView({ x0: from.x0 + (to.x0 - from.x0) * k, x1: from.x1 + (to.x1 - from.x1) * k });
    if (t < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}

/* ---------- selection: the pane below reads the frame ---------- */
let selected: F | null = null;
function select(f: F, opts: { zoom?: boolean; instant?: boolean; focusPane?: boolean } = {}) {
  selected?.el.classList.remove("sel");
  selected = f;
  f.el.classList.add("sel");
  f.el.setAttribute("aria-current", "true");
  for (const g of byId.values()) if (g !== f) g.el.removeAttribute("aria-current");
  document.querySelectorAll(".pane.is-open").forEach((p) => p.classList.remove("is-open"));
  const pane = document.getElementById(f.id)!;
  pane.classList.add("is-open");
  history.replaceState(null, "", f.id === "now" ? location.pathname : `#${f.id}`);
  pane.querySelectorAll<HTMLVideoElement>("video[data-autoplay]").forEach((v) => { if (!reduce.matches) v.play().catch(() => {}); });
  document.querySelectorAll<HTMLVideoElement>(".pane:not(.is-open) video").forEach((v) => v.pause());
  if (opts.zoom) zoomTo(f, opts.instant);
  if (opts.focusPane) pane.focus({ preventScroll: true });
}

graph.addEventListener("click", (e) => {
  const a = (e.target as Element).closest<HTMLAnchorElement>("a.f");
  if (!a) return;
  e.preventDefault();
  const f = byId.get(a.dataset.id!)!;
  // Clicking the frame that already fills the graph steps back out to its parent.
  if (f === zoomed && f.parent && selected === f) { select(f.parent, { zoom: true }); return; }
  select(f, { zoom: true });
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && zoomed.parent) { select(zoomed.parent, { zoom: true }); zoomed.el.focus(); }
});

const start = byId.get(location.hash.slice(1)) ?? byId.get("now")!;
// No motion on load: a linked frame opens already zoomed.
select(start, { zoom: start.id !== "now", instant: true });

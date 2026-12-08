import "@fontsource-variable/red-hat-display";
import "@fontsource-variable/red-hat-mono";
import "./style.css";
import { gsap } from "gsap";
import { hierarchy, partition, type HierarchyRectangularNode } from "d3-hierarchy";
import { buildTree, type Frame } from "./tree";

type Node = HierarchyRectangularNode<Frame>;
const root = document.documentElement;
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(document.querySelectorAll(s)) as T[];

/* ---------------- motion preference ---------------- */
const mq = matchMedia("(prefers-reduced-motion: reduce)");
let motionPref = (root.dataset.motion as "system" | "on" | "off") || "system";
const reduced = () => motionPref === "off" || (motionPref === "system" && mq.matches);
function syncMotion() {
  root.classList.toggle("reduce", reduced());
  $$<HTMLButtonElement>("[data-motion-set]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.motionSet === motionPref)));
}
$$<HTMLButtonElement>("[data-motion-set]").forEach((b) =>
  b.addEventListener("click", () => {
    motionPref = b.dataset.motionSet as typeof motionPref;
    root.dataset.motion = motionPref;
    try { localStorage.setItem("flame-motion", motionPref); } catch {}
    syncMotion();
  }),
);
mq.addEventListener("change", syncMotion);
syncMotion();

/* ---------------- layout (d3 partition) ---------------- */
const tree = buildTree();
const h = hierarchy<Frame>(tree, (d) => d.children).sum((d) => (d.children?.length ? 0 : d.weight ?? 1));
const layout = partition<Frame>().size([1, h.height + 1]).padding(0)(h) as Node;
const nodes = layout.descendants();
const byId = new Map(nodes.map((n) => [n.data.id, n]));
const DEPTH = h.height + 1;

/* ---------------- palette: a flame ramp burnt down to brick and ochre ---------------- */
const RAMP = ["#6f2e22", "#8e3d2b", "#a54f34", "#b9653f", "#c77f4c", "#d29a5f", "#dbb277"];
const SKILL = ["#6f2e22", "#7a5a34", "#94713f", "#ad8a50", "#c4a467", "#d5bc85"];
const HOT = "#e4572e";
function hash(s: string) { let x = 0; for (const c of s) x = (x * 31 + c.charCodeAt(0)) | 0; return Math.abs(x); }
function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + amt * 255)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
const inSkills = (n: Node) => n.ancestors().some((a) => a.data.id === "skills");
function colorOf(n: Node) {
  if (n.data.hot) return HOT;
  const ramp = inSkills(n) ? SKILL : RAMP;
  const base = ramp[Math.min(n.depth, ramp.length - 1)];
  return shade(base, ((hash(n.data.id) % 9) - 4) / 160);
}
const textOn = (n: Node) => (n.data.hot || n.depth <= 2 ? "#fbf3e6" : "#1e1915");

/* ---------------- canvas ---------------- */
const graph = $("[data-graph]");
const canvas = $<HTMLCanvasElement>("[data-canvas]");
const ctx = canvas.getContext("2d")!;
const tip = $("[data-tip]");
let W = 0, H = 0, ROW = 34, GAP = 2;
const view = { x0: 0, x1: 1 };
let focus: Node = layout;
let hover: Node | null = null;
const reveal: number[] = Array(DEPTH).fill(1);
const labelAlpha = new Map<string, { a: number; mode: number }>(); // crossfade between label states
let raf = 0;

function size() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  W = graph.clientWidth;
  ROW = W < 560 ? 30 : 40;
  H = DEPTH * ROW;
  canvas.style.height = `${H}px`;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}

const px = (x: number) => ((x - view.x0) / (view.x1 - view.x0)) * W;
const FONT = '500 12.5px "Red Hat Mono Variable", ui-monospace, monospace';
const FONT_COPY = '500 13px "Red Hat Display Variable", system-ui, sans-serif';

function fit(text: string, w: number, font: string) {
  ctx.font = font;
  if (ctx.measureText(text).width <= w) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (ctx.measureText(text.slice(0, mid) + "…").width <= w) lo = mid; else hi = mid - 1; }
  return lo >= 2 ? text.slice(0, lo) + "…" : "";
}

let animating = false;
function draw() {
  if (!W) return;
  ctx.clearRect(0, 0, W, H);
  let needsMore = false;
  for (const n of nodes) {
    const r = reveal[n.depth];
    if (r <= 0) continue;
    const x0 = px(n.x0), x1 = px(n.x1);
    if (x1 < 0 || x0 > W) continue;
    const w = x1 - x0;
    if (w < 0.6) continue;
    const y = H - (n.depth + 1) * ROW;
    const hh = (ROW - GAP) * r;
    const yy = y + (ROW - GAP) - hh;
    const isAnc = focus !== layout && n.depth < focus.depth && focus.ancestors().includes(n);
    ctx.globalAlpha = isAnc ? 0.55 : 1;
    ctx.fillStyle = colorOf(n);
    ctx.fillRect(Math.max(0, x0), yy, Math.min(W, x1) - Math.max(0, x0) - (w > 3 ? 1 : 0), hh);
    if (n === hover) {
      ctx.fillStyle = "rgba(255,248,236,0.22)";
      ctx.fillRect(Math.max(0, x0), yy, Math.min(W, x1) - Math.max(0, x0) - 1, hh);
    }
    if (n === focus && focus !== layout) {
      ctx.strokeStyle = "#1e1915"; ctx.lineWidth = 1.5;
      ctx.strokeRect(Math.max(0, x0) + 0.75, yy + 0.75, Math.min(W, x1) - Math.max(0, x0) - 2.5, hh - 1.5);
    }
    // Labels: the call name when it fits, the readable copy once there is room
    // (crossfade 0.2 s; full copy needs > 160 px).
    if (r < 0.98) continue;
    const vx0 = Math.max(0, x0) + 9, vw = Math.min(W, x1) - Math.max(0, x0) - 18;
    const full = n.data.kind === "point" || n.data.kind === "role" ? n.data.title : "";
    let mode = 0;
    if (full && vw > 160) { ctx.font = FONT_COPY; if (ctx.measureText(full).width <= vw) mode = 2; }
    if (!mode && vw > 26) mode = 1;
    let st = labelAlpha.get(n.data.id);
    if (!st) { st = { a: 1, mode }; labelAlpha.set(n.data.id, st); }
    if (st.mode !== mode) {
      if (reduced()) { st.mode = mode; st.a = 1; }
      else { st.a -= 1 / 6; if (st.a <= 0) { st.mode = mode; st.a = 0; } needsMore = true; }
    } else if (st.a < 1) { st.a = Math.min(1, st.a + 1 / 6); needsMore = true; }
    if (!st.mode) continue;
    ctx.globalAlpha = (isAnc ? 0.7 : 1) * st.a;
    ctx.fillStyle = textOn(n);
    ctx.textBaseline = "middle";
    const ty = yy + hh / 2 + 0.5;
    if (st.mode === 2) { ctx.font = FONT_COPY; ctx.fillText(full, vx0, ty); }
    else { const s = fit(n.data.label, vw, FONT); if (s) { ctx.font = FONT; ctx.fillText(s, vx0, ty); } }
  }
  ctx.globalAlpha = 1;
  if (needsMore && !animating) kick();
}
function kick() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }

/* ---------------- zoom ---------------- */
const crumbs = $("[data-crumbs]");
const panel = {
  path: $("[data-panel-path]"), title: $("[data-panel-title]"), when: $("[data-panel-when]"),
  copy: $("[data-panel-copy]"), ticks: $("[data-panel-ticks]"),
};
let zoomTween: gsap.core.Tween | null = null;

function zoomTo(n: Node, opts: { instant?: boolean } = {}) {
  const out = n.depth < focus.depth || n === layout;
  focus = n;
  zoomTween?.kill();
  if (opts.instant || reduced()) {
    view.x0 = n.x0; view.x1 = n.x1; draw();
  } else {
    animating = true;
    // In: expo.out. Back out: the same move eased power2.in.
    zoomTween = gsap.to(view, {
      x0: n.x0, x1: n.x1, duration: 0.5, ease: out ? "power2.in" : "expo.out",
      onUpdate: draw, onComplete: () => { animating = false; draw(); },
    });
  }
  renderCrumbs();
  renderPanel();
  $$(".ct li.is-focus").forEach((li) => li.classList.remove("is-focus"));
  $(`#f-${CSS.escape(n.data.id)}`)?.classList.add("is-focus");
  $("[data-tree]").classList.toggle("has-focus", n !== layout);
  const url = new URL(location.href);
  url.hash = n === layout ? "" : `f-${n.data.id}`;
  history.replaceState(null, "", n === layout ? url.pathname + url.search : url);
}

function renderCrumbs() {
  crumbs.innerHTML = "";
  focus.ancestors().reverse().forEach((a, i, arr) => {
    if (i) crumbs.insertAdjacentHTML("beforeend", `<span class="crumb-sep" aria-hidden="true">›</span>`);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "crumb";
    b.textContent = a.data.label;
    if (i === arr.length - 1) b.setAttribute("aria-current", "true");
    b.addEventListener("click", () => zoomTo(a));
    crumbs.append(b);
  });
}

/* ---------------- durations: months or ticks ---------------- */
let unit: "months" | "ticks" = "months";
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
function startOf(when?: string) {
  if (!when || !/present/i.test(when)) return null;
  const m = when.match(/^(?:([A-Za-z]{3})\w*\s+)?(\d{4})/);
  if (!m) return null;
  const mi = m[1] ? MONTHS.indexOf(m[1].toLowerCase()) : 0;
  return { date: new Date(+m[2], Math.max(0, mi), 1), label: m[1] ? `1 ${m[1]} ${m[2]}` : `1 Jan ${m[2]}` };
}
let tickTimer = 0;
function renderTicks() {
  clearInterval(tickTimer);
  const s = startOf(focus.data.when);
  if (!s) { panel.ticks.hidden = true; return; }
  const paint = () => {
    const ms = Date.now() - s.date.getTime();
    if (unit === "ticks") {
      const ticks = Math.floor(ms / 50);
      panel.ticks.textContent = `≈ ${ticks.toLocaleString("en-GB")} ticks at 20 TPS, counting from ${s.label}`;
    } else {
      const now = new Date();
      const months = (now.getFullYear() - s.date.getFullYear()) * 12 + now.getMonth() - s.date.getMonth();
      panel.ticks.textContent = months < 1 ? "under a month so far" : `${months} ${months === 1 ? "month" : "months"} so far`;
    }
  };
  panel.ticks.hidden = false;
  paint();
  if (unit === "ticks") tickTimer = window.setInterval(paint, reduced() ? 1000 : 50);
}
$$<HTMLButtonElement>("[data-unit]").forEach((b) =>
  b.addEventListener("click", () => {
    unit = b.dataset.unit as typeof unit;
    $$<HTMLButtonElement>("[data-unit]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    renderTicks();
  }),
);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function renderPanel() {
  const f = focus.data;
  panel.path.textContent = focus.ancestors().reverse().map((a) => a.data.label).join(" › ");
  panel.title.textContent = f.kind === "root" ? "About" : f.kind === "point" ? f.label : f.title;
  panel.when.textContent = f.when ?? focus.ancestors().find((a) => a.data.when)?.data.when ?? "";
  let copy = f.copy ?? [];
  if (f.kind === "role") copy = focus.children?.[0]?.data.copy ?? [];
  if (!copy.length && focus.children?.length) {
    const kids = focus.children.map((c) => c.data.title);
    // Bullet points read as sentences; tags and skills as a list.
    copy = focus.children[0].data.kind === "point" ? kids : [`${kids.join(", ")}.`];
  }
  panel.copy.innerHTML = copy.map((p) => `<p>${esc(p)}</p>`).join("");
  renderTicks();
}

/* ---------------- pointer ---------------- */
function hit(ev: PointerEvent | MouseEvent) {
  const r = canvas.getBoundingClientRect();
  const mx = ev.clientX - r.left, my = ev.clientY - r.top;
  const depth = DEPTH - 1 - Math.floor(my / ROW);
  const x = view.x0 + (mx / W) * (view.x1 - view.x0);
  return { n: nodes.find((n) => n.depth === depth && n.x0 <= x && x < n.x1) ?? null, mx, my };
}
canvas.addEventListener("pointermove", (ev) => {
  const { n, mx, my } = hit(ev);
  if (n !== hover) { hover = n; draw(); }
  canvas.style.cursor = n ? "zoom-in" : "default";
  if (!n || ev.pointerType === "touch") { tip.hidden = true; return; }
  tip.innerHTML = `<strong>${esc(n.data.label)}</strong>${n.data.when ? `<span>${esc(n.data.when)}</span>` : ""}`;
  tip.hidden = false;
  const tw = tip.offsetWidth;
  tip.style.left = `${Math.min(W - tw, Math.max(0, mx + 14))}px`;
  tip.style.top = `${Math.max(0, my - 44)}px`;
});
canvas.addEventListener("pointerleave", () => { hover = null; tip.hidden = true; draw(); });
canvas.addEventListener("click", (ev) => {
  const { n } = hit(ev);
  if (!n) return;
  zoomTo(n === focus && n.parent ? n.parent : n);
});
addEventListener("keydown", (ev) => { if (ev.key === "Escape" && focus.parent) zoomTo(focus.parent); });

// The call tree drives the graph too.
$$<HTMLAnchorElement>(".ct a[data-frame]").forEach((a) =>
  a.addEventListener("click", (ev) => {
    const n = byId.get(a.dataset.frame!);
    if (!n) return;
    ev.preventDefault();
    zoomTo(n);
    $("#profile").scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
  }),
);

/* ---------------- first load: sampled in from the bottom up ---------------- */
function sample() {
  if (reduced()) { reveal.fill(1); draw(); return; }
  reveal.fill(0);
  animating = true;
  const tl = gsap.timeline({ onUpdate: draw, onComplete: () => { animating = false; draw(); } });
  for (let d = 0; d < DEPTH; d++) {
    const o = { v: 0 };
    tl.to(o, { v: 1, duration: 0.5, ease: "expo.out", onUpdate: () => { reveal[d] = o.v; } }, 0.15 + d * 0.08);
  }
}

/* ---------------- copy + status ---------------- */
const toast = $("[data-toast]");
let toastT = 0;
function say(msg: string) {
  toast.textContent = msg; toast.classList.add("show");
  clearTimeout(toastT); toastT = window.setTimeout(() => toast.classList.remove("show"), 2200);
}
$$<HTMLButtonElement>("[data-copy]").forEach((b) =>
  b.addEventListener("click", async () => {
    const v = b.dataset.copy!;
    const st = b.querySelector("[data-copy-state]")!;
    try { await navigator.clipboard.writeText(v); st.textContent = "copied"; say(`${v} copied to clipboard`); }
    catch { say(`Copy failed. The address is ${v}`); }
    setTimeout(() => (st.textContent = "copy"), 2200);
  }),
);
async function status() {
  const el = $("[data-status]");
  if (!el) return;
  const KEY = "flame-status";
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
  el.textContent = typeof n === "number" ? `online · ${n} ${n === 1 ? "player" : "players"} right now` : "online";
  el.hidden = false;
}

/* ---------------- boot ---------------- */
new ResizeObserver(() => size()).observe(graph);
const fromHash = location.hash.startsWith("#f-") ? byId.get(location.hash.slice(3)) : null;
document.fonts.load(FONT).then(() => document.fonts.load(FONT_COPY)).finally(() => {
  size();
  if (fromHash) { zoomTo(fromHash, { instant: true }); $("#profile").scrollIntoView(); }
  else renderCrumbs();
  sample();
});
renderCrumbs();
status();

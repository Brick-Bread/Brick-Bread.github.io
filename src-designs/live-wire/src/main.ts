import "./style.css";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

declare global {
  interface Window {
    __lwReady?: boolean;
  }
}
window.__lwReady = true;

const root = document.documentElement;
const SVGNS = "http://www.w3.org/2000/svg";
const MAX = 15; // full signal strength
const TICK = 0.1; // one repeater tick, seconds
const IGNITE = 0.15; // lamp flicker: steps(3) over 0.15 s

/* ---------------- motion preference ---------------- */
const reduceMQ = matchMedia("(prefers-reduced-motion: reduce)");
const motionOn = () => root.dataset.motion === "on";
function applyMotion(pref: string, initial = false) {
  root.dataset.pref = pref;
  root.dataset.motion = pref === "on" || (pref === "system" && !reduceMQ.matches) ? "on" : "off";
  document.querySelectorAll<HTMLButtonElement>(".motion button").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.set === pref)),
  );
  if (!initial) {
    if (motionOn()) {
      head = Math.min(head, targetLength());
      wake();
    } else {
      powerAll();
    }
  }
}
document.querySelectorAll<HTMLButtonElement>(".motion button").forEach((b) =>
  b.addEventListener("click", () => {
    const pref = b.dataset.set || "system";
    try {
      localStorage.setItem("lw-motion", pref);
    } catch {}
    applyMotion(pref);
  }),
);
reduceMQ.addEventListener("change", () => applyMotion(root.dataset.pref || "system"));
applyMotion(root.dataset.pref || "system", true);

/* ---------------- geometry ---------------- */
type Pt = { x: number; y: number };
type Seg = { a: number; b: number; s: number; el: SVGPathElement; state: number };
type Rep = { at: number; delay: number; g: SVGGElement; pips: SVGRectElement[]; passed: boolean };
type Lamp = { el: HTMLElement; at: number; strength: number; segs: Seg[]; lit: boolean; end: boolean };

let pts: Pt[] = [];
let cum: number[] = [];
let total = 0;
let segs: Seg[] = [];
let reps: Rep[] = [];
let lamps: Lamp[] = [];
let svg: SVGSVGElement | null = null;

const board = document.querySelector<HTMLElement>(".board")!;
const cssPx = (name: string) => parseFloat(getComputedStyle(root).getPropertyValue(name)) || 0;

function pageRect(el: Element) {
  const r = el.getBoundingClientRect();
  return { l: r.left + scrollX, t: r.top + scrollY, r: r.right + scrollX, b: r.bottom + scrollY, w: r.width, h: r.height };
}

function polyline(points: Pt[]) {
  pts = points;
  cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  total = cum[cum.length - 1];
}
function pointAt(L: number): Pt {
  L = Math.max(0, Math.min(total, L));
  let i = 1;
  while (i < cum.length - 1 && cum[i] < L) i++;
  const f = (L - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
  return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f };
}
function dBetween(a: number, b: number) {
  const out = [pointAt(a)];
  for (let i = 1; i < pts.length - 1; i++) if (cum[i] > a && cum[i] < b) out.push(pts[i]);
  out.push(pointAt(b));
  return "M" + out.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" L");
}
// Length along the rail at a given page y (rail runs downward after the first run).
function lengthAtY(y: number) {
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].y >= y && pts[i].y > pts[i - 1].y) {
      const f = (y - pts[i - 1].y) / (pts[i].y - pts[i - 1].y);
      return cum[i - 1] + Math.max(0, f) * (cum[i] - cum[i - 1]);
    }
  }
  return total;
}

const el = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent?: Element) => {
  const n = document.createElementNS(SVGNS, tag);
  for (const k in attrs) n.setAttribute(k, String(attrs[k]));
  parent?.appendChild(n);
  return n;
};

function build() {
  svg?.remove();
  const BLOCK = innerWidth < 860 ? 44 : 56; // one segment of wire
  const C = innerWidth < 860 ? 10 : 16; // corner chamfer
  const br = pageRect(board);
  const railX = br.l + cssPx("--rail");
  const sections = [...document.querySelectorAll<HTMLElement>(".sec")];
  const heroR = pageRect(sections[0]);
  const lampEls = [...document.querySelectorAll<HTMLElement>("[data-lamp]")];
  const endEl = document.querySelector<HTMLElement>("[data-end]")!;
  const endR = pageRect(endEl);
  const yTop = heroR.t + (innerWidth < 860 ? 30 : 44);
  const srcX = Math.min(br.r - 30, document.documentElement.clientWidth - 30);
  const yEnd = endR.t + Math.min(endR.h / 2, 46);

  polyline([
    { x: srcX, y: yTop },
    { x: railX + C, y: yTop },
    { x: railX, y: yTop + C },
    { x: railX, y: yEnd - C },
    { x: railX + C, y: yEnd },
    { x: endR.l, y: yEnd },
  ]);

  const W = document.documentElement.clientWidth;
  const H = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
  svg = el("svg", { class: "wire", width: W, height: H, viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true" }) as SVGSVGElement;
  const full = dBetween(0, total);
  el("path", { class: "trench", d: full }, svg);
  el("path", { class: "trench-core", d: full }, svg);
  const gSegs = el("g", {}, svg);
  const gStubs = el("g", {}, svg);
  const gParts = el("g", {}, svg);

  // repeaters: one at every section boundary
  const repAt: { at: number; delay: number }[] = [
    // the first repeater sits where the feed turns down the rail
    { at: cum[2] + (innerWidth < 860 ? 26 : 38), delay: Number(sections[0].dataset.delay) || 1 },
  ];
  sections.slice(1).forEach((s) => {
    const r = pageRect(s);
    const pad = parseFloat(getComputedStyle(s).paddingTop);
    repAt.push({ at: lengthAtY(r.t + pad * 0.42), delay: Number(s.dataset.delay) || 1 });
  });

  // cut the wire into segments; strength drops by one per segment, repeaters restore it
  segs = [];
  let a = 0;
  let s = MAX;
  let ri = 0;
  const autoReps: { at: number; delay: number }[] = [];
  const spanBlock = (from: number) => {
    const to = repAt[ri]?.at ?? total;
    return Math.max(BLOCK, (to - from) / (MAX - 2));
  };
  let block = spanBlock(0);
  while (a < total - 0.5) {
    let b = Math.min(total, a + block);
    const nextRep = repAt[ri];
    if (nextRep && nextRep.at <= b) b = nextRep.at;
    if (b - a > 0.5) {
      const p = el("path", { class: "seg", d: dBetween(a, b) }, gSegs) as SVGPathElement;
      p.style.strokeOpacity = String(0.4 + (0.6 * s) / MAX);
      segs.push({ a, b, s, el: p, state: -1 });
    }
    a = b;
    if (nextRep && Math.abs(nextRep.at - b) < 0.6) {
      s = MAX;
      ri++;
      block = spanBlock(a);
    } else {
      s -= 1;
      if (s < 1) {
        // a builder would drop a repeater here before the line dies
        autoReps.push({ at: a, delay: 1 });
        s = MAX;
      }
    }
  }
  const allReps = [...repAt, ...autoReps].sort((x, y) => x.at - y.at);
  const strengthAt = (L: number) => (segs.find((g) => L >= g.a && L <= g.b) ?? segs[segs.length - 1]).s;

  // lamps: a short stub from the rail into each housing
  lamps = lampEls.map((l) => {
    const r = pageRect(l);
    const end = l === endEl;
    const yc = r.t + Math.min(r.h / 2, end ? 46 : 40);
    const at = end ? total : lengthAtY(yc);
    const js = strengthAt(at);
    const lampSegs: Seg[] = [];
    if (!end) {
      let x = railX;
      let ss = js - 1;
      while (x < r.l - 0.5) {
        const x2 = Math.min(r.l, x + BLOCK);
        const p = el("path", { class: "seg", d: `M${x.toFixed(1)} ${yc.toFixed(1)} L${x2.toFixed(1)} ${yc.toFixed(1)}` }, gStubs) as SVGPathElement;
        p.style.strokeOpacity = String(0.4 + (0.6 * Math.max(0, ss)) / MAX);
        lampSegs.push({ a: x, b: x2, s: ss, el: p, state: -1 });
        x = x2;
        ss--;
      }
    }
    return { el: l, at, strength: end ? strengthAt(total) : js - lampSegs.length, segs: lampSegs, lit: false, end };
  });
  // stub trenches under the stubs
  lamps.forEach((lp) => {
    if (!lp.segs.length) return;
    const y = (lp.segs[0].el.getAttribute("d") || "").split(" ")[1];
    const t1 = el("path", { class: "trench", d: `M${railX} ${y} L${lp.segs[lp.segs.length - 1].b} ${y}` });
    const t2 = el("path", { class: "trench-core", d: `M${railX} ${y} L${lp.segs[lp.segs.length - 1].b} ${y}` });
    svg!.insertBefore(t2, gSegs);
    svg!.insertBefore(t1, t2);
  });

  // segment ticks: a hairline at every block joint
  segs.forEach((g) => {
    const p = pointAt(g.b);
    const q = pointAt(Math.max(0, g.b - 1));
    if (Math.abs(p.x - q.x) < 0.1) el("line", { class: "tick", x1: p.x - 3, x2: p.x + 3, y1: p.y, y2: p.y }, gParts);
    else if (Math.abs(p.y - q.y) < 0.1) el("line", { class: "tick", x1: p.x, x2: p.x, y1: p.y - 3, y2: p.y + 3 }, gParts);
  });

  // source
  const src = el("g", { class: "src" }, gParts);
  el("circle", { class: "src-ring", cx: pts[0].x, cy: pts[0].y, r: 10 }, src);
  el("circle", { class: "src-core", cx: pts[0].x, cy: pts[0].y, r: 4.5 }, src);
  const srcLabel = el("text", { class: "src-label", x: pts[0].x - 18, y: pts[0].y - 16, "text-anchor": "end" }, src);
  srcLabel.textContent = `Source · ${MAX}`;

  // repeaters
  reps = allReps.map((r) => {
    const p = pointAt(r.at);
    const g = el("g", { class: "rep", transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})` }, gParts) as SVGGElement;
    el("rect", { class: "rep-body", x: -13, y: -22, width: 26, height: 44, rx: 3 }, g);
    el("path", { class: "rep-arrow", d: "M-7 -13 L7 -13 L0 -3 Z" }, g);
    const pips: SVGRectElement[] = [];
    for (let i = 0; i < 4; i++) {
      const pip = el("rect", { class: `rep-pip${i < r.delay ? " set" : ""}`, x: -10 + i * 5.5, y: 8, width: 4, height: 6 }, g) as SVGRectElement;
      pips.push(pip);
    }
    const lbl = el("text", { class: "rep-label", x: 22, y: 4 }, g);
    lbl.textContent = `${r.delay}t`;
    return { at: r.at, delay: r.delay, g, pips, passed: false };
  });

  document.body.appendChild(svg);
}

/* ---------------- signal head ---------------- */
let head = 0;
let hold: { rep: Rep; until: number; start: number } | null = null;
let raf = 0;
let last = 0;

function targetLength() {
  const docH = document.documentElement.scrollHeight;
  if (scrollY + innerHeight >= docH - 4) return total;
  return Math.min(total, lengthAtY(scrollY + innerHeight * 0.8));
}

function paint() {
  for (const g of segs) setSeg(g, head);
  // lamps
  for (const lp of lamps) {
    const powered = head >= lp.at - 0.5;
    if (powered) {
      lp.segs.forEach((g) => setSeg(g, Infinity));
    } else {
      lp.segs.forEach((g) => setSeg(g, -Infinity));
    }
    const shouldLight = powered && lp.strength > 0;
    if (shouldLight !== lp.lit) {
      lp.lit = shouldLight;
      gsap.to(lp.el, {
        "--lit": shouldLight ? 1 : 0,
        "--scan": shouldLight ? 60 : -53,
        duration: IGNITE,
        ease: "steps(3)",
        delay: shouldLight ? 0.05 : 0,
        overwrite: true,
      });
      lp.el.classList.toggle("lit", shouldLight);
    }
  }
  for (const r of reps) r.g.classList.toggle("on", r.passed || (hold?.rep === r));
  readout();
}

function setSeg(g: Seg, h: number) {
  const span = g.b - g.a;
  const f = h >= g.b ? 1 : h <= g.a ? 0 : (h - g.a) / span;
  const q = Math.round(f * 200) / 200;
  if (q === g.state) return;
  g.state = q;
  gsap.set(g.el, { drawSVG: `0% ${q * 100}%` });
}

const ro = document.querySelector<HTMLElement>(".readout")!;
const roV = document.querySelector<HTMLElement>(".ro-v")!;
const roK = document.querySelector<HTMLElement>(".ro-k")!;
let lastRo = "";
function readout() {
  const g = segs.find((x) => head >= x.a && head <= x.b) ?? segs[0];
  const s = head <= 0 ? MAX : g?.s ?? MAX;
  const p = pointAt(head);
  // the tag rides the tip of the signal
  ro.style.transform = `translate(${(p.x - scrollX).toFixed(1)}px, ${(p.y - scrollY).toFixed(1)}px)`;
  const vy = p.y - scrollY;
  ro.classList.toggle("gone", head >= total - 1 || head <= 1 || vy < -20 || vy > innerHeight + 20);
  const key = hold ? `h${hold.rep.delay}` : `s${s}`;
  if (key === lastRo) return;
  lastRo = key;
  ro.classList.toggle("holding", !!hold);
  roK.textContent = hold ? "delay" : "signal";
  roV.textContent = hold ? `+${hold.rep.delay}t` : String(s);
}
addEventListener("scroll", () => { if (!raf && motionOn()) readout(); }, { passive: true });

function frame(t: number) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
  last = t;
  const T = targetLength();
  if (hold) {
    const elapsed = (t - hold.start) / 1000;
    hold.rep.pips.forEach((p, i) => p.classList.toggle("on", i < hold!.rep.delay && elapsed >= i * TICK));
    if (t >= hold.until) {
      hold.rep.passed = true;
      hold = null;
    }
  } else if (head < T) {
    const speed = 1500 + (T - head) * 2.2; // px/s, faster when far behind
    let next = Math.min(T, head + speed * dt);
    const rep = reps.find((r) => !r.passed && r.at > head - 0.01 && r.at <= next);
    if (rep) {
      next = rep.at;
      hold = { rep, start: t, until: t + rep.delay * TICK * 1000 };
    }
    head = next;
  } else if (head > T) {
    head = Math.max(T, head - (2600 + (head - T) * 3) * dt);
    reps.forEach((r) => {
      if (r.at > head && r.passed) {
        r.passed = false;
        r.pips.forEach((p) => p.classList.remove("on"));
      }
    });
  }
  paint();
  if (hold || Math.abs(head - targetLength()) > 0.5) raf = requestAnimationFrame(frame);
  else raf = 0;
}
function wake() {
  if (!motionOn() || raf) return;
  last = performance.now();
  raf = requestAnimationFrame(frame);
}

function powerAll() {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  hold = null;
  head = total;
  reps.forEach((r) => {
    r.passed = true;
    r.pips.forEach((p, i) => p.classList.toggle("on", i < r.delay));
  });
  segs.forEach((g) => setSeg(g, Infinity));
  lamps.forEach((lp) => {
    lp.segs.forEach((g) => setSeg(g, Infinity));
    lp.lit = true;
    gsap.killTweensOf(lp.el);
    gsap.set(lp.el, { "--lit": 1, "--scan": 60 });
    lp.el.classList.add("lit");
  });
  reps.forEach((r) => r.g.classList.add("on"));
}

/* ---------------- copy + toast ---------------- */
const toast = document.querySelector<HTMLElement>(".toast")!;
let toastTimer = 0;
async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  toast.textContent = `Copied ${text}`;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2000);
}
document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((b) =>
  b.addEventListener("click", () => copy(b.dataset.copy || "")),
);

/* ---------------- boot ---------------- */
async function boot() {
  await document.fonts?.ready;
  build();
  if (motionOn()) {
    gsap.set(lamps.map((l) => l.el), { "--lit": 0, "--scan": -53 });
    head = 0;
    paint();
    // the scroll position drives the signal; ScrollTrigger just tells us when it moves
    ScrollTrigger.create({ start: 0, end: "max", onUpdate: wake });
    setTimeout(wake, 250);
  } else {
    powerAll();
  }
  let rt = 0;
  let lastW = innerWidth;
  let lastH = document.documentElement.scrollHeight;
  new ResizeObserver(() => {
    const h = document.documentElement.scrollHeight;
    if (innerWidth === lastW && Math.abs(h - lastH) < 2) return;
    lastW = innerWidth;
    lastH = h;
    clearTimeout(rt);
    rt = window.setTimeout(() => {
      const wasLit = new Set(lamps.filter((l) => l.lit).map((l) => l.el));
      build();
      lamps.forEach((l) => (l.lit = wasLit.has(l.el)));
      if (motionOn()) {
        head = targetLength();
        reps.forEach((r) => {
          r.passed = r.at < head;
          r.pips.forEach((p, i) => p.classList.toggle("on", r.passed && i < r.delay));
        });
        paint();
      } else powerAll();
      ScrollTrigger.refresh();
    }, 150);
  }).observe(document.body);
}
boot();

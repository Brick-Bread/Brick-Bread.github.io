// Labels stay pinned; summits move with the seed. This finds a peak for every
// [data-pin] label, draws a leader line to it, and marks spot heights.
import gsap from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { summits, elevation } from "./noise";

gsap.registerPlugin(DrawSVGPlugin);
const NS = "http://www.w3.org/2000/svg";

type Pt = { x: number; y: number; h: number };
const el = (tag: string, attrs: Record<string, string | number>) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  return e;
};

export function layout(svg: SVGSVGElement, off: [number, number]) {
  const W = document.documentElement.clientWidth;
  const D = document.documentElement.scrollHeight;
  svg.setAttribute("width", String(W));
  svg.setAttribute("height", String(D));
  svg.setAttribute("viewBox", `0 0 ${W} ${D}`);
  const sy = scrollY, sx = scrollX;
  const pad = 14;
  const blocks = Array.from(document.querySelectorAll<HTMLElement>("[data-block], .halo, .seedbox, .strip")).map((b) => {
    const r = b.getBoundingClientRect();
    return { l: r.left + sx - pad, r: r.right + sx + pad, t: r.top + sy - pad, b: r.bottom + sy + pad };
  });
  const free = (p: Pt) => !blocks.some((b) => p.x > b.l && p.x < b.r && p.y > b.t && p.y < b.b);
  const peaks = summits(W, D, off).filter((p) => p.x > 30 && p.x < W - 30 && free(p));

  const g = el("g", {});
  const used = new Set<Pt>();
  const lines: SVGPathElement[] = [];
  const marks: SVGGElement[] = [];

  for (const pin of Array.from(document.querySelectorAll<HTMLElement>("[data-pin]"))) {
    const r = pin.getBoundingClientRect();
    if (!r.width) continue;
    const right = pin.dataset.pin !== "left";
    const ax = (right ? r.right + 10 : r.left - 10) + sx;
    const ay = r.top + sy + Math.min(r.height / 2, 40);
    let best: Pt | null = null, score = Infinity;
    for (const p of peaks) {
      if (used.has(p)) continue;
      const dx = p.x - ax, dy = p.y - ay;
      if (right ? dx < 60 : dx > -60) continue;
      const dist = Math.hypot(dx, dy);
      if (dist > 520) continue;
      const s = dist - p.h * 260 + Math.abs(dy) * 1.1;
      if (s < score) { score = s; best = p; }
    }
    if (!best) continue;
    used.add(best);
    const kx = ax + (right ? 26 : -26);
    const path = el("path", { d: `M${ax.toFixed(1)} ${ay.toFixed(1)}H${kx.toFixed(1)}L${best.x.toFixed(1)} ${best.y.toFixed(1)}`, class: "leader" }) as SVGPathElement;
    g.append(path);
    lines.push(path);
    const m = el("g", { class: "summit", transform: `translate(${best.x.toFixed(1)} ${best.y.toFixed(1)})` }) as SVGGElement;
    m.append(el("path", { d: "M0 -8L7 5H-7Z" }));
    const t = el("text", { x: 11, y: -6 });
    t.textContent = elevation(best.h).toLocaleString("en-GB").replace(/,/g, " ");
    m.append(t);
    g.append(m);
    marks.push(m);
  }
  // spot heights on the peaks nobody claimed
  const spots: SVGGElement[] = [];
  for (const p of peaks) {
    if (used.has(p)) continue;
    const s = el("g", { class: "spot", transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})` }) as SVGGElement;
    s.append(el("circle", { r: 2.2 }));
    const t = el("text", { x: 6, y: -4 });
    t.textContent = String(elevation(p.h));
    s.append(t);
    g.prepend(s);
    spots.push(s);
  }
  svg.replaceChildren(g);
  return { lines, marks, spots };
}

export type Drawn = ReturnType<typeof layout>;

export function draw(d: Drawn, instant: boolean, delay = 0) {
  if (!d.lines.length && !d.spots.length) return gsap.timeline();
  if (instant) { gsap.set([...d.marks, ...d.spots], { opacity: 1 }); return gsap.set(d.lines, { drawSVG: "100%" }); }
  const tl = gsap.timeline({ delay });
  tl.set([...d.marks, ...d.spots], { opacity: 0 });
  if (d.lines.length) tl.fromTo(d.lines, { drawSVG: "0%" }, { drawSVG: "100%", duration: 0.8, ease: "expo.out", stagger: 0.08 })
  if (d.marks.length) tl.fromTo(d.marks, { opacity: 0, scale: 0.4, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1, duration: 0.8, ease: "expo.out", stagger: 0.08 }, 0.45);
  if (d.spots.length) tl.to(d.spots, { opacity: 1, duration: 0.8, ease: "expo.out", stagger: 0.01 }, 0.2);
  return tl;
}

export function undraw(d: Drawn) {
  if (!d.lines.length && !d.spots.length) return gsap.timeline();
  return gsap.timeline()
    .to([...d.marks, ...d.spots], { opacity: 0, duration: 0.3, ease: "power2.in" }, 0)
    .to(d.lines, { drawSVG: "100% 100%", duration: 0.3, ease: "power2.in" }, 0);
}

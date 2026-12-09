// The scrubber: moving it shows the changelog as it stood at that version.
// Newer entries strike through and fold away; moving forward puts them back.
import { gsap } from "gsap";
import { Draggable } from "gsap/Draggable";
gsap.registerPlugin(Draggable);

type V = { v: string; n: string };
const versions = JSON.parse(document.getElementById("versions")!.textContent || "[]") as V[];
const last = versions.length - 1;
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T | null;
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => Array.from(r.querySelectorAll(s)) as T[];

const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const IN = { duration: 0.35, ease: "expo.out" };
const STRIKE = 0.15;
const FOLD = { duration: 0.25, ease: "power2.in" };
const STAGGER = 0.03;

const entries = new Map<number, HTMLElement>($$(".entry").map((el) => [Number(el.dataset.i), el]));
const nameEl = $(".who__name")!;
const numEl = $(".who__num")!;
const stops = $$<HTMLAnchorElement>(".scrub__stops a");
const knob = $<HTMLButtonElement>(".scrub__knob")!;
const scrub = $(".scrub")!;
let cur = last;
let openedByUs: HTMLDetailsElement | null = null;

function settle() {
  // finish anything still moving so every entry is in its final state
  for (const [i, el] of entries) {
    gsap.killTweensOf(el);
    el.classList.remove("out");
    el.style.cssText = "";
    el.hidden = i > cur;
    if (i > cur) el.classList.remove("entry--top");
  }
}

function setTop(i: number) {
  // entries folding away keep their own look until they're gone
  for (const [j, el] of entries) if (j <= i) el.classList.remove("entry--top");
  const el = entries.get(i)!;
  el.classList.add("entry--top");
  if (openedByUs) { openedByUs.open = false; openedByUs = null; }
  // the latest entry has its written note; older ones show their diff instead
  if (i !== last) {
    const d = $<HTMLDetailsElement>("details", el);
    if (d && !d.open) { d.open = true; openedByUs = d; }
  }
}

function go(i: number) {
  i = Math.max(0, Math.min(last, i));
  if (i === cur) return;
  const from = cur;
  cur = i;
  settle();
  const animate = !reduce.matches;

  if (i < from) {
    // newest first: strike, then fold
    const gone = [...entries].filter(([j]) => j > i && j <= from).sort((a, b) => b[0] - a[0]).map(([, el]) => el);
    gone.forEach((el, k) => {
      el.hidden = false;
      if (!animate) { el.hidden = true; return; }
      el.classList.add("out");
      gsap.to(el, {
        height: 0, paddingTop: 0, paddingBottom: 0, opacity: 0, overflow: "hidden", ...FOLD,
        delay: STRIKE + k * STAGGER,
        onComplete: () => { el.hidden = true; el.classList.remove("out", "entry--top"); el.style.cssText = ""; },
      });
    });
  } else {
    // oldest of the new ones lands first, at the bottom of the newer block
    const back = [...entries].filter(([j]) => j > from && j <= i).sort((a, b) => a[0] - b[0]).map(([, el]) => el);
    back.forEach((el, k) => {
      el.hidden = false;
      if (animate) gsap.from(el, { y: 8, opacity: 0, ...IN, delay: k * STAGGER, clearProps: "transform,opacity" });
    });
  }
  setTop(i);
  paint();
  const url = new URL(location.href);
  if (i === last) url.searchParams.delete("v"); else url.searchParams.set("v", versions[i].v);
  history.replaceState(null, "", url);
}

/* ---------------- header + scrubber ---------------- */
let xs: number[] = [];
let dragging = false;
function measure() {
  const box = scrub.getBoundingClientRect();
  xs = stops.map((s) => { const r = s.getBoundingClientRect(); return r.left + r.width / 2 - box.left; });
  if (!dragging) gsap.set(knob, { x: xs[cur] ?? 0 });
  drag?.applyBounds({ minX: xs[0], maxX: xs[last] });
}
const nearest = (x: number) => xs.reduce((b, p, j) => (Math.abs(p - x) < Math.abs(xs[b] - x) ? j : b), 0);

function paint() {
  nameEl.textContent = versions[cur].n || nameEl.textContent;
  numEl.textContent = versions[cur].v;
  stops.forEach((s, j) => {
    if (j === cur) s.setAttribute("aria-current", "true"); else s.removeAttribute("aria-current");
    s.classList.toggle("on", j <= cur);
  });
  scrub.style.setProperty("--fill", `${(cur / Math.max(1, last)) * 100}%`);
  knob.setAttribute("aria-valuenow", String(cur));
  knob.setAttribute("aria-valuetext", versions[cur].v);
  if (!dragging) gsap.set(knob, { x: xs[cur] ?? 0 });
}

knob.hidden = false;
let drag: Draggable | null = null;
measure();
[drag] = Draggable.create(knob, {
  type: "x",
  bounds: { minX: xs[0], maxX: xs[last] },
  liveSnap: { x: (x: number) => xs[nearest(x)] },
  onPress() { dragging = true; },
  onDrag() { go(nearest(this.x)); },
  onRelease() { dragging = false; gsap.set(knob, { x: xs[cur] }); },
});
addEventListener("resize", measure);
document.fonts?.ready.then(measure);

stops.forEach((s, j) => s.addEventListener("click", (e) => { e.preventDefault(); go(j); }));
knob.addEventListener("keydown", (e) => {
  const to: Record<string, number> = { ArrowLeft: cur - 1, ArrowDown: cur - 1, ArrowRight: cur + 1, ArrowUp: cur + 1, Home: 0, End: last, PageDown: cur - 3, PageUp: cur + 3 };
  if (e.key in to) { e.preventDefault(); go(to[e.key]); }
});

const want = new URLSearchParams(location.search).get("v");
const start = want ? versions.findIndex((v) => v.v === want) : -1;
if (start >= 0 && start !== last) { cur = start; settle(); setTop(start); }
paint();

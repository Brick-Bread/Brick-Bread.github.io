// Patch Notes: scrub through the real history of data.js and watch the page rewrite itself as a diff.
// The latest version is already static HTML; this only adds the scrubber and the diff animation.
import { gsap } from "gsap";
import { Draggable } from "gsap/Draggable";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { diffArrays } from "diff";
import { rowHTML, keyOf } from "../lib/render.mjs";
gsap.registerPlugin(Draggable, ScrambleTextPlugin);

type Line = [string, string, string, string];
type Ver = { v: string; b: number; d: string; m: string; h: string; n: string; c: string; l: number[]; a: number; r: number };
const H = JSON.parse(document.getElementById("history")!.textContent || "{}") as { lines: Line[]; versions: Ver[]; live: string[] };
const live = new Set(H.live);
const V = H.versions;
const last = V.length - 1;

const html = document.documentElement;
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T | null;
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => Array.from(r.querySelectorAll(s)) as T[];

// the spec's timings
const IN = { duration: 0.35, ease: "expo.out", y: 8 };
const STRIKE = 0.15;
const COLLAPSE = { duration: 0.25, ease: "power2.in" };
const STAGGER = 0.03;
const SCRAMBLE = 0.3;

/* ---------------- motion preference ---------------- */
const mq = matchMedia("(prefers-reduced-motion: reduce)");
let pref = (html.dataset.motionPref as "system" | "on" | "off") || "system";
const motionOn = () => (pref === "system" ? !mq.matches : pref === "on");
const applyMotion = () => { html.dataset.motion = motionOn() ? "on" : "off"; html.dataset.motionPref = pref; };
for (const r of $$<HTMLInputElement>(".motion input")) {
  r.checked = r.value === pref;
  r.addEventListener("change", () => { pref = r.value as typeof pref; try { localStorage.setItem("pn-motion", pref); } catch {} applyMotion(); });
}
mq.addEventListener("change", applyMotion);

/* ---------------- the document as a diff ---------------- */
const containers = $$(".rows");
let cur = last;

function linesOf(i: number) { return V[i].l.map((n) => H.lines[n]); }

function renumber() {
  let n = 0;
  for (const g of $$(".row:not(.is-del) .g__n")) g.textContent = String(++n);
}

function go(i: number, opts: { scramble?: boolean; animate?: boolean } = {}) {
  i = Math.max(0, Math.min(last, i));
  if (i === cur) return;
  const animate = (opts.animate ?? true) && motionOn();
  const target = linesOf(i);
  let k = 0; // stagger counter across the whole page

  for (const box of containers) {
    // finish any removal still in flight
    for (const r of $$(".row.is-del", box)) { gsap.killTweensOf(r); r.remove(); }
    const rows = $$(".row", box);
    const sec = box.dataset.sec!;
    const next = target.filter((l) => l[0] === sec);
    const parts = diffArrays(rows.map((r) => r.dataset.key!), next.map(keyOf));
    const order: HTMLElement[] = [];
    let o = 0, nn = 0;
    for (const p of parts) {
      if (p.added) {
        for (let j = 0; j < p.count!; j++) {
          const line = next[nn++];
          const t = document.createElement("template");
          t.innerHTML = rowHTML(line, live.has(keyOf(line)), 0);
          const el = t.content.firstElementChild as HTMLElement;
          el.classList.add("is-add");
          order.push(el);
          if (animate) gsap.from(el, { ...IN, autoAlpha: 0, delay: Math.min(k++, 20) * STAGGER, clearProps: "transform,opacity,visibility" });
        }
      } else if (p.removed) {
        for (let j = 0; j < p.count!; j++) {
          const el = rows[o++];
          el.classList.remove("is-add");
          el.classList.add("is-del");
          el.setAttribute("aria-hidden", "true");
          el.querySelectorAll("a, button").forEach((x) => x.setAttribute("tabindex", "-1"));
          order.push(el);
          if (animate) {
            const d = Math.min(k++, 20) * STAGGER;
            gsap.timeline({ delay: d + STRIKE, onComplete: () => el.remove() })
              .to(el, { height: 0, paddingTop: 0, paddingBottom: 0, autoAlpha: 0, overflow: "hidden", ...COLLAPSE });
          }
        }
      } else {
        for (let j = 0; j < p.count!; j++) { const el = rows[o++]; nn++; el.classList.remove("is-add", "is-del"); order.push(el); }
      }
    }
    for (const el of order) box.append(el);
    if (!animate) for (const r of $$(".row.is-del", box)) r.remove();
  }
  renumber();
  cur = i;
  paintChrome(opts.scramble && animate);
  applyStatus();
  const url = new URL(location.href);
  if (i === last) url.searchParams.delete("v"); else url.searchParams.set("v", V[i].v);
  history.replaceState(null, "", url);
}

/* ---------------- version header + scrubber chrome ---------------- */
const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const el = {
  chan: $(".ver__chan")!, b: $(".ver__b")!, v: $(".ver__v")!, msg: $(".ver__msg")!, h: $(".ver__h")!, d: $<HTMLTimeElement>(".ver__d")!,
  a: $(".ver__a")!, r: $(".ver__r")!, note: $(".ver__note")!, latest: $<HTMLAnchorElement>("[data-latest]")!,
};
const stops = $$<HTMLAnchorElement>(".scrub__stops a");
const handle = $<HTMLButtonElement>(".scrub__handle")!;
const inner = $(".scrub__inner")!;
let dragging = false;

function paintChrome(scramble = false) {
  const v = V[cur];
  el.chan.textContent = v.c;
  el.b.textContent = String(v.b);
  if (scramble) gsap.to(el.v, { duration: SCRAMBLE, ease: "none", scrambleText: { text: v.v, chars: "0123456789.", speed: 1 } });
  else { gsap.killTweensOf(el.v); el.v.textContent = v.v; }
  el.msg.textContent = v.m;
  el.h.textContent = v.h;
  el.d.textContent = fmt(v.d); el.d.dateTime = v.d;
  el.a.textContent = String(v.a); el.r.textContent = String(v.r);
  el.note.textContent = v.n;
  el.latest.hidden = cur === last;
  stops.forEach((s, j) => { s.toggleAttribute("aria-current", j === cur); if (j === cur) s.setAttribute("aria-current", "true"); s.classList.toggle("passed", j < cur); });
  inner.style.setProperty("--fill", `${(cur / Math.max(1, last)) * 100}%`);
  handle.setAttribute("aria-valuenow", String(cur));
  handle.setAttribute("aria-valuetext", `v${v.v}, ${fmt(v.d)}`);
  if (!dragging) gsap.set(handle, { x: xs[cur] ?? 0 });
}

/* positions of the stops along the track, in px relative to .scrub__inner */
let xs: number[] = [];
function measure() {
  const box = inner.getBoundingClientRect();
  xs = stops.map((s) => { const r = s.getBoundingClientRect(); return r.left + r.width / 2 - box.left; });
  if (!dragging) gsap.set(handle, { x: xs[cur] ?? 0 });
  drag?.applyBounds({ minX: xs[0], maxX: xs[last] });
}
const nearest = (x: number) => xs.reduce((best, p, j) => (Math.abs(p - x) < Math.abs(xs[best] - x) ? j : best), 0);

handle.hidden = false;
let drag: Draggable | null = null;
measure();
[drag] = Draggable.create(handle, {
  type: "x",
  bounds: { minX: xs[0], maxX: xs[last] },
  liveSnap: { x: (x: number) => xs[nearest(x)] },
  onPress() { dragging = true; },
  onDrag() { go(nearest(this.x)); },
  onRelease() { dragging = false; gsap.set(handle, { x: xs[cur] }); },
});
addEventListener("resize", measure);
document.fonts?.ready.then(measure);

/* clicking a stop (they're changelog anchors without JS) */
stops.forEach((s, j) => s.addEventListener("click", (e) => { e.preventDefault(); go(j, { scramble: true }); }));
el.latest.addEventListener("click", (e) => { e.preventDefault(); go(last, { scramble: true }); });

/* keyboard: the slider itself, plus ← / → anywhere that isn't a form field */
handle.addEventListener("keydown", (e) => {
  const map: Record<string, number> = { ArrowLeft: cur - 1, ArrowDown: cur - 1, ArrowRight: cur + 1, ArrowUp: cur + 1, Home: 0, End: last, PageDown: cur - 3, PageUp: cur + 3 };
  if (e.key in map) { e.preventDefault(); e.stopPropagation(); go(map[e.key], { scramble: true }); }
});
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
  if ((e.target as HTMLElement).closest("input, textarea, select, [contenteditable], summary")) return;
  if (e.key === "ArrowLeft") { go(cur - 1, { scramble: true }); }
  else if (e.key === "ArrowRight") { go(cur + 1, { scramble: true }); }
});

/* ---------------- copy + live status ---------------- */
const toast = $(".toast")!;
let tt = 0;
const say = (m: string) => { toast.textContent = m; toast.classList.add("on"); clearTimeout(tt); tt = window.setTimeout(() => toast.classList.remove("on"), 2400); };
document.addEventListener("click", async (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-copy]");
  if (!b) return;
  const text = b.dataset.copy!;
  try {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const ta = Object.assign(document.createElement("textarea"), { value: text });
      ta.style.cssText = "position:fixed;opacity:0;top:0;left:0"; document.body.append(ta); ta.select();
      const ok = document.execCommand("copy"); ta.remove(); if (!ok) throw 0;
    }
    say(`+ copied ${text}`);
  } catch { say(`Couldn't copy. The address is ${text}`); }
});

let status: { text: string; up: boolean } | null = null;
function applyStatus() {
  if (!status) return;
  for (const s of $$("[data-status]")) { s.textContent = status.text; s.classList.toggle("is-up", status.up); s.hidden = false; }
}
(async () => {
  const host = $<HTMLElement>("[data-copy]")?.dataset.copy;
  if (!host) return;
  const ck = `pn-status:${host}`;
  let d: any = null;
  try { const c = JSON.parse(sessionStorage.getItem(ck) || "null"); if (c && Date.now() - c.t < 300e3) d = c.d; } catch {}
  if (!d) {
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 6000);
      const r = await fetch(`https://api.mcsrvstat.us/3/${host}`, { signal: ctl.signal }); clearTimeout(to);
      if (!r.ok) return; d = await r.json();
      try { sessionStorage.setItem(ck, JSON.stringify({ t: Date.now(), d })); } catch {}
    } catch { return; }
  }
  if (typeof d?.online !== "boolean") return;
  const n = d.players?.online;
  status = { up: d.online, text: d.online ? (typeof n === "number" ? `online · ${n} playing` : "online") : "offline right now" };
  applyStatus();
})();

/* ---------------- deep link: ?v=1.1.0 ---------------- */
const want = new URLSearchParams(location.search).get("v");
if (want) { const j = V.findIndex((v) => v.v === want); if (j >= 0) go(j, { animate: false }); }
paintChrome();

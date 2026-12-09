// Chunks near the middle of your screen render; chunks further out stay coarse.
// The default distance always covers the whole screen, so nothing you can see is fogged
// until you turn the slider down yourself.

const html = document.documentElement;
const world = document.getElementById("world")!;
const panel = document.getElementById("distance")!;
const slider = document.getElementById("rd") as HTMLInputElement;
const out = document.getElementById("rd-out") as HTMLOutputElement;
const narrow = matchMedia("(max-width: 760px)");
const coarse = matchMedia("(pointer: coarse)");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const MAX = 32;

type Item = { el: HTMLElement; x: number; y: number; t: number };
let C = 128;
let items: Item[] = [];
let r = MAX;
let touched = false;
let last = "";

function measure() {
  C = parseFloat(getComputedStyle(html).getPropertyValue("--chunk")) || 128;
  const sx = scrollX, sy = scrollY;
  const els = Array.from(world.querySelectorAll<HTMLElement>(".w, .pic"));
  items = els.map((el) => {
    const b = el.getBoundingClientRect();
    return { el, x: Math.floor((b.left + sx + b.width / 2) / C), y: Math.floor((b.top + sy + b.height / 2) / C), t: Number(el.dataset.t || 1) };
  });
  last = "";
}

/** Smallest distance (in chunks) that still renders everything on screen. */
const cover = () => Math.ceil(Math.hypot(innerWidth / 2, innerHeight / 2) / C) + 1;

function show(v: number) {
  slider.value = String(v);
  out.value = out.textContent = v >= MAX ? "all of it" : `${v} chunks`;
}

function apply() {
  const off = narrow.matches;
  const px = Math.floor((scrollX + innerWidth / 2) / C);
  const py = Math.floor((scrollY + innerHeight / 2) / C);
  const key = `${px},${py},${r},${off}`;
  if (key === last) return;
  last = key;
  for (const it of items) {
    const d = Math.hypot(it.x - px, it.y - py);
    const t = off || r >= MAX || d <= r ? 1 : d <= r + 2 ? 2 : 3;
    if (t === it.t) continue;
    it.t = t;
    if (t === 1) delete it.el.dataset.t;
    else it.el.dataset.t = String(t);
  }
}

let raf = 0;
const tick = () => { raf = 0; apply(); };
const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

function reset() {
  measure();
  const lock = narrow.matches || coarse.matches || still.matches;
  panel.hidden = narrow.matches;
  if (lock && !touched) r = MAX;
  else if (!touched) r = Math.min(MAX, cover());
  show(r);
  apply();
}

slider.addEventListener("input", () => {
  touched = true;
  r = +slider.value;
  show(r);
  last = "";
  kick();
});
addEventListener("scroll", kick, { passive: true });
let rt = 0;
addEventListener("resize", () => { clearTimeout(rt); rt = window.setTimeout(reset, 150); });
document.fonts?.ready.then(reset);

// Drag the empty ground to pan, like moving a map. Keys and the scrollbars still work.
let drag: { x: number; y: number; sx: number; sy: number } | null = null;
world.addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "mouse" || e.button !== 0 || e.target !== world || narrow.matches) return;
  drag = { x: e.clientX, y: e.clientY, sx: scrollX, sy: scrollY };
  world.classList.add("dragging");
  world.setPointerCapture(e.pointerId);
});
world.addEventListener("pointermove", (e) => {
  if (!drag) return;
  scrollTo(drag.sx - (e.clientX - drag.x), drag.sy - (e.clientY - drag.y));
});
const end = () => { drag = null; world.classList.remove("dragging"); };
world.addEventListener("pointerup", end);
world.addEventListener("pointercancel", end);

// In-page links: glide on the map unless motion is reduced.
document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) =>
  a.addEventListener("click", (e) => {
    const target = document.querySelector<HTMLElement>(a.getAttribute("href")!);
    if (!target) return;
    e.preventDefault();
    const b = target.getBoundingClientRect();
    const x = narrow.matches ? 0 : scrollX + b.left - 40;
    const y = scrollY + b.top - (narrow.matches ? 10 : 40);
    scrollTo({ left: x, top: y, behavior: still.matches ? "auto" : "smooth" });
    target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
    history.replaceState(null, "", a.getAttribute("href"));
  }),
);

reset();
// From here on, changes fade; the first paint never does.
requestAnimationFrame(() => requestAnimationFrame(() => html.classList.add("ready")));

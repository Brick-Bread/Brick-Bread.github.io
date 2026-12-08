// Render Distance: the page is cut into square chunks anchored to the
// document origin. Chunks near the "player" (a lerped pointer, or the focused
// element, or the viewport centre) resolve from pixel placeholders into real
// type. The real text is always in the DOM; only its paint changes.

type Chunk = { x: number; z: number; els: HTMLElement[]; t: number };

const html = document.documentElement;
const words = Array.from(document.querySelectorAll<HTMLElement>("main .w"));
const slider = document.getElementById("rdist") as HTMLInputElement;
const out = document.getElementById("rdist-out") as HTMLOutputElement;
const statusEl = document.getElementById("status")!;
const canvas = document.getElementById("fog") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const motionBtns = Array.from(document.querySelectorAll<HTMLButtonElement>(".motion button"));

const MAX = 32;
const LERP = 0.08;
const STEP_MS = 40; // delay per chunk of distance
const EDGE = 3; // fog band, in chunks
const coarse = matchMedia("(pointer: coarse)");
const prefersReduce = matchMedia("(prefers-reduced-motion: reduce)");

let C = 64;
let chunks = new Map<string, Chunk>();
let r = MAX;
let reduce = false;
let booted = false;
let lastKey = "";
// player, in viewport px
const target = { x: innerWidth / 2, y: innerHeight / 2 };
const pos = { x: target.x, y: target.y };
let pointerSeen = false;
let focusLock = false;
// fog tiles: cell key -> time it started resolving (ms)
const cells = new Map<string, number>();

const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

function readMotion() {
  const m = store.get("rd-motion") || "system";
  html.dataset.motion = m;
  reduce = m === "off" || (m === "system" && prefersReduce.matches);
  html.classList.toggle("still", reduce);
  html.style.setProperty("--dur", reduce ? "0ms" : "300ms");
  motionBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.m === m)));
}

function setR(v: number, persist = false) {
  r = Math.max(2, Math.min(MAX, Math.round(v)));
  slider.value = String(r);
  out.value = String(r);
  out.textContent = String(r);
  slider.style.setProperty("--fill", `${((r - 2) / (MAX - 2)) * 100}%`);
  slider.setAttribute("aria-valuetext", r >= MAX ? `${r} chunks, everything loaded` : `${r} chunks`);
  if (persist) store.set("rd-r", String(r));
  lastKey = "";
  kick();
}

function measure() {
  C = parseFloat(getComputedStyle(html).getPropertyValue("--c")) || 64;
  const sx = scrollX, sy = scrollY;
  const next = new Map<string, Chunk>();
  for (const el of words) {
    const b = el.getBoundingClientRect();
    if (!b.width) continue;
    const x = Math.floor((b.left + sx + b.width / 2) / C);
    const z = Math.floor((b.top + sy + b.height / 2) / C);
    const k = x + "," + z;
    let ch = next.get(k);
    if (!ch) next.set(k, (ch = { x, z, els: [], t: 0 }));
    ch.els.push(el);
  }
  // keep previous tiers so nothing flickers on re-measure
  for (const ch of next.values()) ch.t = Number(ch.els[0].dataset.t || 0);
  chunks = next;
  document.querySelectorAll<HTMLElement>("[data-coord]").forEach((el) => {
    const h = document.getElementById(el.dataset.coord!);
    if (!h) return;
    const b = h.getBoundingClientRect();
    el.textContent = `${Math.floor((b.left + sx) / C)}, ${Math.floor((b.top + sy) / C)}`;
  });
  lastKey = "";
}

function apply(now: number) {
  const px = Math.floor((pos.x + scrollX) / C);
  const pz = Math.floor((pos.y + scrollY) / C);
  const key = `${px},${pz},${r},${C}`;
  if (key === lastKey) return false;
  lastKey = key;
  let loaded = 0;
  for (const ch of chunks.values()) {
    const d = Math.hypot(ch.x - px, ch.z - pz);
    const t = r >= MAX || d <= r ? 1 : d <= r + EDGE ? 2 : 3;
    if (t === 1) loaded++;
    if (t === ch.t) continue;
    const delay = t === 1 && !reduce ? Math.min(d, MAX) * STEP_MS : 0;
    for (const el of ch.els) {
      if (t === 1) {
        el.style.setProperty("--d", `${delay | 0}ms`);
        el.classList.add("was");
      }
      el.dataset.t = String(t);
    }
    ch.t = t;
  }
  statusEl.textContent = `chunk ${px}, ${pz}   ${loaded}/${chunks.size} loaded   r ${r}${r >= MAX ? " (max)" : ""}`;
  // fog cells inside the radius, in the viewport
  const x0 = Math.floor(scrollX / C) - 1, x1 = Math.ceil((scrollX + innerWidth) / C) + 1;
  const z0 = Math.floor(scrollY / C) - 1, z1 = Math.ceil((scrollY + innerHeight) / C) + 1;
  const seen = new Set<string>();
  for (let z = z0; z <= z1; z++)
    for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x - px, z - pz);
      if (r < MAX && d > r) continue;
      const k = x + "," + z;
      seen.add(k);
      if (!cells.has(k)) cells.set(k, now + (reduce ? -1e4 : Math.min(d, MAX) * STEP_MS));
    }
  for (const k of cells.keys()) if (!seen.has(k)) cells.delete(k);
  return true;
}

function sizeCanvas() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function draw(now: number) {
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  let animating = false;
  const sx = scrollX, sy = scrollY;
  ctx.fillStyle = "#e7e9e4";
  for (const [k, t0] of cells) {
    const a = Math.min(1, Math.max(0, (now - t0) / 300));
    if (a < 1) animating = true;
    if (a <= 0) continue;
    const i = k.indexOf(",");
    const x = +k.slice(0, i) * C - sx, z = +k.slice(i + 1) * C - sy;
    ctx.globalAlpha = a * a * (3 - 2 * a);
    ctx.fillRect(x, z, C, C);
  }
  ctx.globalAlpha = 1;
  if (r < MAX && pointerSeen && !coarse.matches) {
    const px = Math.floor((pos.x + sx) / C) * C - sx;
    const pz = Math.floor((pos.y + sy) / C) * C - sy;
    ctx.strokeStyle = "rgba(14,59,61,0.55)";
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, pz + 0.5, C - 1, C - 1);
    // corner ticks
    ctx.fillStyle = "#0e3b3d";
    for (const [cx, cz] of [[px, pz], [px + C - 4, pz], [px, pz + C - 4], [px + C - 4, pz + C - 4]]) ctx.fillRect(cx, cz, 4, 4);
  }
  return animating;
}

let raf = 0;
let lastT = 0;
function frame(now: number) {
  raf = 0;
  const dt = lastT ? Math.min(64, now - lastT) : 16.7;
  lastT = now;
  const k = reduce ? 1 : 1 - Math.pow(1 - LERP, dt / 16.7);
  pos.x += (target.x - pos.x) * k;
  pos.y += (target.y - pos.y) * k;
  const moving = Math.abs(target.x - pos.x) + Math.abs(target.y - pos.y) > 0.5;
  if (!moving) { pos.x = target.x; pos.y = target.y; }
  apply(now);
  const animating = draw(now);
  if (moving || animating) raf = requestAnimationFrame(frame);
  else lastT = 0;
}
function kick() {
  if (!booted) return;
  if (!raf) raf = requestAnimationFrame(frame);
}

// ---------- input ----------
addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
  pointerSeen = true;
  focusLock = false;
  target.x = e.clientX;
  target.y = e.clientY;
  kick();
}, { passive: true });
document.documentElement.addEventListener("pointerleave", () => {
  if (focusLock) return;
  target.x = innerWidth / 2;
  target.y = innerHeight / 2;
  kick();
});
document.addEventListener("focusin", (e) => {
  const el = e.target as HTMLElement;
  if (!el.closest || !el.closest("main, .foot")) return;
  const b = el.getBoundingClientRect();
  focusLock = true;
  target.x = b.left + b.width / 2;
  target.y = b.top + b.height / 2;
  // keep it on screen
  target.x = Math.max(0, Math.min(innerWidth, target.x));
  target.y = Math.max(0, Math.min(innerHeight, target.y));
  kick();
});
addEventListener("scroll", kick, { passive: true });
let rsT = 0;
addEventListener("resize", () => {
  clearTimeout(rsT);
  rsT = window.setTimeout(() => {
    sizeCanvas();
    measure();
    if (!pointerSeen) { target.x = pos.x = innerWidth / 2; target.y = pos.y = innerHeight / 2; }
    kick();
  }, 120);
});

slider.addEventListener("input", () => setR(+slider.value, true));

motionBtns.forEach((b) =>
  b.addEventListener("click", () => {
    store.set("rd-motion", b.dataset.m!);
    readMotion();
    lastKey = "";
    kick();
  }),
);
prefersReduce.addEventListener("change", () => { readMotion(); kick(); });

// copy the server address
document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((btn) => {
  const toast = btn.parentElement!.querySelector<HTMLElement>(".join__toast");
  let t = 0;
  btn.addEventListener("click", async () => {
    const text = btn.dataset.copy!;
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch {
      const sel = getSelection(); const range = document.createRange();
      const code = btn.parentElement!.querySelector("code");
      if (sel && code) { range.selectNodeContents(code); sel.removeAllRanges(); sel.addRange(range); ok = document.execCommand("copy"); }
    }
    if (!toast) return;
    toast.textContent = ok ? `Copied ${text}` : "Press Ctrl+C to copy";
    toast.classList.add("on");
    btn.textContent = ok ? "Copied" : "Copy address";
    clearTimeout(t);
    t = window.setTimeout(() => { toast.classList.remove("on"); btn.textContent = "Copy address"; }, 2200);
  });
});

// ---------- boot ----------
readMotion();
const saved = Number(store.get("rd-r"));
const initial = saved >= 2 && saved <= MAX ? saved : reduce || coarse.matches ? MAX : 6;
(window as any).__rd = true;
statusEl.textContent = "loading chunks around you…";

const start = () => {
  sizeCanvas();
  measure();
  booted = true;
  html.classList.add("rd-on");
  html.classList.remove("rd-intro");
  setR(initial);
};
const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
Promise.race([fontsReady, new Promise((r) => setTimeout(r, 1500))]).then(() => {
  // hold the fogged world for a beat so the load is legible
  if (reduce) start();
  else setTimeout(start, 450);
});

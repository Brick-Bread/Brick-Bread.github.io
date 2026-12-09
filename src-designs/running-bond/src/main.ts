import "./style.css";
import { ERAS, wallHTML, narrowCount } from "./wall";

const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const narrowMQ = matchMedia("(max-width: 820px)");

/* ---------------- keep each part of the wall as tall as its note ---------------- */
const eraEls = [...document.querySelectorAll<HTMLElement>(".era")];
let laid = "";
function relay() {
  const per = narrowMQ.matches ? 2 : 5;
  const counts = ERAS.map((e, i) => {
    if (per === 2) return narrowCount(e);
    if (e.top) return 1;
    const note = eraEls[i].querySelector<HTMLElement>(".note")!;
    const part = eraEls[i].querySelector<HTMLElement>(".part")!;
    const j = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--j")) || 8;
    const bw = (part.clientWidth - (per - 1) * j) / per;
    const module = (bw * 65) / 215 + j;
    return Math.max(e.base, Math.ceil(note.offsetHeight / module));
  });
  const key = `${per}:${counts.join(",")}`;
  if (key === laid) return;
  laid = key;
  const html = wallHTML(per, counts);
  eraEls.forEach((el, i) => {
    el.querySelector<HTMLElement>(per === 2 ? ".w2" : ".w5")!.innerHTML = html[i];
  });
  bindLoose();
}

/* ---------------- start at the footing ---------------- */
let userMoved = false;
for (const ev of ["wheel", "touchstart", "keydown", "pointerdown"]) addEventListener(ev, () => (userMoved = true), { once: true, passive: true });
const toBottom = () => {
  if (!userMoved) scrollTo(0, document.documentElement.scrollHeight);
};

/* ---------------- loose bricks ---------------- */
type R = typeof import("@dimforge/rapier2d");
let rapierP: Promise<R> | null = null;
const loadRapier = () => (rapierP ??= import("@dimforge/rapier2d"));
const S = 50; // px per metre

type Flying = { el: HTMLElement; body: import("@dimforge/rapier2d").RigidBody; cx: number; cy: number; t0: number; still: number };
let world: import("@dimforge/rapier2d").World | null = null;
let fences: import("@dimforge/rapier2d").Collider[] = [];
const flying: Flying[] = [];
let raf = 0;

function pageBox(el: Element) {
  const r = el.getBoundingClientRect();
  return { l: r.left + scrollX, t: r.top + scrollY, w: r.width, h: r.height };
}

async function knock(el: HTMLElement, vx: number, vy: number) {
  if (el.classList.contains("out")) return;
  const Rp = await loadRapier();
  world ??= new Rp.World({ x: 0, y: 30 });
  fences.forEach((c) => world!.removeCollider(c, false));
  const ground = pageBox(document.querySelector(".ground")!);
  const floor = Math.min(ground.t, scrollY + innerHeight) / S;
  const w = document.documentElement.clientWidth / S;
  fences = [
    world.createCollider(Rp.ColliderDesc.cuboid(w, 2).setTranslation(w / 2, floor + 2).setFriction(0.9).setRestitution(0.2)),
    world.createCollider(Rp.ColliderDesc.cuboid(2, 400).setTranslation(-2, floor - 200)),
    world.createCollider(Rp.ColliderDesc.cuboid(2, 400).setTranslation(w + 2, floor - 200)),
  ];
  const cur = currentOffset(el);
  const b = pageBox(el);
  const cx = b.l + b.w / 2 - cur.x;
  const cy = b.t + b.h / 2 - cur.y;
  const body = world.createRigidBody(
    Rp.RigidBodyDesc.dynamic()
      .setTranslation((cx + cur.x) / S, (cy + cur.y) / S)
      .setLinvel(vx / S, vy / S)
      .setAngvel((Math.random() - 0.5) * 6 + vx / 300)
      .setAngularDamping(0.3),
  );
  world.createCollider(Rp.ColliderDesc.cuboid(b.w / 2 / S, b.h / 2 / S).setDensity(2).setFriction(0.8).setRestitution(0.15), body);
  el.classList.add("out");
  flying.push({ el, body, cx, cy, t0: performance.now(), still: 0 });
  if (!raf) raf = requestAnimationFrame(step);
}

function currentOffset(el: HTMLElement) {
  const m = new DOMMatrixReadOnly(getComputedStyle(el).transform === "none" ? undefined : getComputedStyle(el).transform);
  return { x: m.m41, y: m.m42 };
}

function step(t: number) {
  if (!world) return;
  world.step();
  for (let i = flying.length - 1; i >= 0; i--) {
    const f = flying[i];
    const p = f.body.translation();
    f.el.style.transform = `translate(${(p.x * S - f.cx).toFixed(1)}px, ${(p.y * S - f.cy).toFixed(1)}px) rotate(${f.body.rotation().toFixed(4)}rad)`;
    const v = f.body.linvel();
    f.still = Math.hypot(v.x, v.y) < 0.12 && Math.abs(f.body.angvel()) < 0.15 ? f.still + 1 : 0;
    if (f.still > 40 || t - f.t0 > 5000) {
      // it's had its rest; back into the wall
      world.removeRigidBody(f.body);
      flying.splice(i, 1);
      const from = f.el.style.transform;
      f.el.animate([{ transform: from }, { transform: "translate(0px, 0px) rotate(0rad)" }], {
        duration: 520,
        easing: "cubic-bezier(0.34, 1.4, 0.64, 1)",
      }).onfinish = () => {
        f.el.style.transform = "";
        f.el.classList.remove("out");
      };
      f.el.style.transform = "";
    }
  }
  raf = flying.length ? requestAnimationFrame(step) : 0;
}

function bindLoose() {
  document.querySelectorAll<HTMLButtonElement>(".b.loose").forEach((el) => {
    if (el.dataset.bound) return;
    el.dataset.bound = "1";
    let x0 = 0;
    let y0 = 0;
    let dragging = false;
    let hist: { x: number; y: number; t: number }[] = [];
    let suppressClick = false;

    el.addEventListener("pointerdown", (e) => {
      if (reduce.matches || el.classList.contains("out")) return;
      loadRapier();
      el.setPointerCapture(e.pointerId);
      x0 = e.clientX;
      y0 = e.clientY;
      dragging = true;
      hist = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
    });
    el.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      hist.push({ x: e.clientX, y: e.clientY, t: performance.now() });
      if (hist.length > 6) hist.shift();
      const dx = e.clientX - x0;
      const dy = e.clientY - y0;
      // the mortar holds it; it only gives a little
      const k = (d: number) => Math.sign(d) * Math.min(12, Math.abs(d) * 0.25);
      el.style.transform = `translate(${k(dx)}px, ${k(dy)}px)`;
    });
    const up = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      const dx = e.clientX - x0;
      const dy = e.clientY - y0;
      const dist = Math.hypot(dx, dy);
      if (dist < 6) {
        el.style.transform = "";
        return; // a plain press: the click handler knocks it
      }
      suppressClick = true;
      if (dist > 40) {
        const a = hist[0];
        const b = hist[hist.length - 1];
        const dt = Math.max(16, b.t - a.t) / 1000;
        const clamp = (n: number) => Math.max(-2000, Math.min(2000, n));
        knock(el, clamp(((b.x - a.x) / dt) * 0.8 + dx * 3), clamp(((b.y - a.y) / dt) * 0.8 + dy * 3 - 200));
      } else {
        const from = el.style.transform;
        el.style.transform = "";
        el.animate([{ transform: from }, { transform: "none" }], { duration: 120, easing: "cubic-bezier(0.175, 0.885, 0.32, 1.6)" });
      }
    };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);

    el.addEventListener("click", () => {
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      if (reduce.matches) {
        el.parentElement!.classList.toggle("open");
        return;
      }
      knock(el, (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 160), -420);
    });
  });
}

/* ---------------- boot ---------------- */
bindLoose();
document.fonts.ready.then(() => {
  relay();
  toBottom();
});
let lastW = innerWidth;
addEventListener("resize", () => {
  if (innerWidth === lastW) return;
  lastW = innerWidth;
  relay();
});

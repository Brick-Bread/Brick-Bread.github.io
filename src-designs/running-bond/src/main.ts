import "./style.css";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { Draggable } from "gsap/Draggable";
import { InertiaPlugin } from "gsap/InertiaPlugin";
import { CustomEase } from "gsap/CustomEase";

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin, Draggable, InertiaPlugin, CustomEase);

declare global {
  interface Window {
    __rbReady?: boolean;
  }
}
window.__rbReady = true;

const root = document.documentElement;
const SVGNS = "http://www.w3.org/2000/svg";

// Three durations, used everywhere: lay, strike a joint, spring back.
const T_LAY = 0.45;
const T_JOINT = 0.3;
const T_BOING = 0.12;
CustomEase.create("boing", "M0,0 C0.175,0.885 0.12,1.775 1,1");

/* ---------------- motion preference ---------------- */
const reduceMQ = matchMedia("(prefers-reduced-motion: reduce)");
const motionOn = () => root.dataset.motion === "on";
function applyMotion(pref: string, initial = false) {
  root.dataset.pref = pref;
  const on = pref === "on" || (pref === "system" && !reduceMQ.matches);
  root.dataset.motion = on ? "on" : "off";
  document.querySelectorAll<HTMLButtonElement>(".motion button").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.set === pref)),
  );
  if (!initial) on ? enableMotion() : disableMotion();
}
document.querySelectorAll<HTMLButtonElement>(".motion button").forEach((b) =>
  b.addEventListener("click", () => {
    const pref = b.dataset.set || "system";
    try {
      localStorage.setItem("rb-motion", pref);
    } catch {}
    applyMotion(pref);
  }),
);
reduceMQ.addEventListener("change", () => applyMotion(root.dataset.pref || "system"));
applyMotion(root.dataset.pref || "system", true);

/* ---------------- joints ---------------- */
const courses = [...document.querySelectorAll<HTMLElement>(".course")];
const jointsOf = new Map<HTMLElement, SVGSVGElement>();

function jointPx() {
  return parseFloat(getComputedStyle(root).getPropertyValue("--j")) || 10;
}

function buildJoints(course: HTMLElement) {
  jointsOf.get(course)?.remove();
  const J = jointPx();
  const box = course.getBoundingClientRect();
  const svg = document.createElementNS(SVGNS, "svg");
  svg.setAttribute("class", "joints");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("width", String(box.width));
  svg.setAttribute("height", String(box.height + J));
  const kids = [...course.children].filter((c) => !(c instanceof SVGElement)) as HTMLElement[];
  const rects = kids
    .filter((k) => getComputedStyle(k).display !== "none")
    .map((k) => {
      const r = k.getBoundingClientRect();
      const cs = getComputedStyle(k);
      return {
        l: r.left - box.left,
        r: r.right - box.left,
        t: r.top - box.top,
        b: r.bottom - box.top,
        ml: parseFloat(cs.marginLeft),
        mr: parseFloat(cs.marginRight),
      };
    });
  const lines: [number, number, number, number][] = [];
  const inset = 3;
  for (const a of rects) {
    // perpendicular joint to the right neighbour on the same row
    const right = rects.find((b) => b !== a && Math.abs(b.t - a.t) < 4 && b.l > a.r - 1 && b.l - a.r < J * 2);
    if (right) {
      const x = (a.r + right.l) / 2;
      lines.push([x, a.t + inset, x, a.b - inset]);
    }
    // closers on narrow screens sit in the margin
    if (a.mr > J) lines.push([a.r + J / 2, a.t + inset, a.r + J / 2, a.b - inset]);
    if (a.ml > J) lines.push([a.l - J / 2, a.t + inset, a.l - J / 2, a.b - inset]);
    // bed joint between stacked bricks
    const below = rects.find((b) => b !== a && b.t > a.b - 1 && b.t - a.b < J * 2);
    if (below) {
      const y = (a.b + below.t) / 2;
      lines.push([0 + inset, y, box.width - inset, y]);
    }
  }
  // bed joint under the course
  const y = box.height + J / 2;
  lines.push([inset, y, box.width - inset, y]);
  // dedupe
  const seen = new Set<string>();
  for (const [x1, y1, x2, y2] of lines) {
    const key = [x1, y1, x2, y2].map((n) => Math.round(n)).join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    const ln = document.createElementNS(SVGNS, "line");
    ln.setAttribute("x1", x1.toFixed(1));
    ln.setAttribute("y1", y1.toFixed(1));
    ln.setAttribute("x2", x2.toFixed(1));
    ln.setAttribute("y2", y2.toFixed(1));
    svg.appendChild(ln);
  }
  course.appendChild(svg);
  jointsOf.set(course, svg);
  if (motionOn() && !course.classList.contains("laid")) gsap.set(svg.querySelectorAll("line"), { drawSVG: "0%" });
  return svg;
}

/* ---------------- laying ---------------- */
let nextFree = 0; // the mason works one course at a time
const triggers: ScrollTrigger[] = [];

function bricksOf(course: HTMLElement) {
  return [...course.querySelectorAll<HTMLElement>(":scope > .brick, :scope > .slot > .brick")];
}

function lay(course: HTMLElement, index: number) {
  if (course.classList.contains("laid")) return;
  const now = performance.now() / 1000;
  const start = Math.max(now, Math.min(nextFree, now + 1.2));
  const delay = start - now;
  const bricks = bricksOf(course);
  const soldiers = course.classList.contains("soldiers");
  const fromEnd = index % 2 === 1;
  const layTime = soldiers ? 0.9 : bricks.length * 0.06;
  nextFree = start + layTime * 0.7 + T_LAY * 0.6;

  gsap.set(bricks, { y: -14, autoAlpha: 0 });
  const letters = course.querySelectorAll<HTMLElement>(".ltr");
  if (letters.length) gsap.set(letters, { y: -14, autoAlpha: 0 });
  course.classList.add("laid");

  const tl = gsap.timeline({ delay });
  tl.to(bricks, {
    y: 0,
    autoAlpha: 1,
    duration: T_LAY,
    ease: "back.out(1.4)",
    stagger: soldiers ? { amount: layTime, from: fromEnd ? "end" : "start" } : { each: 0.06, from: fromEnd ? "end" : "start" },
    clearProps: "transform,opacity,visibility",
  });
  if (letters.length) {
    tl.to(
      letters,
      { y: 0, autoAlpha: 1, duration: T_LAY, ease: "back.out(1.4)", stagger: 0.06, clearProps: "transform,opacity,visibility" },
      0.18,
    );
  }
  const svg = jointsOf.get(course);
  if (svg) {
    const lines = svg.querySelectorAll("line");
    tl.to(
      lines,
      { drawSVG: "100%", duration: T_JOINT, ease: "none", stagger: soldiers ? { amount: 0.4, from: fromEnd ? "end" : "start" } : 0.05 },
      Math.max(0.1, (soldiers ? layTime : bricks.length * 0.06) + T_LAY * 0.5),
    );
  }
}

function layAllNow() {
  courses.forEach((c) => {
    c.classList.add("laid");
    gsap.killTweensOf(bricksOf(c));
    gsap.set(bricksOf(c), { clearProps: "transform,opacity,visibility" });
    const ltr = c.querySelectorAll(".ltr");
    if (ltr.length) gsap.set(ltr, { clearProps: "transform,opacity,visibility" });
    const svg = jointsOf.get(c);
    if (svg) gsap.set(svg.querySelectorAll("line"), { drawSVG: "100%" });
  });
}

function setupLaying() {
  courses.forEach((c, i) => {
    const r = c.getBoundingClientRect();
    if (r.bottom < 0) {
      // already scrolled past (e.g. reload mid-page): it was built before you arrived
      c.classList.add("laid");
      const svg = jointsOf.get(c);
      if (svg) gsap.set(svg.querySelectorAll("line"), { drawSVG: "100%" });
      return;
    }
    triggers.push(
      ScrollTrigger.create({
        trigger: c,
        start: "top 92%",
        once: true,
        onEnter: () => lay(c, i),
      }),
    );
  });
}

/* ---------------- knocks ---------------- */
document.addEventListener("pointerup", (e) => {
  if (e.pointerType === "mouse" || !motionOn()) return;
  const t = e.target as HTMLElement;
  if (t.closest("a,button")) return;
  const b = t.closest<HTMLElement>(".course.laid > .brick");
  if (!b) return;
  b.classList.add("knocked");
  setTimeout(() => b.classList.remove("knocked"), 160);
});

/* ---------------- loose bricks + physics ---------------- */
type RapierNS = typeof import("@dimforge/rapier2d");
let rapier: Promise<RapierNS> | null = null;
const loadRapier = () => (rapier ??= import("@dimforge/rapier2d"));

const S = 50; // px per metre
type Flying = {
  el: HTMLElement;
  body: import("@dimforge/rapier2d").RigidBody;
  cx: number; // layout centre (page coords)
  cy: number;
  born: number;
  still: number;
};
let world: import("@dimforge/rapier2d").World | null = null;
let bounds: import("@dimforge/rapier2d").Collider[] = [];
const flying: Flying[] = [];
let raf = 0;

function rebuildBounds(R: RapierNS) {
  if (!world) return;
  bounds.forEach((c) => world!.removeCollider(c, false));
  const top = scrollY;
  const floor = (top + innerHeight) / S;
  const w = document.documentElement.clientWidth / S;
  const thick = 2;
  bounds = [
    world.createCollider(R.ColliderDesc.cuboid(w, thick).setTranslation(w / 2, floor + thick).setFriction(0.8).setRestitution(0.25)),
    world.createCollider(R.ColliderDesc.cuboid(thick, 200).setTranslation(-thick, floor - 100)),
    world.createCollider(R.ColliderDesc.cuboid(thick, 200).setTranslation(w + thick, floor - 100)),
  ];
}

async function pop(el: HTMLElement, vx: number, vy: number) {
  const R = await loadRapier();
  if (!world) world = new R.World({ x: 0, y: 30 });
  rebuildBounds(R);
  const x0 = Number(gsap.getProperty(el, "x")) || 0;
  const y0 = Number(gsap.getProperty(el, "y")) || 0;
  const r = el.getBoundingClientRect();
  // layout centre = visual centre minus current drag offset
  const cx = r.left + scrollX + r.width / 2 - x0;
  const cy = r.top + scrollY + r.height / 2 - y0;
  const body = world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setTranslation((cx + x0) / S, (cy + y0) / S)
      .setLinvel(vx / S, vy / S)
      .setAngvel((Math.random() - 0.5) * 8 + vx / 400)
      .setLinearDamping(0.05)
      .setAngularDamping(0.4),
  );
  world.createCollider(R.ColliderDesc.cuboid(r.width / 2 / S, r.height / 2 / S).setFriction(0.7).setRestitution(0.2).setDensity(2), body);
  el.classList.add("out");
  flying.push({ el, body, cx, cy, born: performance.now(), still: 0 });
  if (!raf) raf = requestAnimationFrame(step);
}

function step(t: number) {
  if (!world) return;
  world.step();
  for (let i = flying.length - 1; i >= 0; i--) {
    const f = flying[i];
    const p = f.body.translation();
    gsap.set(f.el, { x: p.x * S - f.cx, y: p.y * S - f.cy, rotation: (f.body.rotation() * 180) / Math.PI });
    const v = f.body.linvel();
    if (Math.hypot(v.x, v.y) < 0.15 && Math.abs(f.body.angvel()) < 0.2) f.still += 1;
    else f.still = 0;
    // settled for ~0.6 s, or a hard cap: the mason puts it back
    if (f.still > 36 || t - f.born > 4500) {
      world.removeRigidBody(f.body);
      flying.splice(i, 1);
      gsap.to(f.el, {
        x: 0,
        y: 0,
        rotation: 0,
        duration: T_LAY,
        ease: "back.out(1.4)",
        onComplete: () => f.el.classList.remove("out"),
      });
    }
  }
  raf = flying.length ? requestAnimationFrame(step) : 0;
}

let draggables: Draggable[] = [];
function setupLoose() {
  if (draggables.length || matchMedia("(pointer: coarse)").matches) return;
  const loose = [...document.querySelectorAll<HTMLElement>(".loose")];
  draggables = loose.map((el) => {
    let hist: { x: number; y: number; t: number }[] = [];
    let px0 = 0;
    let py0 = 0;
    return Draggable.create(el, {
      type: "x,y",
      bounds: { minX: -10, maxX: 10, minY: -10, maxY: 10 },
      edgeResistance: 0.92,
      zIndexBoost: true,
      onPress() {
        if (el.classList.contains("out")) return this.endDrag(this.pointerEvent);
        loadRapier(); // warm up while the visitor pulls
        hist = [];
        px0 = this.pointerX;
        py0 = this.pointerY;
      },
      onDrag() {
        hist.push({ x: this.pointerX, y: this.pointerY, t: performance.now() });
        if (hist.length > 6) hist.shift();
      },
      onRelease() {
        const dx = this.pointerX - px0;
        const dy = this.pointerY - py0;
        const dist = Math.hypot(dx, dy);
        let vx = 0;
        let vy = 0;
        if (hist.length > 1) {
          const a = hist[0];
          const b = hist[hist.length - 1];
          const dt = Math.max(16, b.t - a.t) / 1000;
          vx = (b.x - a.x) / dt;
          vy = (b.y - a.y) / dt;
        }
        if (dist > 56 && motionOn()) {
          // pulled hard enough: it comes loose
          const clamp = (n: number) => Math.max(-2200, Math.min(2200, n));
          pop(el, clamp(vx * 0.9 + dx * 4), clamp(vy * 0.9 + dy * 4 - 250));
        } else {
          gsap.to(el, { x: 0, y: 0, duration: T_BOING, ease: "boing" });
        }
      },
    })[0];
  });
}

function enableMotion() {
  setupLoose();
  draggables.forEach((d) => d.enable());
}
function disableMotion() {
  flying.splice(0).forEach((f) => {
    world?.removeRigidBody(f.body);
    f.el.classList.remove("out");
    gsap.set(f.el, { clearProps: "transform" });
  });
  layAllNow();
  triggers.forEach((t) => t.kill());
  draggables.forEach((d) => d.disable());
}

/* ---------------- copy + toast ---------------- */
const toast = document.querySelector<HTMLElement>(".toast")!;
let toastTimer = 0;
function say(msg: string) {
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2000);
}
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
  say(`Copied ${text}`);
}
document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((b) =>
  b.addEventListener("click", () => copy(b.dataset.copy || "")),
);

/* ---------------- boot ---------------- */
function measureAll() {
  courses.forEach(buildJoints);
}

async function boot() {
  await document.fonts?.ready;
  measureAll();
  if (motionOn()) {
    setupLaying();
    setupLoose();
  } else {
    layAllNow();
  }
  let rt = 0;
  let lastW = innerWidth;
  new ResizeObserver(() => {
    if (innerWidth === lastW) return; // only a width change moves joints
    lastW = innerWidth;
    clearTimeout(rt);
    rt = window.setTimeout(() => {
      measureAll();
      courses.forEach((c) => {
        if (c.classList.contains("laid") || !motionOn()) {
          const svg = jointsOf.get(c);
          if (svg) gsap.set(svg.querySelectorAll("line"), { drawSVG: "100%" });
        }
      });
      flying.length || draggables.forEach((d) => d.update());
      ScrollTrigger.refresh();
    }, 150);
  }).observe(document.querySelector(".wall")!);
}
boot();

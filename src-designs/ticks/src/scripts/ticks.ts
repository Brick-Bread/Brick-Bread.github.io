// Twenty Ticks: one 50 ms clock drives everything on the page.
// The page is complete without this file; it only adds the clock, the stepped wipes and the lag joke.
import { gsap } from "gsap";

const TICK = 50; // ms
const html = document.documentElement;
html.classList.add("armed"); // the stepped-wipe CSS only applies once this script is running
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T | null;
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => Array.from(r.querySelectorAll(s)) as T[];

/* ---------------- motion preference (System / On / Off) ---------------- */
const KEY = "ticks-motion";
const mq = matchMedia("(prefers-reduced-motion: reduce)");
let pref = (html.dataset.motionPref as "system" | "on" | "off") || "system";
const motionOn = () => (pref === "system" ? !mq.matches : pref === "on");

function applyMotion() {
  const on = motionOn();
  html.dataset.motion = on ? "on" : "off";
  html.dataset.motionPref = pref;
  if (!on) {
    gsap.killTweensOf("[data-wipe]");
    $$("[data-wipe]").forEach((el) => { el.classList.remove("wiping"); el.classList.add("wiped"); el.style.removeProperty("--p"); });
    tps = 20; vel = 0;
    paintStatic();
  } else {
    srcLabel();
    // switched on mid-visit: whatever was never queued just shows
    $$("[data-wipe]").forEach((el) => { if (!el.dataset.queued) el.classList.add("wiped"); });
  }
}
for (const r of $$<HTMLInputElement>('.motion input')) {
  r.checked = r.value === pref;
  r.addEventListener("change", () => {
    pref = r.value as typeof pref;
    try { localStorage.setItem(KEY, pref); } catch {}
    applyMotion();
  });
}
mq.addEventListener("change", applyMotion);

/* ---------------- the clock ---------------- */
const counter = $(".tps")!;
const tickEl = $(".tps__tick")!;
const tpsEl = $(".tps__val")!;
const srcEl = $(".tps__src")!;
const second = $(".second")!;
const cells = $$(".cell");
const countEl = $(".second__count")!;
const head = $(".ruler__head");
const headLabel = $(".ruler__label");
counter.hidden = false;
second.hidden = false;

let liveBase: number | null = null; // real TPS from an endpoint, if one is configured
let tps = 20;      // what the counter shows
let vel = 0;       // smoothed scroll speed, px/ms
let credit = 0;    // fraction of a tick owed this 50 ms slot
let ticks = 0;     // ticks "run" since the page opened
let lastSlot = -1;
const history: boolean[] = Array(20).fill(true);
const cellState: number[] = Array(20).fill(1); // 1 ran, 2 skipped

const base = () => liveBase ?? 20;
const pad = (n: number) => String(n).padStart(7, "0");

function stretch() {
  // 20 TPS = normal width; at a 3 TPS deficit the numerals squeeze to 75%.
  const w = 100 - Math.min(1, (base() - tps) / 3) * 25;
  html.style.setProperty("--w", `${w.toFixed(1)}%`);
}

function srcLabel() {
  const where = liveBase == null ? "simulated" : "live from play.unstablemc.gg";
  srcEl.textContent = html.dataset.motion === "on" ? `${where} · scroll fast to lag it` : where;
}
function paintStatic() {
  srcLabel();
  tpsEl.textContent = base().toFixed(1);
  counter.classList.remove("lag");
  html.style.setProperty("--w", "100%");
  cells.forEach((c) => { c.className = "cell ran old"; });
  countEl.textContent = "20/20";
  paintRuler(true);
}

let rulerY = -1;
function paintRuler(force = false) {
  if (!head) return;
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const p = Math.min(1, scrollY / max);
  // quantise to the ruler's 8 px minor marks, i.e. one mark per tick
  const y = Math.round((40 + p * (innerHeight - 80)) / 8) * 8;
  if (!force && y === rulerY) return;
  rulerY = y;
  head.style.setProperty("--head", `${y}px`);
  if (headLabel) headLabel.textContent = `t+${Math.round(scrollY / 8)}`;
}

function onSlot(slot: number) {
  // One 50 ms wall-clock slot passed. Did the "server" get a tick in?
  credit += tps / 20;
  const ran = credit >= 1 - 1e-6;
  if (ran) { credit -= 1; ticks++; }
  history.push(ran); history.shift();

  // recover towards base over 40 ticks (2 s); decay scroll speed
  vel *= 0.72;
  const target = base() - Math.min(3, Math.max(0, (vel - 1.1) * 1.6));
  tps = target < tps ? target : Math.min(target, tps + 3 / 40);

  // The second-bar: orange head, a 4-tick ink trail, older ticks drop to a low bar,
  // skipped ticks stay hatched until the sweep comes round again.
  const i = slot % 20;
  cellState[i] = ran ? 1 : 2;
  cells.forEach((c, j) => {
    const age = (i - j + 20) % 20;
    const st = cellState[j];
    c.className = "cell" + (st === 2 ? " missed" : st === 1 ? (age === 0 ? " now" : age < 5 ? " ran" : " ran old") : "");
  });
  if (ran) {
    // The counter only repaints on a tick that actually ran.
    tickEl.textContent = pad(ticks);
    tpsEl.textContent = tps.toFixed(1);
    counter.classList.toggle("lag", tps < base() - 0.25);
    stretch();
    paintRuler();
  }
  countEl.textContent = `${history.filter(Boolean).length}/20`;
}

gsap.ticker.add(() => {
  if (html.dataset.motion !== "on") return;
  const now = performance.now();
  const slot = Math.floor(now / TICK);
  if (lastSlot < 0) { lastSlot = slot; return; }
  if (slot === lastSlot) return;
  // after a long pause (hidden tab) don't replay hundreds of slots
  const from = slot - lastSlot > 40 ? slot - 1 : lastSlot;
  for (let s = from + 1; s <= slot; s++) onSlot(s);
  lastSlot = slot;
});
gsap.ticker.lagSmoothing(500, 50);

let lastY = scrollY, lastT = performance.now();
addEventListener("scroll", () => {
  const t = performance.now();
  const v = Math.abs(scrollY - lastY) / Math.max(8, t - lastT);
  vel = vel * 0.6 + v * 0.4;
  lastY = scrollY; lastT = t;
  if (html.dataset.motion !== "on") paintRuler();
}, { passive: true });
addEventListener("resize", () => paintRuler(true));

/* ---------------- the stepped wipe ---------------- */
// steps(n) as an ease, coarsened while the server "lags": 6 steps at 20 TPS, 5 at 17.
const stepped = (n: number) => {
  const k = Math.max(3, Math.round(n * (tps / base())));
  return (p: number) => (p >= 1 ? 1 : Math.floor(p * k) / k);
};
function wipe(el: HTMLElement, delayTicks: number, lenTicks = 6) {
  if (el.classList.contains("wiped") || el.dataset.queued) return;
  el.dataset.queued = "1";
  gsap.fromTo(el, { "--p": 0 }, {
    "--p": 1,
    duration: (lenTicks * TICK) / 1000,
    delay: (delayTicks * TICK) / 1000,
    ease: stepped(lenTicks),
    onStart: () => el.classList.add("wiping"),
    onComplete: () => { el.classList.remove("wiping"); el.classList.add("wiped"); el.style.removeProperty("--p"); },
  });
}

const hero = $(".hero")!;
const heroOrder = ([".hero__pre", ".hero__name", ".hero__lede"] as const).map((s) => $(s, hero)!);
const heroRows = $$(".props__row", hero);

function intro() {
  if (!motionOn()) return;
  wipe(heroOrder[0], 0);
  wipe(heroOrder[1], 2, 12);
  // the second-bar cells appear one per tick
  gsap.fromTo(cells, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.001, stagger: TICK / 1000, delay: (8 * TICK) / 1000, clearProps: "opacity,visibility" });
  wipe(heroOrder[2], 10);
  heroRows.forEach((r, i) => wipe(r, 14 + i * 2));
}

const io = new IntersectionObserver((entries) => {
  const entering = entries.filter((e) => e.isIntersecting).map((e) => e.target as HTMLElement);
  entering.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  entering.forEach((el, i) => {
    io.unobserve(el);
    if (!motionOn()) return;
    const isHeading = el.tagName === "H2" || el.dataset.wipe === "hero";
    wipe(el, i * 2, isHeading ? 12 : 6);
  });
}, { rootMargin: "0px 0px -8% 0px", threshold: 0 });

if (motionOn()) {
  $$("[data-wipe]").filter((el) => !hero.contains(el)).forEach((el) => io.observe(el));
  intro();
} else {
  applyMotion();
}
paintRuler(true);

/* ---------------- copy the address ---------------- */
const toast = $(".toast")!;
let toastTimer = 0;
function say(msg: string) {
  toast.textContent = msg;
  toast.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("on"), 40 * TICK);
}
for (const b of $$<HTMLButtonElement>("[data-copy]")) {
  b.addEventListener("click", async () => {
    const text = b.dataset.copy!;
    const t0 = performance.now();
    try {
      try { await navigator.clipboard.writeText(text); }
      catch {
        const ta = Object.assign(document.createElement("textarea"), { value: text });
        ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;opacity:0;left:0;top:0";
        document.body.append(ta); ta.select();
        const ok = document.execCommand("copy"); ta.remove();
        if (!ok) throw new Error("copy");
      }
      const took = Math.max(1, Math.ceil((performance.now() - t0) / TICK));
      say(`Copied ${text} in ${took} tick${took === 1 ? "" : "s"}`);
    } catch {
      say(`Copy failed. The address is ${text}`);
    }
  });
}

/* ---------------- sections by keyboard (J / K) ---------------- */
const secs = $$("main > section");
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target as HTMLElement;
  if (t.closest("input, textarea, select, [contenteditable]")) return;
  const k = e.key.toLowerCase();
  if (k !== "j" && k !== "k") return;
  const y = scrollY + 2;
  const tops = secs.map((s) => s.getBoundingClientRect().top + scrollY);
  let idx = k === "j" ? tops.findIndex((top) => top > y + 4) : tops.map((top, i) => [top, i]).filter(([top]) => top < y - 4).pop()?.[1] ?? 0;
  if (idx < 0) idx = secs.length - 1;
  const s = secs[idx];
  s.scrollIntoView({ behavior: "auto", block: "start" });
  const h = s.querySelector<HTMLElement>("h1, h2");
  if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
});

/* ---------------- live data (never blocks, hidden on failure) ---------------- */
// Real player status from the public mcsrvstat.us API, cached for 5 minutes.
const statusEl = $("[data-status]");
async function serverStatus() {
  if (!statusEl) return;
  const host = $<HTMLElement>("[data-copy]")?.dataset.copy;
  if (!host) return;
  const ck = `ticks-status:${host}`;
  let d: any = null;
  try {
    const c = JSON.parse(sessionStorage.getItem(ck) || "null");
    if (c && Date.now() - c.t < 5 * 60e3) d = c.d;
  } catch {}
  if (!d) {
    try {
      const ctl = new AbortController();
      const to = setTimeout(() => ctl.abort(), 6000);
      const r = await fetch(`https://api.mcsrvstat.us/3/${host}`, { signal: ctl.signal });
      clearTimeout(to);
      if (!r.ok) return;
      d = await r.json();
      try { sessionStorage.setItem(ck, JSON.stringify({ t: Date.now(), d })); } catch {}
    } catch { return; }
  }
  if (typeof d?.online !== "boolean") return;
  const label = $(".status__t", statusEl)!;
  if (d.online) {
    const n = d.players?.online;
    label.textContent = typeof n === "number" ? `online now · ${n} playing` : "online now";
    statusEl.classList.add("is-up");
  } else {
    label.textContent = "offline right now";
  }
  statusEl.hidden = false;
}
serverStatus();

// Real TPS: set PUBLIC_TPS_URL at build time to a JSON endpoint returning { "tps": 19.97 } (see README.md).
const TPS_URL = import.meta.env.PUBLIC_TPS_URL as string | undefined;
async function pollTps() {
  if (!TPS_URL) return;
  try {
    const r = await fetch(TPS_URL, { cache: "no-store" });
    const d = await r.json();
    if (typeof d?.tps === "number" && isFinite(d.tps)) {
      liveBase = Math.max(0, Math.min(20, d.tps));
      srcLabel();
      if (!motionOn()) paintStatic();
    }
  } catch { /* keep the simulated 20.0 */ }
  setTimeout(pollTps, 10_000);
}
pollTps();

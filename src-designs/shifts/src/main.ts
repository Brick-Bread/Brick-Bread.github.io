import { gsap } from "gsap";
import { Flip } from "gsap/Flip";

gsap.registerPlugin(Flip);

type Light = {
  skyTop: string; skyBot: string; bg: string; discX: number; discY: number; shX: number; shY: number; isDay: boolean;
};
declare global {
  interface Window {
    Shifts: {
      at(min: number): Light;
      apply(min: number, root?: HTMLElement): Light;
      shiftOf(min: number): "day" | "night";
      nowMin(d?: Date): number;
      mix(a: string, b: string, t: number): string;
      PIN: { day: number; night: number };
      pinned: number | null;
      DAY_START: number;
      DAY_END: number;
    };
  }
}

// Optional live load for the night side. No endpoint exists yet; see README.md.
const LOAD_URL: string | null = null;
const STATUS_URL = "https://api.mcsrvstat.us/3/play.unstablemc.gg";

const S = window.Shifts;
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
    try { localStorage.setItem("shifts-motion", motionPref); } catch {}
    syncMotion();
  }),
);
mq.addEventListener("change", syncMotion);
syncMotion();

/* ---------------- time model ---------------- */
// view = the minute the page is lit for. null override = follow the clock.
let override: number | null = S.pinned;
const viewMin = () => (override ?? S.nowMin());
const fmt = (min: number) => {
  const m = Math.floor(((min % 1440) + 1440) % 1440);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

const clockEl = $("[data-clock]");
const clockShift = $("[data-clock-shift]");
const clockPin = $("[data-clock-pin]");
const swapBtn = $<HTMLButtonElement>("[data-swap]");
const swapLabel = $("[data-swap-label]");
const dial = $<HTMLInputElement>("[data-dial]");
const dialNow = $("[data-dial-now]");
const dialTip = $("[data-dial-tip]");
const dialReset = $<HTMLButtonElement>("[data-dial-reset]");
const halves = $("[data-halves]");

let intro: { p: number } | null = null; // while the sun rises on load

function paint(min: number) {
  const L = S.apply(min, root);
  if (intro) {
    // Rising from the horizon to where the clock puts it.
    const p = intro.p;
    root.style.setProperty("--disc-y", String(1.08 + (L.discY - 1.08) * p));
    root.style.setProperty("--sh-x", String(L.shX * p));
    root.style.setProperty("--sh-y", String(L.shY * p));
  }
  const shift = S.shiftOf(min);
  const t = fmt(min);
  clockEl.innerHTML = `${t.slice(0, 2)}<span class="colon">:</span>${t.slice(3)}`;
  clockShift.textContent = `${shift} shift`;
  clockPin.hidden = override === null;
  const other = shift === "day" ? "night" : "day";
  swapLabel.textContent = `${other[0].toUpperCase()}${other.slice(1)} shift`;
  swapBtn.setAttribute("aria-label", `Switch to the ${other} shift`);
  dial.value = String(Math.floor(min) % 1440);
  dial.setAttribute("aria-valuetext", `${t}, ${shift} shift`);
  dialNow.style.left = `${(S.nowMin() / 1440) * 100}%`;
  // Thumb is 14px wide; keep the label centred on the needle.
  const f = (Math.floor(min) % 1440) / 1439;
  dialTip.style.left = `calc(${f * 100}% + ${7 - f * 14}px)`;
  dialTip.textContent = t;
  dialTip.classList.toggle("flip", f > 0.9);
  dialReset.hidden = override === null;
  return shift;
}

/* ---------------- reordering the halves ---------------- */
let flipTween: gsap.core.Timeline | null = null;
function order(shift: "day" | "night", animate: boolean) {
  const first = halves.firstElementChild as HTMLElement;
  if (first.dataset.half === shift) return;
  const items = Array.from(halves.children) as HTMLElement[];
  if (!animate || reduced()) {
    halves.append(first);
    return;
  }
  flipTween?.progress(1);
  const state = Flip.getState(items);
  halves.append(first);
  flipTween = Flip.from(state, { duration: 0.6, ease: "power2.inOut", absolute: false });
}

function setShiftAttr(shift: "day" | "night") {
  root.dataset.shift = shift;
}

function render(animateOrder: boolean) {
  const shift = paint(viewMin());
  if (root.dataset.shift !== shift) setShiftAttr(shift);
  order(shift, animateOrder);
}

/* ---------------- the switch: horizon wipe ---------------- */
function goTo(min: number | null, opts: { wipe?: boolean } = {}) {
  const before = S.shiftOf(viewMin());
  override = min;
  const after = S.shiftOf(viewMin());
  const url = new URL(location.href);
  if (min === null) url.searchParams.delete("shift");
  else if (min === S.PIN.day || min === S.PIN.night) url.searchParams.set("shift", S.shiftOf(min));
  else url.searchParams.delete("shift");
  history.replaceState(null, "", url);

  const doc = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };
  if (opts.wipe && before !== after && !reduced() && doc.startViewTransition) {
    // Night rises from the horizon; day comes down from the sky.
    root.classList.toggle("wipe-down", after === "day");
    const vt = doc.startViewTransition(() => {
      paint(viewMin());
      setShiftAttr(after);
    });
    vt.finished.then(() => {
      root.classList.remove("wipe-down");
      order(after, true);
    });
    return;
  }
  render(true);
}

swapBtn.addEventListener("click", () => {
  const next = S.shiftOf(viewMin()) === "day" ? "night" : "day";
  // If the clock is already in that shift, follow it again instead of pinning.
  goTo(S.shiftOf(S.nowMin()) === next ? null : S.PIN[next], { wipe: true });
});

/* ---------------- the rota dial ---------------- */
const strip = $<HTMLCanvasElement>(".dial-strip");
function drawStrip() {
  const ctx = strip.getContext("2d");
  if (!ctx) return;
  strip.width = 288; strip.height = 2;
  for (let i = 0; i < 288; i++) {
    const L = S.at(i * 5);
    ctx.fillStyle = L.skyTop; ctx.fillRect(i, 0, 1, 1);
    ctx.fillStyle = L.skyBot; ctx.fillRect(i, 1, 1, 1);
  }
}
drawStrip();
dial.addEventListener("input", () => {
  override = +dial.value;
  dialReset.hidden = false;
  render(true);
});
dial.addEventListener("change", () => goTo(+dial.value));
dialReset.addEventListener("click", () => goTo(null, { wipe: true }));

/* ---------------- copy the address ---------------- */
const toast = $("[data-toast]");
let toastT = 0;
function say(msg: string) {
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toastT);
  toastT = window.setTimeout(() => toast.classList.remove("show"), 2200);
}
$$<HTMLButtonElement>("[data-copy]").forEach((b) =>
  b.addEventListener("click", async () => {
    const v = b.dataset.copy!;
    const state = b.querySelector("[data-copy-state]")!;
    try {
      await navigator.clipboard.writeText(v);
      state.textContent = "Copied";
      say(`${v} copied. See you in game.`);
    } catch {
      const r = document.createRange();
      r.selectNodeContents(b.querySelector(".address-text")!);
      getSelection()?.removeAllRanges(); getSelection()?.addRange(r);
      say("Selected. Press Ctrl+C to copy.");
    }
    setTimeout(() => (state.textContent = "Copy"), 2200);
  }),
);

/* ---------------- live status (never blocks) ---------------- */
async function live() {
  const el = $("[data-live]");
  const txt = $("[data-live-text]");
  const KEY = "shifts-status";
  let d: { online?: boolean; players?: { online?: number } } | null = null;
  try {
    const c = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (c && Date.now() - c.t < 5 * 60_000) d = c.d;
  } catch {}
  if (!d) {
    try {
      const ctl = new AbortController();
      setTimeout(() => ctl.abort(), 6000);
      const r = await fetch(STATUS_URL, { signal: ctl.signal });
      if (!r.ok) return;
      d = await r.json();
      try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d })); } catch {}
    } catch { return; }
  }
  if (!d?.online) return;
  const n = d.players?.online;
  txt.textContent = typeof n === "number" ? `Online now · ${n} ${n === 1 ? "player" : "players"}` : "Online now";
  el.hidden = false;
}

async function load() {
  if (!LOAD_URL) return;
  try {
    const r = await fetch(LOAD_URL);
    const d = (await r.json()) as { cpu: number; mem: number };
    const el = $("[data-load]");
    el.textContent = `Live, across the game and build machines: ${Math.round(d.cpu)}% CPU, ${Math.round(d.mem)}% memory.`;
    el.hidden = false;
  } catch {}
}

/* ---------------- the first three seconds: sunrise ---------------- */
function sunrise() {
  const name = $("[data-name]");
  const text = name.textContent || "";
  if (reduced()) { render(false); return; }
  intro = { p: 0 };
  root.style.setProperty("--shadow-layer", "transparent");
  name.innerHTML = `<span class="clip">${[...text].map((c) => `<span class="ch">${c}</span>`).join("")}</span>`;
  name.setAttribute("aria-label", text);
  render(false);
  const tl = gsap.timeline({
    onComplete: () => {
      intro = null;
      render(false);
    },
  });
  tl.fromTo(".horizon", { scaleX: 0 }, { scaleX: 1, duration: 0.6, ease: "expo.out" }, 0)
    .fromTo(".name .ch", { yPercent: 108 }, { yPercent: 0, duration: 0.6, ease: "expo.out", stagger: 0.04 }, 0.15)
    .add(() => {
      // Back to one text run so the long shadow falls behind every letter.
      name.textContent = text;
      name.removeAttribute("aria-label");
      root.style.removeProperty("--shadow-layer");
    })
    .to(intro, { p: 1, duration: 1.2, ease: "expo.inOut", onUpdate: () => paint(viewMin()) }, 0.95);
}

/* ---------------- tick ---------------- */
sunrise();
setInterval(() => { if (override === null && !intro) render(true); }, 10_000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && override === null) render(true); });
live();
load();

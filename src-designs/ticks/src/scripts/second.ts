// One second, played once: the marker walks ticks 1 → 20 in exactly 20 × 50 ms, then stops.
// Press the bar to run another second. The dial pauses it; reduced motion starts paused.
const TICK = 50;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const nums = Array.from(document.querySelectorAll<HTMLElement>(".tick > .n"));
const cells = Array.from(document.querySelectorAll<HTMLElement>(".bar .cell"));
const bar = document.getElementById("bar") as HTMLButtonElement;
const dial = document.getElementById("dial") as HTMLButtonElement;

const stored = localStorage.getItem("ticks-paused");
let paused = stored === null ? reduce.matches : stored === "1";
let missed = 0;     // ticks the live reading says didn't happen (red), 0 without live data
let timer = 0;

function paint(step: number) {
  // step = how many ticks of this second have run (0..20)
  cells.forEach((c, i) => {
    c.classList.toggle("off", i >= step);
    c.classList.toggle("ran-long", i < step && i >= 20 - missed);
  });
  nums.forEach((n, i) => n.classList.toggle("now", i === step - 1 && step < 21));
}

function second() {
  clearTimeout(timer);
  if (paused) return;
  let step = 0;
  const run = () => {
    step += 1;
    paint(step);
    if (step < 20) timer = window.setTimeout(run, TICK);
    else timer = window.setTimeout(() => nums.forEach((n) => n.classList.remove("now")), TICK);
  };
  paint(0);
  timer = window.setTimeout(run, TICK);
}

function setPaused(p: boolean) {
  paused = p;
  dial.setAttribute("aria-pressed", String(p));
  bar.disabled = p;
  bar.setAttribute("aria-label", p ? "One second (paused)" : "Run one more second");
  if (p) { clearTimeout(timer); paint(20); nums.forEach((n) => n.classList.remove("now")); }
}

dial.hidden = false;
dial.addEventListener("click", () => {
  setPaused(!paused);
  try { localStorage.setItem("ticks-paused", paused ? "1" : "0"); } catch {}
});
bar.addEventListener("click", second);
setPaused(paused);
second();

// Live TPS, only if a real endpoint is configured at build time (see README).
// Expected JSON: { "tps": 19.98, "mspt": 4.2, "at": "2026-12-09T20:00:00Z" }
const url = import.meta.env.PUBLIC_TPS_URL as string | undefined;
async function live() {
  if (!url) return;
  try {
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) return;
    const d = await r.json();
    if (typeof d?.tps !== "number" || !isFinite(d.tps)) return;
    const tps = Math.max(0, Math.min(20, d.tps));
    const at = d.at ? new Date(d.at) : new Date();
    const ago = Math.max(0, Math.round((Date.now() - at.getTime()) / 60000));
    document.getElementById("tps-num")!.textContent = tps.toFixed(2);
    const mspt = typeof d.mspt === "number" ? `, ${d.mspt.toFixed(2)} MSPT` : "";
    document.getElementById("tps-src")!.textContent = `play.unstablemc.gg right now${mspt}, checked ${ago === 0 ? "just now" : `${ago} min ago`}.`;
    missed = Math.max(0, Math.min(20, Math.round(20 - tps)));
    paint(20);
  } catch { /* keep the dated reading */ }
}
live();

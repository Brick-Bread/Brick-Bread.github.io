import "./style.css";

document.documentElement.classList.add("js");

const HOLD = 600; // ms, linear fill
const DRAIN = 300;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");

const obj = document.querySelector<HTMLButtonElement>(".obj")!;
const live = document.querySelector<HTMLElement>(".live")!;
const address = obj.dataset.copy || "";

/* ---------- size the object to the page ---------- */
function fit() {
  const lines = [...obj.querySelectorAll<HTMLElement>(".ink .ln")];
  obj.style.setProperty("--fs", "100px");
  const widest = Math.max(...lines.map((l) => l.scrollWidth));
  const avail = obj.parentElement!.clientWidth;
  const byWidth = (100 * avail) / (widest * 1.04);
  const byHeight = (innerHeight * (innerWidth < 700 ? 0.6 : 0.68)) / (lines.length * 0.88);
  obj.style.setProperty("--fs", `${Math.floor(Math.min(byWidth, byHeight))}px`);
}
document.fonts.ready.then(fit);
fit();
let lastW = innerWidth;
addEventListener("resize", () => {
  if (innerWidth !== lastW) {
    lastW = innerWidth;
    fit();
  }
});

/* ---------- fill ---------- */
let fill = 0;
let raf = 0;
function setFill(v: number) {
  fill = v;
  obj.style.setProperty("--fill", v.toFixed(4));
}
function animateFill(to: number, ms: number, done?: () => void) {
  cancelAnimationFrame(raf);
  const from = fill;
  const start = performance.now();
  const dur = ms * Math.abs(to - from);
  const step = (t: number) => {
    const p = dur <= 0 ? 1 : Math.min(1, (t - start) / dur);
    setFill(from + (to - from) * p);
    if (p < 1) raf = requestAnimationFrame(step);
    else done?.();
  };
  raf = requestAnimationFrame(step);
}

/* ---------- copy ---------- */
let liveText = "";
let liveTimer = 0;
async function copy() {
  let ok = false;
  try {
    await navigator.clipboard.writeText(address);
    ok = true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = address;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    try {
      ok = document.execCommand("copy");
    } catch {}
    ta.remove();
  }
  live.textContent = ok ? "Copied." : "Your browser wouldn't let me copy it. It's play.unstablemc.gg.";
  clearTimeout(liveTimer);
  liveTimer = window.setTimeout(() => (live.textContent = liveText), 2400);
}

let held = false;
let pressing = false;
obj.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  pressing = true;
  held = false;
  if (reduce.matches) return;
  obj.classList.add("down");
  animateFill(1, HOLD, () => {
    if (!pressing) return;
    held = true;
    copy();
  });
});
const release = () => {
  if (!pressing) return;
  pressing = false;
  obj.classList.remove("down");
  if (reduce.matches) return;
  if (held) setTimeout(() => animateFill(0, DRAIN), 450);
  else animateFill(0, DRAIN);
};
obj.addEventListener("pointerup", release);
obj.addEventListener("pointercancel", release);
obj.addEventListener("pointerleave", release);
obj.addEventListener("contextmenu", (e) => e.preventDefault());

// Click, Enter and Space copy straight away; holding is only the nicer way.
obj.addEventListener("click", () => {
  if (held) {
    held = false;
    return;
  }
  if (!reduce.matches) {
    cancelAnimationFrame(raf);
    setFill(1);
    setTimeout(() => animateFill(0, DRAIN), 450);
  }
  copy();
});

/* ---------- people on right now (real or nothing) ---------- */
type Status = { online: boolean; players?: { online?: number } };
function ago(ms: number) {
  const m = Math.round(ms / 60000);
  return m < 1 ? "" : m === 1 ? ", as of a minute ago" : `, as of ${m} minutes ago`;
}
async function players() {
  const key = "join-players";
  let s: Status | null = null;
  let at = Date.now();
  try {
    const c = JSON.parse(sessionStorage.getItem(key) || "null");
    if (c && Date.now() - c.at < 5 * 60_000) {
      s = c.s;
      at = c.at;
    }
  } catch {}
  if (!s) {
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 6000);
      const r = await fetch(`https://api.mcsrvstat.us/3/${address}`, { signal: ctl.signal });
      clearTimeout(t);
      if (!r.ok) return;
      const j = (await r.json()) as Status;
      s = { online: j.online, players: { online: j.players?.online } };
      sessionStorage.setItem(key, JSON.stringify({ at, s }));
    } catch {
      return;
    }
  }
  const n = s?.players?.online;
  if (!s?.online || typeof n !== "number") return; // say nothing rather than guess
  const when = ago(Date.now() - at);
  const who = n === 0 ? "Nobody's on" : n === 1 ? "1 person on" : `${n} people on`;
  liveText = when ? `${who}${when}.` : `${who} right now.`;
  if (!live.textContent) live.textContent = liveText;
}
players();

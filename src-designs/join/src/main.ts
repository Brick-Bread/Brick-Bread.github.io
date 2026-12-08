import "./style.css";
import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { CustomBounce } from "gsap/CustomBounce";

gsap.registerPlugin(CustomEase, CustomBounce);
CustomBounce.create("unfold", { strength: 0.2, squash: 0 });

declare global {
  interface Window {
    __joinReady?: boolean;
    webkitAudioContext?: typeof AudioContext;
  }
}
window.__joinReady = true;

const root = document.documentElement;
const HOLD = 0.6; // fill, linear
const SPRING = 0.3; // release, back.out(1.6)
const QUICK = 0.25; // toast slide, click fill

/* ---------------- preferences ---------------- */
const reduceMQ = matchMedia("(prefers-reduced-motion: reduce)");
const motionOn = () => root.dataset.motion === "on";
function applyMotion(pref: string) {
  root.dataset.pref = pref;
  root.dataset.motion = pref === "on" || (pref === "system" && !reduceMQ.matches) ? "on" : "off";
  document.querySelectorAll<HTMLButtonElement>("[data-set]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.set === pref)),
  );
}
document.querySelectorAll<HTMLButtonElement>("[data-set]").forEach((b) =>
  b.addEventListener("click", () => {
    const pref = b.dataset.set || "system";
    try {
      localStorage.setItem("join-motion", pref);
    } catch {}
    applyMotion(pref);
  }),
);
reduceMQ.addEventListener("change", () => applyMotion(root.dataset.pref || "system"));
applyMotion(root.dataset.pref || "system");

let soundOn = false;
try {
  soundOn = localStorage.getItem("join-sound") === "on";
} catch {}
function applySound() {
  document.querySelectorAll<HTMLButtonElement>("[data-sound]").forEach((b) =>
    b.setAttribute("aria-pressed", String((b.dataset.sound === "on") === soundOn)),
  );
}
document.querySelectorAll<HTMLButtonElement>("[data-sound]").forEach((b) =>
  b.addEventListener("click", () => {
    soundOn = b.dataset.sound === "on";
    try {
      localStorage.setItem("join-sound", soundOn ? "on" : "off");
    } catch {}
    applySound();
    if (soundOn) click(0.8);
  }),
);
applySound();

/* ---------------- sound: a synthesised switch click ---------------- */
let ctx: AudioContext | null = null;
function click(pitch = 1) {
  if (!soundOn) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx ??= new AC();
  const t = ctx.currentTime;
  // a short filtered noise transient
  const len = Math.floor(ctx.sampleRate * 0.018);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 3200 * pitch;
  bp.Q.value = 1.4;
  const ng = ctx.createGain();
  ng.gain.value = 0.5;
  noise.connect(bp).connect(ng).connect(ctx.destination);
  noise.start(t);
  // and a small body thunk
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(210 * pitch, t);
  osc.frequency.exponentialRampToValueAtTime(90, t + 0.05);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0.22, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
  osc.connect(og).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.07);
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
async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {}
    ta.remove();
    return ok;
  }
}

const address = document.querySelector<HTMLElement>(".chip-xl")?.dataset.copy ?? "";
async function copyFrom(chip: HTMLElement) {
  const value = chip.dataset.copy || "";
  const ok = await writeClipboard(value);
  click(1.25);
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(12);
  say(ok ? `Copied ${value}` : `Copy failed. Select it: ${value}`);
  if (ok && chip.classList.contains("chip-xl")) connect();
}

/* ---------------- the chip ---------------- */
function setupChip(chip: HTMLElement) {
  let fillTween: gsap.core.Tween | null = null;
  let held = false;
  let pressing = false;

  const press = (e: PointerEvent) => {
    if (e.button !== 0) return;
    pressing = true;
    held = false;
    click(0.8);
    if (!motionOn()) return;
    gsap.to(chip, { scale: 0.98, y: 1, duration: 0.08, ease: "power2.out", overwrite: "auto" });
    fillTween?.kill();
    fillTween = gsap.to(chip, {
      "--fill": 1,
      duration: HOLD * (1 - (parseFloat(getComputedStyle(chip).getPropertyValue("--fill")) || 0)),
      ease: "none",
      onComplete: () => {
        held = true;
        copyFrom(chip);
      },
    });
  };
  const release = () => {
    if (!pressing) return;
    pressing = false;
    if (!motionOn()) return;
    gsap.to(chip, { scale: 1, y: 0, duration: SPRING, ease: "back.out(1.6)", overwrite: "auto" });
    if (!held) {
      // let go early: the fill drains, unless the click handler finishes it
      fillTween?.kill();
      fillTween = gsap.to(chip, { "--fill": 0, duration: SPRING, ease: "power2.out", delay: 0.05 });
    } else {
      fillTween = gsap.to(chip, { "--fill": 0, duration: SPRING, ease: "power2.inOut", delay: 0.5 });
    }
  };
  chip.addEventListener("pointerdown", press);
  chip.addEventListener("pointerup", release);
  chip.addEventListener("pointercancel", release);
  chip.addEventListener("pointerleave", release);
  chip.addEventListener("contextmenu", (e) => e.preventDefault());

  // A click, Enter or Space copies at once; hold is only an enhancement.
  chip.addEventListener("click", () => {
    if (held) {
      held = false;
      return;
    }
    if (motionOn()) {
      fillTween?.kill();
      gsap.to(chip, { scale: 0.98, y: 1, duration: 0.08, yoyo: true, repeat: 1, ease: "power2.out", overwrite: "auto" });
      fillTween = gsap.to(chip, {
        "--fill": 1,
        duration: QUICK,
        ease: "none",
        onComplete: () => {
          fillTween = gsap.to(chip, { "--fill": 0, duration: SPRING, ease: "power2.inOut", delay: 0.4 });
        },
      });
    }
    copyFrom(chip);
  });
}
document.querySelectorAll<HTMLElement>(".chip").forEach(setupChip);

/* ---------------- connect + unfold ---------------- */
const conn = document.querySelector<HTMLElement>("[data-conn]")!;
const ticket = document.querySelector<HTMLElement>(".ticket")!;
let connected = false;
function connect() {
  if (connected) return;
  connected = true;
  conn.textContent = "Connecting…";
  const finish = () => {
    conn.textContent = "";
    if (motd.length) {
      const box = ticket.querySelector<HTMLElement>(".motd")!;
      box.querySelector("pre")!.textContent = motd.join("\n");
      box.hidden = false;
    }
    ticket.hidden = false;
    root.classList.add("connected");
    // the one bounce on the page: the ticket unfolds under the chip
    if (motionOn()) gsap.from(ticket, { height: 0, duration: HOLD, ease: "unfold", clearProps: "height" });
  };
  if (motionOn()) gsap.delayedCall(HOLD, finish);
  else finish();
}

/* ---------------- live status (never blocks, hidden on failure) ---------------- */
const pill = document.querySelector<HTMLElement>(".pill")!;
const pillText = document.querySelector<HTMLElement>(".pill-text")!;
type Status = { online: boolean; players?: { online: number }; motd?: { clean?: string[] } };
let motd: string[] = [];
async function status() {
  const key = "join-status";
  let s: Status | null = null;
  try {
    const c = JSON.parse(sessionStorage.getItem(key) || "null");
    if (c && Date.now() - c.t < 60_000) s = c.s;
  } catch {}
  if (!s) {
    try {
      const ctl = new AbortController();
      const to = setTimeout(() => ctl.abort(), 6000);
      const r = await fetch(`https://api.mcsrvstat.us/3/${encodeURIComponent(address)}`, { signal: ctl.signal });
      clearTimeout(to);
      if (!r.ok) return;
      s = (await r.json()) as Status;
      sessionStorage.setItem(
        key,
        JSON.stringify({ t: Date.now(), s: { online: s.online, players: { online: s.players?.online }, motd: { clean: s.motd?.clean } } }),
      );
    } catch {
      return;
    }
  }
  if (!s || typeof s.online !== "boolean") return;
  motd = (s.motd?.clean ?? []).map((l) => l.trim()).filter(Boolean).slice(0, 2);
  if (s.online) {
    const n = s.players?.online;
    pillText.textContent = typeof n === "number" ? `online · ${n} ${n === 1 ? "player" : "players"}` : "online";
  } else {
    pill.classList.add("offline");
    pillText.textContent = "offline right now";
  }
  pill.hidden = false;
  if (motionOn()) gsap.from(pill, { autoAlpha: 0, y: 6, duration: QUICK, ease: "expo.out" });
}

/* ---------------- first seconds ---------------- */
function intro() {
  if (!motionOn()) return;
  const chip = document.querySelector<HTMLElement>(".chip-xl")!;
  const tl = gsap.timeline();
  tl.from(".kicker", { autoAlpha: 0, y: 8, duration: QUICK, ease: "expo.out" })
    .from(chip, { autoAlpha: 0, scale: 0.94, y: 14, duration: SPRING, ease: "back.out(1.6)" }, 0.08)
    .from(".under > *, .intro > *", { autoAlpha: 0, y: 8, duration: QUICK, ease: "expo.out", stagger: 0.06 }, 0.3);
  // teach the gesture once: a ghost press that fills a third and lets go
  let touched = false;
  chip.addEventListener("pointerdown", () => (touched = true), { once: true });
  gsap.delayedCall(1.1, () => {
    if (touched) return;
    gsap
      .timeline()
      .to(chip, { scale: 0.98, y: 1, duration: 0.08, ease: "power2.out" })
      .to(chip, { "--fill": 0.34, duration: HOLD * 0.34, ease: "none" }, 0)
      .to(chip, { scale: 1, y: 0, duration: SPRING, ease: "back.out(1.6)" })
      .to(chip, { "--fill": 0, duration: SPRING, ease: "power2.out" }, "<");
  });
}

intro();
status();

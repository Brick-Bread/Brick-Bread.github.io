// Last Day Online: the intro replays the old server's last day as chat, then the acts open like blinds.
// Everything readable is already in the HTML; this only stages it.
import { gsap } from "gsap";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
gsap.registerPlugin(ScrambleTextPlugin);

const html = document.documentElement;
html.classList.add("armed");
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T | null;
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => Array.from(r.querySelectorAll(s)) as T[];
const store = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} };

const CPS = 30;         // system lines type at ~30 characters per second
const FADE = 0.2;       // player lines appear whole
const WIPE = 0.5;       // act and intro curtains
const WIPE_EASE = "power2.inOut";
const GLYPHS = "▖▗▘▝▚▞▙▟░";

/* ---------------- motion preference ---------------- */
const mq = matchMedia("(prefers-reduced-motion: reduce)");
let pref = (html.dataset.motionPref as "system" | "on" | "off") || "system";
const motionOn = () => (pref === "system" ? !mq.matches : pref === "on");
function applyMotion() {
  const on = motionOn();
  html.dataset.motion = on ? "on" : "off";
  html.dataset.motionPref = pref;
  replayBtn && (replayBtn.hidden = !on);
  if (!on) {
    endIntro(true);
    $$(".act").forEach(showAct);
  }
}
for (const r of $$<HTMLInputElement>(".motion input")) {
  r.checked = r.value === pref;
  r.addEventListener("change", () => { pref = r.value as typeof pref; store("ldo-motion", pref); applyMotion(); });
}
mq.addEventListener("change", applyMotion);

/* ---------------- the intro ---------------- */
const intro = $("#intro")!;
const chat = $(".intro__chat", intro)!;
const lost = $(".intro__lost", intro)!;
const title = $(".intro__title", intro)!;
const made = $(".intro__made", intro)!;
const nameEl = $(".intro__name", intro)!;
const yearEl = $(".intro__year", intro)!;
const replayBtn = $<HTMLButtonElement>("[data-replay]");
let tl: gsap.core.Timeline | null = null;
let ending = false;

function buildIntro() {
  tl?.kill();
  chat.innerHTML = "";
  gsap.set([lost, title], { autoAlpha: 0 });
  gsap.set(chat, { autoAlpha: 1 });
  gsap.set(intro, { "--m": "0%" });
  const t = gsap.timeline({ paused: true, onComplete: () => { store("ldo-intro", "seen"); } });

  // the same lines as the Act I transcript, staged on their own clock
  for (const src of $$(".log .log__l")) {
    const at = parseFloat(src.dataset.t || "0");
    const kind = src.classList.contains("log__l--sys") ? "sys" : src.classList.contains("log__l--event") ? "event" : "player";
    const who = $(".log__who", src)?.textContent ?? "";
    const text = $(".log__text", src)?.textContent ?? "";
    const li = document.createElement("li");
    li.className = kind;
    li.innerHTML = `${who ? `<span class="who"></span>` : ""}<span class="txt"></span>`;
    if (who) li.querySelector(".who")!.textContent = who;
    li.style.display = "none";
    chat.append(li);
    const txt = li.querySelector(".txt")!;
    if (kind === "sys" || kind === "event") {
      t.set(li, { display: "flex" }, at);
      t.to(txt, { duration: text.length / CPS, ease: "none", scrambleText: { text, chars: GLYPHS, speed: 1, revealDelay: 0 } }, at);
    } else {
      txt.textContent = text;
      t.set(li, { display: "flex" }, at);
      t.fromTo(li, { autoAlpha: 0 }, { autoAlpha: 1, duration: FADE, ease: "none" }, at);
    }
  }
  // the disconnect: chat gone, a beat of "connection lost", then black
  t.set(chat, { autoAlpha: 0 }, 4.3);
  t.set(lost, { autoAlpha: 1 }, 4.3);
  t.set(lost, { autoAlpha: 0 }, 4.65);
  // the answer
  t.set(title, { autoAlpha: 1 }, 4.85);
  t.fromTo(made, { autoAlpha: 0 }, { autoAlpha: 1, duration: FADE, ease: "none" }, 4.85);
  t.fromTo(nameEl, { autoAlpha: 0 }, { autoAlpha: 1, duration: FADE, ease: "none" }, 5.05);
  t.to(yearEl, { duration: 0.15, ease: "none", scrambleText: { text: yearEl.textContent || "", chars: "0123456789", speed: 1 } }, 5.05);
  // and the curtain: blinds open over 0.5 s
  t.add(() => leave(), 5.45);
  return t;
}

function leave(fast = false) {
  if (ending) return;
  ending = true;
  gsap.to(intro, {
    "--m": "100%", duration: fast ? WIPE * 0.8 : WIPE, ease: WIPE_EASE,
    onComplete: () => endIntro(),
  });
}
function endIntro(instant = false) {
  tl?.kill(); tl = null;
  gsap.killTweensOf(intro);
  const wasOn = html.classList.contains("intro-on");
  const hadFocus = intro.contains(document.activeElement);
  html.classList.remove("intro-on");
  ending = false;
  if (wasOn && (hadFocus || !instant)) $("#main")?.focus({ preventScroll: true });
}
function playIntro() {
  if (!motionOn()) return;
  scrollTo(0, 0);
  html.classList.add("intro-on");
  ending = false;
  tl = buildIntro();
  tl.play(0);
  $<HTMLButtonElement>("[data-skip]")?.focus({ preventScroll: true });
}

$("[data-skip]")!.addEventListener("click", () => {
  store("ldo-intro", "skip");
  tl?.pause();
  leave(true);
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && html.classList.contains("intro-on")) { store("ldo-intro", "skip"); tl?.pause(); leave(true); }
});
replayBtn?.addEventListener("click", playIntro);
if (replayBtn) replayBtn.hidden = !motionOn();

/* ---------------- acts open like blinds ---------------- */
function showAct(a: Element) {
  const el = a as HTMLElement;
  gsap.killTweensOf(el);
  el.classList.add("shown");
  el.style.removeProperty("--r");
}
const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    const el = e.target as HTMLElement;
    io.unobserve(el);
    if (!motionOn() || el.classList.contains("shown")) { showAct(el); continue; }
    gsap.fromTo(el, { "--r": "0%" }, { "--r": "100%", duration: WIPE, ease: WIPE_EASE, onComplete: () => showAct(el) });
  }
}, { rootMargin: "0px 0px -12% 0px" });

if (motionOn()) {
  $$(".act").forEach((a) => io.observe(a));
  if (html.classList.contains("intro-on")) {
    tl = buildIntro();
    // fonts first, so the first line doesn't reflow mid-type (never wait more than 400 ms)
    Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 400))]).then(() => tl?.play(0));
  }
} else {
  applyMotion();
}

/* ---------------- copy the address ---------------- */
const toast = $(".toast")!;
let toastT = 0;
const say = (m: string) => { toast.textContent = m; toast.classList.add("on"); clearTimeout(toastT); toastT = window.setTimeout(() => toast.classList.remove("on"), 2400); };
for (const b of $$<HTMLButtonElement>("[data-copy]")) {
  b.addEventListener("click", async () => {
    const text = b.dataset.copy!;
    try {
      try { await navigator.clipboard.writeText(text); }
      catch {
        const ta = Object.assign(document.createElement("textarea"), { value: text });
        ta.style.cssText = "position:fixed;opacity:0;top:0;left:0"; document.body.append(ta); ta.select();
        const ok = document.execCommand("copy"); ta.remove(); if (!ok) throw 0;
      }
      say(`[Server] ${text} copied. See you there.`);
    } catch { say(`Couldn't copy. The address is ${text}`); }
  });
}

/* ---------------- live status (public API, cached, never blocks) ---------------- */
(async () => {
  const el = $("[data-status]");
  const host = $<HTMLElement>("[data-copy]")?.dataset.copy;
  if (!el || !host) return;
  const ck = `ldo-status:${host}`;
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
  $("span", el)!.textContent = d.online ? (typeof n === "number" ? `Online now, ${n} playing` : "Online now") : "Offline right now";
  el.classList.toggle("is-up", d.online);
  el.hidden = false;
})();

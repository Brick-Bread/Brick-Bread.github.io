import "./style.css";
import { schemeCss, swatch, type Style } from "./scheme";
import { WALLS, shapePolygon, type Wall } from "./walls";
import { startScrollFallback } from "./scroll-fallback";

type Mode = "system" | "light" | "dark";
type State = { wall: string; seed: string; style: Style; mode: Mode; custom?: boolean };

const KEY = "bb-wallpaper-3";
const root = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const systemDark = matchMedia("(prefers-color-scheme: dark)");
const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => el.querySelector<T>(s)!;
const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => [...el.querySelectorAll<T>(s)];

const sheet = $<HTMLDialogElement>("#picker");
const schemeEl = $<HTMLStyleElement>("#scheme");
const art = $<HTMLButtonElement>(".art");
const artImg = $<HTMLImageElement>("img", art);
const swatchesEl = $(".swatches");
const colorInput = $<HTMLInputElement>(".any input");
const checkIcon = $(".segmented .i").outerHTML;

const wallById = (id: string) => WALLS.find((w) => w.id === id) ?? WALLS[0];

let state: State = { wall: WALLS[0].id, seed: WALLS[0].seeds[0], style: "tonal", mode: "dark" }; // dark suits the skin palette
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || "null");
  if (saved && typeof saved.seed === "string") state = { ...state, ...saved };
} catch {}

/* ---------- rendering the state ---------- */

function press(sel: string, attr: string, value: string) {
  for (const b of $$(sel)) b.setAttribute("aria-pressed", String(b.getAttribute(attr) === value));
}

function renderSwatches(w: Wall) {
  swatchesEl.innerHTML = w.seeds
    .map((seed, i) => {
      const [a, b, c] = swatch(seed, state.style);
      return `<button type="button" class="sw" data-seed="${seed}" aria-pressed="${!state.custom && seed === state.seed}" aria-label="Colour ${i + 1}" style="--a:${a};--b:${b};--c:${c}">${checkIcon}</button>`;
    })
    .join("");
}

let turn = 0;
function renderWall(w: Wall, animate: boolean) {
  art.style.setProperty("--shape", shapePolygon(w.shape));
  if (artImg.getAttribute("src")?.includes(w.file)) return;
  const next = new Image();
  next.srcset = `./w/${w.file}-520.webp 520w, ./w/${w.file}-1000.webp 1000w`;
  next.sizes = artImg.sizes;
  next.src = `./w/${w.file}-1000.webp`;
  const swap = () => {
    artImg.srcset = next.srcset;
    artImg.src = next.src;
    artImg.alt = w.alt;
    artImg.style.objectPosition = w.focus;
    art.classList.remove("swap");
  };
  if (!animate || reduce.matches) {
    swap();
    return;
  }
  turn += 1;
  art.style.rotate = `${turn * 45}deg`;
  artImg.style.rotate = `${-turn * 45}deg`;
  art.classList.add("swap");
  next.decode().then(swap, swap);
}

function apply(animate: boolean) {
  const w = wallById(state.wall);
  const css = schemeCss(state.seed, state.style);
  schemeEl.textContent = css;
  if (state.mode === "system") delete root.dataset.mode;
  else root.dataset.mode = state.mode;
  press(".wall", "data-wall", state.wall);
  press(".segmented [data-style]", "data-style", state.style);
  press(".segmented [data-mode]", "data-mode", state.mode);
  renderSwatches(w);
  renderWall(w, animate);
  colorInput.value = state.seed;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...state, css }));
  } catch {}
}

/** Re-theme with a circular reveal from where the change came from. */
function change(patch: Partial<State>, from?: { x: number; y: number }) {
  const run = () => {
    state = { ...state, ...patch };
    apply(true);
  };
  const vt = (document as Document & { startViewTransition?: (cb: () => void) => unknown }).startViewTransition;
  if (!vt || reduce.matches) return run();
  root.style.setProperty("--vx", `${from?.x ?? innerWidth / 2}px`);
  root.style.setProperty("--vy", `${from?.y ?? innerHeight / 2}px`);
  vt.call(document, run);
}

const centre = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

apply(false);

/* ---------- picker ---------- */

for (const b of $$("[data-open-picker]")) b.addEventListener("click", () => sheet.showModal());
sheet.addEventListener("click", (e) => {
  if (e.target === sheet) sheet.close(); // backdrop
});

sheet.addEventListener("click", (e) => {
  const t = (e.target as Element).closest<HTMLButtonElement>("button");
  if (!t) return;
  if (t.dataset.wall) {
    const w = wallById(t.dataset.wall);
    if (w.id !== state.wall || state.custom) change({ wall: w.id, seed: w.seeds[0], custom: false }, centre(t));
  } else if (t.dataset.seed) {
    change({ seed: t.dataset.seed, custom: false }, centre(t));
  } else if (t.dataset.style) {
    change({ style: t.dataset.style as Style }, centre(t));
  } else if (t.dataset.mode) {
    change({ mode: t.dataset.mode as Mode }, centre(t));
  }
});

// The colour input fires continuously while dragging; theme once per frame, no reveal.
let pending = 0;
colorInput.addEventListener("input", () => {
  cancelAnimationFrame(pending);
  pending = requestAnimationFrame(() => {
    state = { ...state, seed: colorInput.value, custom: true };
    apply(false);
  });
});

/* ---------- light / dark ---------- */

for (const b of $$(".mode")) {
  b.addEventListener("click", () => {
    const dark = state.mode === "dark" || (state.mode === "system" && systemDark.matches);
    change({ mode: dark ? "light" : "dark" }, centre(b));
  });
}

/* ---------- copy ---------- */

const snack = $(".snackbar");
let snackTimer = 0;
function toast(text: string) {
  snack.textContent = text;
  snack.classList.add("show");
  clearTimeout(snackTimer);
  snackTimer = window.setTimeout(() => {
    snack.classList.remove("show");
    window.setTimeout(() => (snack.textContent = ""), 300);
  }, 2600);
}
for (const b of $$<HTMLButtonElement>("[data-copy]")) {
  b.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy!);
      navigator.vibrate?.(12);
      toast(b.dataset.copied || "Copied");
      b.classList.add("copied");
      window.setTimeout(() => b.classList.remove("copied"), 1600);
    } catch {
      toast(`Couldn't copy. It's ${b.dataset.copy}`);
    }
  });
}

/* ---------- which section you're reading ---------- */

const sections = $$("main section[id]");
let navQueued = false;
function markCurrent() {
  navQueued = false;
  // The last section whose top has passed 40% of the way down the screen.
  const key = (s: HTMLElement) => s.dataset.nav ?? s.id;
  let current = key(sections[0]);
  for (const s of sections) if (s.getBoundingClientRect().top <= innerHeight * 0.4) current = key(s);
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) current = key(sections[sections.length - 1]);
  const sub = document.querySelector<HTMLElement>(".tb-sub");
  if (sub) {
    const label = current === "top" ? "he/they" : (document.querySelector(`.bar-nav a[href="#${current}"] .nav-label`)?.textContent ?? "");
    if (sub.textContent !== label) {
      sub.classList.remove("tb-swap");
      void sub.offsetWidth;
      sub.textContent = label;
      sub.classList.add("tb-swap");
    }
  }
  for (const a of $$<HTMLAnchorElement>(".nav-item")) {
    if (a.hash === `#${current}`) {
      if (!a.hasAttribute("aria-current")) a.setAttribute("aria-current", "location");
    } else a.removeAttribute("aria-current");
  }
}
addEventListener(
  "scroll",
  () => {
    if (!navQueued) {
      navQueued = true;
      requestAnimationFrame(markCurrent);
    }
  },
  { passive: true },
);
markCurrent();

/* ---------- players online, from a public status lookup ---------- */

async function players() {
  const tile = document.querySelector<HTMLElement>(".st-live");
  if (!tile) return;
  const KEY_P = "bb-players";
  type Seen = { n: number; at: number };
  let seen: Seen | null = null;
  try {
    const c = JSON.parse(sessionStorage.getItem(KEY_P) || "null");
    if (c && Date.now() - c.at < 5 * 60_000) seen = c;
  } catch {}
  if (!seen) {
    try {
      const res = await fetch("https://api.mcsrvstat.us/3/play.unstablemc.gg");
      const d = await res.json();
      if (!d.online || typeof d.players?.online !== "number") return;
      seen = { n: d.players.online, at: Date.now() };
      sessionStorage.setItem(KEY_P, JSON.stringify(seen));
    } catch {
      return; // the server or the lookup didn't answer; show nothing
    }
  }
  const mins = Math.round((Date.now() - seen.at) / 60_000);
  tile.querySelector("[data-live-n]")!.textContent = String(seen.n);
  tile.querySelector("[data-live-when]")!.textContent = mins < 1 ? "right now" : `${mins} minute${mins === 1 ? "" : "s"} ago`;
  tile.hidden = false;
}
players();

/* ---------- Discord members, live from the public invite ---------- */

async function discordCount() {
  const big = document.querySelector<HTMLElement>('[data-discord="members"]');
  const sub = document.querySelector<HTMLElement>('[data-discord="sub"]');
  if (!big || !sub) return;
  const KEY_D = "bb-discord";
  type Seen = { members: number; online: number; at: number };
  let seen: Seen | null = null;
  try {
    const c = JSON.parse(sessionStorage.getItem(KEY_D) || "null");
    if (c && Date.now() - c.at < 5 * 60_000) seen = c;
  } catch {}
  if (!seen) {
    try {
      const res = await fetch("https://discord.com/api/v10/invites/joinunstable?with_counts=true");
      if (!res.ok) return;
      const d = await res.json();
      if (typeof d.approximate_member_count !== "number") return;
      seen = { members: d.approximate_member_count, online: d.approximate_presence_count ?? 0, at: Date.now() };
      sessionStorage.setItem(KEY_D, JSON.stringify(seen));
    } catch {
      return; // keep the dated figure that's already on the page
    }
  }
  const mins = Math.round((Date.now() - seen.at) / 60_000);
  const when = mins < 1 ? "right now" : `${mins} minute${mins === 1 ? "" : "s"} ago`;
  big.textContent = seen.members.toLocaleString("en-GB");
  sub.textContent = `, ${seen.online.toLocaleString("en-GB")} online ${when}`;
}
discordCount();

/* ---------- Discord friend invite: use it while it's valid, else copy the username ---------- */

async function friendInvite() {
  const links = $$<HTMLAnchorElement>("[data-friend-invite]");
  if (!links.length) return;
  const code = new URL(links[0].href).pathname.slice(1);
  let ok: boolean | null = null;
  try {
    const c = JSON.parse(sessionStorage.getItem("bb-invite") || "null");
    if (c && c.code === code && Date.now() - c.at < 60 * 60_000) ok = c.ok;
  } catch {}
  if (ok === null) {
    try {
      const res = await fetch(`https://discord.com/api/v10/invites/${code}`);
      const d = res.ok ? await res.json() : null;
      ok = !!d && (!d.expires_at || Date.parse(d.expires_at) > Date.now());
      sessionStorage.setItem("bb-invite", JSON.stringify({ code, ok, at: Date.now() }));
    } catch {
      return; // couldn't check; leave the link as it is
    }
  }
  if (ok) return;
  for (const a of links) {
    const name = a.dataset.username || "";
    a.removeAttribute("href");
    a.setAttribute("role", "button");
    a.tabIndex = 0;
    const label = a.querySelector("[data-invite-label]");
    if (label) label.lastChild!.textContent = "Copy my username, then send a DM";
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(name);
        toast(`Copied ${name}. Add me on Discord and send a DM`);
      } catch {
        toast(`My Discord username is ${name}`);
      }
    };
    a.addEventListener("click", copy);
    a.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        copy();
      }
    });
  }
}

/* ---------- Notch drawing: closed until it scrolls into view, then it opens ---------- */

const pill = document.querySelector<HTMLElement>(".notch-demo .np-pill");
if (pill && !reduce.matches && "IntersectionObserver" in window) {
  pill.classList.remove("open");
  const io = new IntersectionObserver(
    (es) => {
      for (const e of es) {
        if (!e.isIntersecting) continue;
        window.setTimeout(() => pill.classList.add("open"), 500);
        io.disconnect();
      }
    },
    { threshold: 0.7 },
  );
  io.observe(pill.parentElement!);
  const demo = pill.closest(".notch-demo")!;
  // Hovering replays it: the pill closes, then opens again.
  let replay = 0;
  demo.addEventListener("pointerenter", () => {
    if (!pill.classList.contains("open")) return;
    pill.classList.remove("open");
    clearTimeout(replay);
    replay = window.setTimeout(() => pill.classList.add("open"), 800);
  });
}

/* ---------- scroll-driven animation where CSS can't do it (Firefox) ---------- */

if (!CSS.supports("animation-timeline: view()") && !reduce.matches) startScrollFallback();

/* ---------- paging: one wheel gesture, key or link = one page, with a custom glide ---------- */

const paged = matchMedia("(min-width: 900px) and (min-height: 640px)");
const pagesEl = () => $$("main > section");
const pageTops = () => pagesEl().map((s) => s.getBoundingClientRect().top + scrollY);
// Quick start, soft landing (an expo-out curve), so a page jump feels snappy but not abrupt.
const glideEase = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
let gliding = 0;
let glideEnd = 0;

function glideTo(top: number) {
  const from = scrollY;
  const dist = top - from;
  if (Math.abs(dist) < 1) return;
  if (reduce.matches) {
    scrollTo({ top, behavior: "instant" as ScrollBehavior });
    return;
  }
  cancelAnimationFrame(gliding);
  const html = document.documentElement;
  html.style.scrollSnapType = "none";
  html.style.scrollBehavior = "auto";
  const dur = Math.min(900, 520 + Math.abs(dist) * 0.12);
  const start = performance.now();
  glideEnd = start + dur;
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / dur);
    scrollTo({ top: from + dist * glideEase(t), behavior: "instant" as ScrollBehavior });
    if (t < 1) gliding = requestAnimationFrame(step);
    else {
      html.style.scrollSnapType = "";
      html.style.scrollBehavior = "";
    }
  };
  gliding = requestAnimationFrame(step);
}

function currentPage(tops: number[]) {
  let i = 0;
  tops.forEach((t, j) => {
    if (t <= scrollY + innerHeight / 2) i = j;
  });
  return i;
}

function goPage(dir: number) {
  const tops = pageTops();
  const i = currentPage(tops);
  const j = Math.min(tops.length - 1, Math.max(0, i + dir));
  if (j !== i) glideTo(tops[j]);
}

let lastWheel = 0;
addEventListener(
  "wheel",
  (e) => {
    const now = performance.now();
    const quietFor = now - lastWheel;
    lastWheel = now;
    if (!paged.matches || e.ctrlKey || sheet.open || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    const dir = Math.sign(e.deltaY);
    if (!dir) return;
    const pages = pagesEl();
    const tops = pageTops();
    const i = currentPage(tops);
    const top = tops[i];
    const bottom = top + pages[i].offsetHeight;
    // A page taller than the screen scrolls normally until you reach its edge.
    if (now > glideEnd) {
      if (dir > 0 && scrollY + innerHeight < bottom - 2) return;
      if (dir < 0 && scrollY > top + 2 && pages[i].offsetHeight > innerHeight + 2) return;
    }
    e.preventDefault();
    // One gesture, one page: ignore the rest of the gesture and any trackpad momentum.
    if (now < glideEnd + 80 || quietFor < 120) return;
    goPage(dir);
  },
  { passive: false },
);

addEventListener("keydown", (e) => {
  if (!paged.matches || sheet.open || e.altKey || e.ctrlKey || e.metaKey) return;
  const t = e.target as HTMLElement;
  if (t.closest("input, textarea, select, [contenteditable]")) return;
  const down = ["PageDown", "ArrowDown"].includes(e.key) || (e.key === " " && !e.shiftKey);
  const up = ["PageUp", "ArrowUp"].includes(e.key) || (e.key === " " && e.shiftKey);
  if (e.key === "Home" || e.key === "End") {
    e.preventDefault();
    const tops = pageTops();
    glideTo(e.key === "Home" ? tops[0] : tops[tops.length - 1]);
    return;
  }
  if (!down && !up) return;
  if (t.closest("button, a") && e.key === " ") return;
  e.preventDefault();
  if (performance.now() < glideEnd) return;
  goPage(down ? 1 : -1);
});

// Nav links and "Back to top" use the same glide.
document.addEventListener("click", (e) => {
  const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]:not(.skip)');
  if (!a || !paged.matches) return;
  const el = document.querySelector(a.hash === "#top" ? "#top" : a.hash);
  if (!el) return;
  e.preventDefault();
  const sec = el.closest("main > section") ?? el;
  glideTo((sec as HTMLElement).getBoundingClientRect().top + scrollY);
  history.replaceState(null, "", a.hash);
});

friendInvite();

/* ---------- touch: ripples, hide bars on scroll, swipe the sheet away, browser colour ---------- */

const RIPPLE = ".btn, .address, .icon-btn, .nav-item, .ct-card, .live-chip, .wall, .sw, .segmented button, .xt, .pj, .tool, .art";
document.addEventListener("pointerdown", (e) => {
  if (reduce.matches || e.button !== 0) return;
  const host = (e.target as Element).closest<HTMLElement>(RIPPLE);
  if (!host) return;
  const target = host.classList.contains("nav-item") ? host.querySelector<HTMLElement>(".pill") ?? host : host;
  const r = target.getBoundingClientRect();
  const size = Math.max(r.width, r.height) * 2.2;
  const dot = document.createElement("span");
  dot.className = "ripple";
  dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
  if (getComputedStyle(target).position === "static") target.classList.add("ripple-host");
  target.style.overflow = target.style.overflow || "hidden";
  target.appendChild(dot);
  dot.addEventListener("animationend", () => dot.remove());
});

// Phones: the top bar and bottom nav slide away while you scroll down, and come back on the way up.
const compact = matchMedia("(max-width: 899px)");
const topbar = document.querySelector<HTMLElement>(".topbar");
let lastY = scrollY;
let barsQueued = false;
addEventListener(
  "scroll",
  () => {
    if (barsQueued) return;
    barsQueued = true;
    requestAnimationFrame(() => {
      barsQueued = false;
      const y = scrollY;
      const dy = y - lastY;
      if (!compact.matches) {
        root.classList.remove("bars-hidden");
      } else if (y < 80 || innerHeight + y >= document.documentElement.scrollHeight - 8) {
        root.classList.remove("bars-hidden");
      } else if (dy > 6 && performance.now() > barsPinnedUntil) {
        root.classList.add("bars-hidden");
      } else if (dy < -6) {
        root.classList.remove("bars-hidden");
      }
      topbar?.classList.toggle("scrolled", y > 8);
      if (Math.abs(dy) > 6) lastY = y;
    });
  },
  { passive: true },
);
// Tapping the nav brings the bars back and keeps them while the page scrolls there.
let barsPinnedUntil = 0;
for (const a of $$(".bar-nav .nav-item"))
  a.addEventListener("click", () => {
    root.classList.remove("bars-hidden");
    barsPinnedUntil = performance.now() + 1200;
  });

// The picker sheet can be swiped down to close.
{
  let startY = 0;
  let dy = 0;
  let dragging = false;
  sheet.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    if (!(e.target as Element).closest(".handle, .sheet-head, .hint")) return;
    startY = e.clientY;
    dy = 0;
    dragging = true;
    try {
      sheet.setPointerCapture(e.pointerId);
    } catch {}
  });
  sheet.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    dy = Math.max(0, e.clientY - startY);
    if (dy > 4) {
      sheet.classList.add("dragging");
      sheet.style.translate = `0 ${dy}px`;
    }
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    sheet.classList.remove("dragging");
    sheet.style.translate = "";
    if (dy > 110) sheet.close();
  };
  sheet.addEventListener("pointerup", end);
  sheet.addEventListener("pointercancel", end);
}

// The browser's address bar takes the page colour (the static theme-color is the Discord embed accent).
function syncThemeColour() {
  const m = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!m) return;
  const c = getComputedStyle(root).getPropertyValue(compact.matches ? "--md-surface" : "--md-surface").trim();
  if (c) m.content = c;
}
syncThemeColour();
new MutationObserver(syncThemeColour).observe(schemeEl, { childList: true, characterData: true, subtree: true });
new MutationObserver(syncThemeColour).observe(root, { attributes: true, attributeFilter: ["data-mode"] });
systemDark.addEventListener("change", syncThemeColour);

/* ---------- About: the 3D skin turns its head and body toward the cursor ---------- */

const skin = document.querySelector<HTMLElement>(".sk-player");
if (skin) {
  const frame = skin.closest<HTMLElement>(".sk-frame")!;
  // Where the pointer is, relative to the model, as -1..1 (clamped); null = no pointer yet.
  let aim: { x: number; y: number } | null = null;
  let lastMove = 0;
  const cur = { yaw: -14, tilt: -6, hy: 0, hp: 0 };
  let raf = 0;
  let visible = false;

  const setPose = (t: number) => {
    let tx = 0;
    let ty = 0;
    if (aim && t - lastMove < 4000) {
      tx = aim.x;
      ty = aim.y;
    } else {
      // Nobody steering (phones, or the mouse left): look around on its own.
      tx = Math.sin(t / 2100) * 0.55;
      ty = Math.sin(t / 3300) * 0.25;
    }
    const target = { yaw: -14 + tx * 26, tilt: -6 + ty * 5, hy: tx * 24, hp: ty * 22 };
    const k = reduce.matches ? 1 : 0.09;
    for (const key of Object.keys(cur) as (keyof typeof cur)[]) cur[key] += (target[key] - cur[key]) * k;
    // Idle breathing, like the game's arm sway.
    const arm = reduce.matches ? 0 : Math.cos(t / 1300) * 2.5 + 2.5;
    const sway = reduce.matches ? 0 : Math.sin(t / 1700) * 3;
    const s = skin.style;
    s.setProperty("--yaw", `${cur.yaw.toFixed(2)}deg`);
    s.setProperty("--tilt", `${cur.tilt.toFixed(2)}deg`);
    s.setProperty("--hy", `${cur.hy.toFixed(2)}deg`);
    s.setProperty("--hp", `${cur.hp.toFixed(2)}deg`);
    s.setProperty("--arm", `${arm.toFixed(2)}deg`);
    s.setProperty("--sway", `${sway.toFixed(2)}deg`);
  };
  const loop = (t: number) => {
    setPose(t);
    raf = visible && !reduce.matches ? requestAnimationFrame(loop) : 0;
  };
  const start = () => {
    if (!raf && visible && !reduce.matches) raf = requestAnimationFrame(loop);
  };

  addEventListener(
    "pointermove",
    (e) => {
      if (!visible) return;
      const r = frame.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height * 0.3; // roughly the eyes
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      aim = { x: clamp((e.clientX - cx) / (innerWidth * 0.45)), y: clamp((cy - e.clientY) / (innerHeight * 0.45)) };
      lastMove = performance.now();
      if (reduce.matches) setPose(lastMove);
    },
    { passive: true },
  );

  new IntersectionObserver((es) => {
    visible = es.some((e) => e.isIntersecting);
    start();
  }).observe(frame);
}

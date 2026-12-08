import "@fontsource-variable/big-shoulders-stencil/wght.css";
import "@fontsource-variable/archivo/wdth.css";
import "./style.css";
import { bus, type BoxInfo } from "./bus";

const html = document.documentElement;
const boxes = Array.from(document.querySelectorAll<HTMLDetailsElement>("details.box"));
const ends = Array.from(document.querySelectorAll<HTMLButtonElement>(".end"));
const toast = document.getElementById("toast")!;
const prefersReduce = matchMedia("(prefers-reduced-motion: reduce)");
const small = matchMedia("(max-width: 900px)");

const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

// ---------- container metadata for the scene ----------
bus.boxes = boxes.map<BoxInfo>((d) => ({
  id: d.id,
  label: d.dataset.label || "",
  sub: d.dataset.sub || "",
  code: d.dataset.code || "",
  color: (d.dataset.color as BoxInfo["color"]) || "orange",
  marks: JSON.parse(d.dataset.marks || "[]"),
  live: d.hasAttribute("data-live-box"),
}));

// ---------- motion ----------
function readMotion() {
  const m = store.get("cy-motion") || "system";
  html.dataset.motion = m;
  bus.reduce = m === "off" || (m === "system" && prefersReduce.matches);
  html.classList.toggle("still", bus.reduce);
  setPressed("motion", m);
  bus.emit("motion");
}
function setPressed(ctl: string, v: string) {
  document.querySelectorAll<HTMLButtonElement>(`[data-ctl="${ctl}"] button`).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
}
document.querySelectorAll<HTMLButtonElement>('[data-ctl="motion"] button').forEach((b) =>
  b.addEventListener("click", () => { store.set("cy-motion", b.dataset.v!); readMotion(); }),
);
prefersReduce.addEventListener("change", readMotion);
readMotion();

// ---------- selection: details <-> yard ----------
let current: string | null = null;
function sync() {
  const open = boxes.find((b) => b.open);
  const id = open ? open.id : null;
  ends.forEach((e) => {
    const on = e.dataset.for === id;
    e.classList.toggle("open", on);
    e.setAttribute("aria-expanded", String(on));
  });
  if (id !== current) {
    current = id;
    bus.select(id);
  }
}
boxes.forEach((b) => b.addEventListener("toggle", () => queueMicrotask(sync)));

function openBox(id: string | null, reveal = true) {
  const el = id ? (document.getElementById(id) as HTMLDetailsElement | null) : null;
  if (!el) { boxes.forEach((b) => (b.open = false)); sync(); return; }
  el.open = true;
  sync();
  if (reveal) {
    const r = el.getBoundingClientRect();
    const out = r.top < 70 || r.top > innerHeight - 120;
    if (out) el.scrollIntoView({ block: small.matches ? "nearest" : "center", behavior: bus.reduce ? "auto" : "smooth" });
  }
}
bus.openFromScene = (id) => openBox(id);

ends.forEach((e) =>
  e.addEventListener("click", () => {
    const d = document.getElementById(e.dataset.for!) as HTMLDetailsElement;
    d.open = !d.open;
    sync();
    if (d.open && !small.matches) openBox(d.id);
  }),
);

// ---------- copy address ----------
let tt = 0;
document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((btn) =>
  btn.addEventListener("click", async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(btn.dataset.copy!); ok = true; } catch { /* no clipboard */ }
    toast.textContent = ok ? `Copied ${btn.dataset.copy}` : `Address: ${btn.dataset.copy}`;
    toast.classList.add("on");
    clearTimeout(tt);
    tt = window.setTimeout(() => toast.classList.remove("on"), 2200);
  }),
);

// ---------- live status (public API, optional, never blocks) ----------
const liveEl = document.querySelector<HTMLElement>("[data-live]");
const addr = document.querySelector<HTMLElement>("[data-copy]")?.dataset.copy;
if (liveEl && addr) {
  const key = "cy-status";
  const show = (s: { online: boolean; players?: number }) => {
    liveEl.hidden = false;
    liveEl.classList.toggle("off", !s.online);
    liveEl.textContent = s.online ? `Online now${typeof s.players === "number" ? ` · ${s.players} playing` : ""}` : "Offline right now";
    bus.live = s.online;
    bus.emit("live");
  };
  try {
    const c = JSON.parse(sessionStorage.getItem(key) || "null");
    if (c && Date.now() - c.t < 60_000) show(c.s);
  } catch { /* ignore */ }
  const ctl = new AbortController();
  setTimeout(() => ctl.abort(), 6000);
  fetch(`https://api.mcsrvstat.us/3/${addr}`, { signal: ctl.signal })
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then((j) => {
      const s = { online: !!j.online, players: j.players?.online };
      show(s);
      try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), s })); } catch { /* ignore */ }
    })
    .catch(() => { /* stays hidden */ });
}

// ---------- 3D layer: loaded after content, only where it makes sense ----------
function webgl() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch { return false; }
}
const canGL = webgl();
const saveData = (navigator as any).connection?.saveData === true;
let unmount: null | (() => void) = null;
let loading = false;

function want3D() {
  const s = store.get("cy-3d");
  if (!canGL) return false;
  if (s) return s === "on";
  return !small.matches && !saveData;
}
const hint = document.getElementById("hint")!;
async function apply3D() {
  const on = want3D();
  if (!on) hint.textContent = "Pick a container to open its doors.";
  setPressed("three", on ? "on" : "off");
  const threeCtl = document.querySelector<HTMLElement>('[data-ctl="three"]')!;
  if (!canGL) threeCtl.hidden = true;
  if (on && !unmount && !loading) {
    loading = true;
    const { mount } = await import("./scene/mount");
    unmount = mount(document.getElementById("stage")!);
    loading = false;
    html.classList.add("three");
    hint.textContent = "Pick a container. The crane brings it to the bay.";
  } else if (!on && unmount) {
    html.classList.remove("three");
    unmount();
    unmount = null;
  }
}
document.querySelectorAll<HTMLButtonElement>('[data-ctl="three"] button').forEach((b) =>
  b.addEventListener("click", () => { store.set("cy-3d", b.dataset.v!); apply3D(); }),
);
small.addEventListener("change", () => { if (!store.get("cy-3d")) apply3D(); });

const idle = (cb: () => void) => ("requestIdleCallback" in window ? (window as any).requestIdleCallback(cb, { timeout: 1200 }) : setTimeout(cb, 300));
if (document.readyState === "complete") idle(apply3D);
else addEventListener("load", () => idle(apply3D), { once: true });

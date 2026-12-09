import "@fontsource-variable/big-shoulders-stencil/wght.css";
import "@fontsource-variable/archivo/wdth.css";
import "./style.css";
import { bus, type BoxInfo } from "./bus";

const sections = Array.from(document.querySelectorAll<HTMLElement>(".dock .c"));
const links = Array.from(document.querySelectorAll<SVGAElement>(".plan a.box"));
const dock = document.getElementById("dock")!;
const frame = document.getElementById("frame")!;
const craneBtn = document.getElementById("crane") as HTMLButtonElement;
const still = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 900px)");

bus.boxes = sections
  .filter((s) => s.dataset.box !== "gate")
  .map<BoxInfo>((s) => {
    const roof = document.querySelector<SVGRectElement>(`.plan--land a[data-box="${s.dataset.box}"] .roof`)!;
    return {
      id: s.dataset.box!,
      label: s.querySelector("h2")!.textContent!.trim(),
      color: roof.getAttribute("fill") || "#7e8489",
      long: Number(roof.getAttribute("width")) > 300,
      x: Number(roof.getAttribute("x")) + Number(roof.getAttribute("width")) / 2,
      y: Number(roof.getAttribute("y")) + Number(roof.getAttribute("height")) / 2,
    };
  });

function select(id: string, opts: { focus?: boolean; scroll?: boolean } = {}) {
  const target = sections.find((s) => s.dataset.box === id) || sections[0];
  sections.forEach((s) => s.classList.toggle("open", s === target));
  links.forEach((a) => a.setAttribute("aria-current", String(a.dataset.box === target.dataset.box)));
  bus.select(target.dataset.box === "gate" ? null : target.dataset.box!);
  if (opts.scroll && narrow.matches) dock.scrollIntoView({ behavior: still.matches ? "auto" : "smooth", block: "start" });
  if (opts.focus) target.querySelector<HTMLElement>("h2")?.setAttribute("tabindex", "-1"), target.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
}

document.querySelectorAll<SVGAElement>(".plan a").forEach((a) =>
  a.addEventListener("click", (e) => {
    e.preventDefault();
    const id = (a.getAttribute("href") || "").replace("#c-", "");
    history.replaceState(null, "", `#c-${id}`);
    select(id, { focus: true, scroll: true });
  }),
);
bus.pick = (id) => { history.replaceState(null, "", `#c-${id}`); select(id, { scroll: true }); };
addEventListener("hashchange", () => select(location.hash.replace("#c-", "")));
select(location.hash.startsWith("#c-") ? location.hash.slice(3) : "me");

// ---------- the lamp on Network: real or absent ----------
const lampEls = Array.from(document.querySelectorAll<SVGCircleElement>('[data-lamp="network"]'));
const live = document.querySelector<HTMLElement>("[data-live]");
const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? "just now" : m === 1 ? "a minute ago" : `${m} minutes ago`;
};
function showStatus(s: { online: boolean; players?: number; t: number }) {
  lampEls.forEach((l) => { l.classList.toggle("on", s.online); l.classList.toggle("off", !s.online); });
  if (!live) return;
  live.hidden = false;
  live.textContent = s.online
    ? `Up when this page checked ${ago(s.t)}${typeof s.players === "number" ? `, with ${s.players} ${s.players === 1 ? "person" : "people"} on` : ""}.`
    : `It didn't answer when this page checked ${ago(s.t)}.`;
}
(async () => {
  const key = "cy-status-v2";
  try {
    const c = JSON.parse(sessionStorage.getItem(key) || "null");
    if (c && Date.now() - c.t < 120_000) return showStatus(c);
  } catch { /* ignore */ }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch("https://api.mcsrvstat.us/3/play.unstablemc.gg", { signal: ctl.signal });
    if (!r.ok) return;
    const j = await r.json();
    const s = { online: !!j.online, players: j.players?.online, t: Date.now() };
    showStatus(s);
    sessionStorage.setItem(key, JSON.stringify(s));
  } catch { /* no reading, no lamp */ } finally { clearTimeout(timer); }
})();

// ---------- the crane, only when asked ----------
function canGL() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}
let unmount: null | (() => void) = null;
if (canGL()) craneBtn.hidden = false;
craneBtn.addEventListener("click", async () => {
  if (unmount) {
    unmount();
    unmount = null;
    frame.classList.remove("crane-on");
    craneBtn.textContent = "Watch the crane";
    return;
  }
  craneBtn.disabled = true;
  bus.reduce = still.matches;
  const { mount } = await import("./scene/mount");
  frame.classList.add("crane-on");
  unmount = mount(document.getElementById("stage")!);
  craneBtn.disabled = false;
  craneBtn.textContent = "Back to the plan";
});

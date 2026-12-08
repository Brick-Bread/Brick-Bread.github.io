// Proxy shell: motion setting, the 0.6 s handshake before a transfer, view-transition types,
// the /server command line, copy chips and the live status line. No animation library.

const root = document.documentElement;
const BASE = import.meta.env.BASE_URL.replace(/\/?$/, "/");
const SERVERS = ["hub", "about", "projects", "experience", "skills", "contact"];
const STEP = 150; // ms, one dot
const SHAKE = STEP * 4; // the handshake

/* ── motion ─────────────────────────────────────────── */
type Motion = "system" | "on" | "off";
const mq = matchMedia("(prefers-reduced-motion: reduce)");
const getMotion = (): Motion => (root.dataset.motion as Motion) || "system";
const motionOn = () => {
  const m = getMotion();
  return m === "on" || (m === "system" && !mq.matches);
};
function setMotion(m: Motion) {
  root.dataset.motion = m;
  try { localStorage.setItem("proxy-motion", m); } catch {}
  document.querySelectorAll<HTMLButtonElement>("[data-motion-set]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.motionSet === m));
  });
}
setMotion(getMotion());
document.querySelectorAll<HTMLButtonElement>("[data-motion-set]").forEach((b) =>
  b.addEventListener("click", () => setMotion(b.dataset.motionSet as Motion)),
);

/* ── where a URL points ─────────────────────────────── */
function slugOf(url: string | URL): string | null {
  const u = new URL(url, location.href);
  if (u.origin !== location.origin || !u.pathname.startsWith(BASE)) return null;
  const rest = u.pathname.slice(BASE.length).replace(/\/(index\.html)?$/, "");
  if (rest === "" || rest === "index.html") return "hub";
  return SERVERS.includes(rest) ? rest : null;
}
const here = root.dataset.page || "hub";

/* ── view-transition types: going "back" to the hub reverses the slide ── */
function typeFor(from: string | null, to: string | null) {
  if (to === "hub") return "to-hub";
  if (from === "hub") return "from-hub";
  const a = SERVERS.indexOf(from || ""), b = SERVERS.indexOf(to || "");
  return b < a ? "to-hub" : "from-hub";
}
addEventListener("pageswap", (e: any) => {
  if (!e.viewTransition) return;
  if (!motionOn()) return e.viewTransition.skipTransition();
  const to = e.activation?.entry?.url ? slugOf(e.activation.entry.url) : null;
  e.viewTransition.types.add(typeFor(here, to));
});
addEventListener("pagereveal", (e: any) => {
  if (!e.viewTransition) return;
  if (!motionOn()) return e.viewTransition.skipTransition();
  const nav = (window as any).navigation;
  const fromUrl = nav?.activation?.from?.url;
  e.viewTransition.types.add(typeFor(fromUrl ? slugOf(fromUrl) : null, here));
});

// the status dot pings once the page is shown (also after a transfer)
requestAnimationFrame(() => root.classList.add("is-revealed"));

/* ── the handshake ──────────────────────────────────── */
let transferring = false;
const conn = document.querySelector<HTMLElement>("[data-conn]");

function transfer(url: string, trigger?: Element | null) {
  const to = slugOf(url);
  if (!to || transferring) return false;
  if (to === here) { location.href = url; return true; }
  if (!motionOn()) { location.href = url; return true; }
  transferring = true;
  root.classList.add("is-transferring");
  if (conn) conn.innerHTML = `transferring to <b>${to}</b>`;
  const row = trigger?.closest("[data-row]");
  row?.classList.add("is-connecting");
  setTimeout(() => { location.href = url; }, SHAKE);
  return true;
}

document.addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
  if (!a || a.target || a.hasAttribute("download")) return;
  if (!slugOf(a.href) || a.hash) return;
  e.preventDefault();
  transfer(a.href, a);
});

// coming back through bfcache: clear the half-finished handshake
addEventListener("pageshow", (e) => {
  if (!e.persisted) return;
  transferring = false;
  root.classList.remove("is-transferring");
  document.querySelectorAll(".is-connecting").forEach((n) => n.classList.remove("is-connecting"));
  if (conn) conn.innerHTML = `connected to <b>${here}</b>`;
});

/* ── hub: show the header wordmark once the big name has scrolled away ── */
const heroName = document.querySelector("[data-hero-name]");
if (heroName) {
  new IntersectionObserver(([en]) => root.classList.toggle("past-hero", !en.isIntersecting), {
    rootMargin: "-64px 0px 0px 0px",
  }).observe(heroName);
}
try { sessionStorage.setItem("proxy-booted", "1"); } catch {}

/* ── copy chips ─────────────────────────────────────── */
document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((btn) => {
  const label = btn.querySelector<HTMLElement>("[data-copy-label]");
  let t = 0;
  btn.addEventListener("click", async () => {
    const text = btn.dataset.copy || "";
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch {
      const ta = Object.assign(document.createElement("textarea"), { value: text });
      document.body.append(ta); ta.select();
      try { ok = document.execCommand("copy"); } catch {}
      ta.remove();
    }
    btn.classList.toggle("is-copied", ok);
    if (label) label.textContent = ok ? "copied" : "select it";
    clearTimeout(t);
    t = window.setTimeout(() => { btn.classList.remove("is-copied"); if (label) label.textContent = "copy"; }, 1800);
  });
});

/* ── live status of the real network (public API, cached, never blocking) ── */
const statusEls = document.querySelectorAll<HTMLElement>("[data-status]");
if (statusEls.length) {
  const KEY = "proxy-status-v1", TTL = 60_000;
  type S = { online: boolean; now?: number; max?: number; at: number };
  const show = (s: S) => statusEls.forEach((el) => {
    const t = el.querySelector("[data-status-text]")!;
    el.classList.toggle("is-offline", !s.online);
    t.textContent = s.online
      ? `online now${typeof s.now === "number" ? ` · ${s.now} ${s.now === 1 ? "player" : "players"}` : ""} · live from mcsrvstat.us`
      : "offline right now · live from mcsrvstat.us";
    el.hidden = false;
  });
  let cached: S | null = null;
  try { cached = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch {}
  if (cached && Date.now() - cached.at < TTL) show(cached);
  else {
    const ctl = new AbortController();
    setTimeout(() => ctl.abort(), 6000);
    fetch("https://api.mcsrvstat.us/3/play.unstablemc.gg", { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (typeof d?.online !== "boolean") return;
        const s: S = { online: d.online, now: d.players?.online, max: d.players?.max, at: Date.now() };
        try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch {}
        show(s);
      })
      .catch(() => { /* stays hidden */ });
  }
}

/* ── the /server command line ───────────────────────── */
const form = document.querySelector<HTMLFormElement>("[data-cmd]")!;
const input = form.querySelector("input")!;
const suggest = form.querySelector<HTMLElement>("[data-suggest]")!;
const msg = form.querySelector<HTMLElement>("[data-cmd-msg]")!;
let lastFocus: Element | null = null;

function parse(v: string) {
  const s = v.trim().toLowerCase().replace(/^\//, "");
  if (["hub", "lobby", "l"].includes(s)) return { cmd: "server", arg: "hub" };
  const [cmd, arg = ""] = s.split(/\s+/);
  return { cmd, arg };
}
function matches(v: string) {
  const { cmd, arg } = parse(v);
  const q = cmd === "server" ? arg : "server".startsWith(cmd) ? "" : cmd;
  return SERVERS.filter((s) => s.startsWith(q));
}
function renderSuggest() {
  const list = matches(input.value);
  suggest.innerHTML = "";
  list.forEach((s, i) => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = `/server ${s}`;
    b.setAttribute("role", "option");
    b.setAttribute("aria-selected", String(i === 0 && input.value.length > 1));
    b.addEventListener("click", () => go(s));
    li.append(b);
    suggest.append(li);
  });
}
function openCmd(prefill = "/") {
  lastFocus = document.activeElement;
  form.hidden = false;
  input.value = prefill;
  msg.textContent = "";
  renderSuggest();
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
}
function closeCmd() {
  form.hidden = true;
  (lastFocus as HTMLElement | null)?.focus?.();
}
function go(slug: string) {
  if (slug === here) { msg.textContent = `You are already connected to ${slug}.`; return; }
  msg.textContent = `Connecting to ${slug}…`;
  transfer(slug === "hub" ? BASE : `${BASE}${slug}/`);
}
input.addEventListener("input", renderSuggest);
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const { cmd, arg } = parse(input.value);
  if (cmd === "server" && SERVERS.includes(arg)) return go(arg);
  if (SERVERS.includes(cmd)) return go(cmd);
  const m = matches(input.value);
  if (input.value.trim().length > 1 && m.length === 1) return go(m[0]);
  msg.textContent = `Unknown server. Try ${SERVERS.map((s) => "/server " + s).slice(0, 3).join(", ")}…`;
});
input.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { e.preventDefault(); closeCmd(); }
  if (e.key === "Tab") {
    const m = matches(input.value);
    if (m.length && input.value.trim().length > 1) { e.preventDefault(); input.value = `/server ${m[0]}`; renderSuggest(); }
  }
});
form.addEventListener("focusout", (e) => {
  if (!form.contains(e.relatedTarget as Node)) setTimeout(() => { if (!form.contains(document.activeElement)) form.hidden = true; }, 0);
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target as HTMLElement;
  if (t?.closest?.("input, textarea, select, [contenteditable]")) return;
  e.preventDefault();
  openCmd("/");
});

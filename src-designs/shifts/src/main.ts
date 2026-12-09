import { at } from "./light.mjs";

const root = document.documentElement;
const table = document.querySelector<HTMLOListElement>("[data-table]")!;
const intro = document.getElementById("intro")!;
const rows = () => Array.from(table.children) as HTMLLIElement[];
const rowFor = (h: number) => table.querySelector<HTMLLIElement>(`.hour[data-h="${h}"]`)!;
const pad = (n: number) => String(n).padStart(2, "0");
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

const q = new URLSearchParams(location.search).get("shift");
let stoppedAt: number | null = q === "day" ? 13 : q === "night" ? 1 : null;

function paintGround(min: number) {
  const l = at(min);
  const s = root.style;
  s.setProperty("--bg", l.bg); s.setProperty("--ink", l.ink); s.setProperty("--soft", l.soft);
  s.setProperty("--rule", l.rule); s.setProperty("--mark", l.mark);
}

/* A row is "empty" when nothing is booked at that hour. */
function setFilled(li: HTMLLIElement) {
  const filled = !!li.querySelector(".block, .intro");
  li.classList.toggle("empty", !filled);
  const when = li.querySelector(".when")!;
  const want = filled ? "H2" : "P";
  if (when.tagName !== want) {
    const el = document.createElement(want.toLowerCase());
    el.className = "when";
    el.innerHTML = when.innerHTML;
    when.replaceWith(el);
  }
}

/* The maintenance happened at 20:00 UK on Friday 30 October 2026 (GMT that day). */
(function placeMaintenance() {
  const block = document.getElementById("maintenance");
  if (!block) return;
  const t = new Date(Date.UTC(2026, 9, 30, 20, 0));
  const h = t.getHours();
  const label = block.querySelector("[data-maint-time]");
  if (label && (h !== 20 || t.getMinutes() !== 0)) label.textContent = `20:00 UK time, ${pad(h)}:${pad(t.getMinutes())} where you are`;
  const from = block.closest<HTMLLIElement>(".hour")!;
  const to = rowFor(h);
  if (to !== from) {
    to.querySelector("[data-what]")!.append(block);
    setFilled(from); setFilled(to);
  }
})();

/* Lay the day out starting at hour h, so the hour before it comes last. */
let nowline: HTMLDivElement | null = null;
function layout(h: number) {
  const ordered = Array.from({ length: 24 }, (_, i) => rowFor((h + i) % 24));
  ordered.forEach((li) => table.append(li));
  rows().forEach((li) => li.classList.remove("is-now"));
  const cur = rowFor(h);
  cur.classList.add("is-now");
  const prev = intro.closest<HTMLLIElement>(".hour");
  cur.querySelector("[data-what]")!.prepend(intro);
  if (prev && prev !== cur) setFilled(prev);
  setFilled(cur);
  placeLine();
}

function placeLine() {
  nowline?.remove();
  nowline = null;
  if (stoppedAt !== null) return;
  const m = nowMin();
  const cur = rowFor(Math.floor(m / 60));
  nowline = document.createElement("div");
  nowline.className = "nowline";
  nowline.setAttribute("aria-hidden", "true");
  nowline.innerHTML = `<span>${pad(Math.floor(m / 60))}:${pad(m % 60)}</span>`;
  nowline.style.top = `${((m % 60) / 60) * 100}%`;
  cur.append(nowline);
}

function follow() {
  const m = nowMin();
  paintGround(m);
  const h = Math.floor(m / 60);
  if (!rowFor(h).classList.contains("is-now")) {
    // A new hour. Re-order only if the reader is still at the top.
    if (scrollY < 240) layout(h);
    else { rows().forEach((li) => li.classList.remove("is-now")); rowFor(h).classList.add("is-now"); }
  }
  placeLine();
}

/* ---------- Stop the clock ---------- */
const clock = document.querySelector<HTMLElement>("[data-clock]")!;
const stopBtn = document.querySelector<HTMLButtonElement>("[data-stop]")!;
const startBtn = document.querySelector<HTMLButtonElement>("[data-start]")!;
const pick = document.querySelector<HTMLElement>("[data-pick]")!;
const select = document.querySelector<HTMLSelectElement>("[data-hour]")!;
clock.hidden = false;

function showControls() {
  const stopped = stoppedAt !== null;
  stopBtn.hidden = stopped;
  pick.hidden = !stopped;
  startBtn.hidden = !stopped;
  if (stopped) select.value = String(stoppedAt);
}
function stopAt(h: number) {
  stoppedAt = h;
  paintGround(h * 60 + 30);
  layout(h);
  showControls();
}
stopBtn.addEventListener("click", () => { stopAt(Math.floor(nowMin() / 60)); select.focus(); });
select.addEventListener("change", () => stopAt(+select.value));
startBtn.addEventListener("click", () => {
  stoppedAt = null;
  if (q) history.replaceState(null, "", location.pathname);
  layout(Math.floor(nowMin() / 60));
  paintGround(nowMin());
  showControls();
  stopBtn.focus();
});

/* ---------- start ---------- */
if (stoppedAt !== null) stopAt(stoppedAt);
else { layout(Math.floor(nowMin() / 60)); paintGround(nowMin()); }
showControls();
setInterval(() => { if (stoppedAt === null) follow(); }, 30_000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && stoppedAt === null) follow(); });
addEventListener("resize", () => placeLine());

/* ---------- who's playing this hour (real or nothing) ---------- */
(async () => {
  const el = document.querySelector<HTMLElement>("[data-live]")!;
  const KEY = "shifts-players";
  let d: { online?: boolean; players?: { online?: number } } | null = null;
  let checked = Date.now();
  try {
    const c = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (c && Date.now() - c.t < 5 * 60_000) { d = c.d; checked = c.t; }
  } catch {}
  if (!d) {
    try {
      const ctl = new AbortController();
      setTimeout(() => ctl.abort(), 6000);
      const r = await fetch("https://api.mcsrvstat.us/3/play.unstablemc.gg", { signal: ctl.signal });
      if (r.ok) d = await r.json();
      if (d) try { sessionStorage.setItem(KEY, JSON.stringify({ t: checked, d })); } catch {}
    } catch {}
  }
  const t = new Date(checked);
  const at = `${pad(t.getHours())}:${pad(t.getMinutes())}`;
  if (!d || !d.online) { el.textContent = `At ${at} I asked the server who was playing, and it didn't answer.`; el.hidden = false; return; }
  const n = d.players?.online;
  if (typeof n !== "number") return;
  el.textContent = n === 0 ? `Nobody was playing on UnstableMC at ${at}.` : `At ${at}, ${n} ${n === 1 ? "person was" : "people were"} playing on UnstableMC.`;
  el.hidden = false;
})();

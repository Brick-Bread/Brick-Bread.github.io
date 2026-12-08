// Page-level bits outside the Svelte island: motion setting, copy buttons, live status.
const root = document.documentElement;
type Motion = "system" | "on" | "off";
function setMotion(m: Motion) {
  root.dataset.motion = m;
  try { localStorage.setItem("fr-motion", m); } catch {}
  document.querySelectorAll<HTMLButtonElement>("[data-motion-set]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.motionSet === m)));
}
setMotion((root.dataset.motion as Motion) || "system");
document.querySelectorAll<HTMLButtonElement>("[data-motion-set]").forEach((b) =>
  b.addEventListener("click", () => setMotion(b.dataset.motionSet as Motion)));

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

// Live status from the public mcsrvstat API: cached, never blocking, hidden on failure.
const statusEl = document.querySelector<HTMLElement>("[data-status]");
if (statusEl) {
  const KEY = "fr-status-v1";
  const show = (s: { online: boolean; now?: number }) => {
    statusEl.querySelector("[data-status-text]")!.textContent = s.online
      ? `Online now${typeof s.now === "number" ? `, ${s.now} ${s.now === 1 ? "player" : "players"}` : ""} (live, mcsrvstat.us)`
      : "Offline right now (live, mcsrvstat.us)";
    statusEl.classList.toggle("is-off", !s.online);
    statusEl.hidden = false;
  };
  let c: any = null;
  try { c = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch {}
  if (c && Date.now() - c.at < 60_000) show(c);
  else {
    const ctl = new AbortController();
    setTimeout(() => ctl.abort(), 6000);
    fetch("https://api.mcsrvstat.us/3/play.unstablemc.gg", { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (typeof d?.online !== "boolean") return;
        const s = { online: d.online, now: d.players?.online, at: Date.now() };
        try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch {}
        show(s);
      })
      .catch(() => {});
  }
}

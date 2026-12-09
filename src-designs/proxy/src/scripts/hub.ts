// Hub: the real server's status line, and the server-list clip (plays only when motion is welcome and it's on screen).

const el = document.querySelector<HTMLElement>("[data-status]");
if (el) {
  const KEY = "proxy-status-v2";
  type S = { online: boolean; players?: number; motd?: string; at: number };
  const ago = (t: number) => {
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? "just now" : m === 1 ? "a minute ago" : `${m} minutes ago`;
  };
  const show = (s: S) => {
    el.textContent = "";
    if (!s.online) { el.textContent = `It looks offline right now (checked ${ago(s.at)}).`; return; }
    const lead = document.createElement("span");
    lead.className = "status__on";
    lead.textContent = typeof s.players === "number" ? `Online, ${s.players} ${s.players === 1 ? "player" : "players"}` : "Online";
    el.append(lead, `, checked ${ago(s.at)}.`);
    if (s.motd) {
      const m = document.createElement("span");
      m.className = "status__motd";
      m.textContent = `MOTD: ${s.motd}`;
      el.append(" ", m);
    }
  };
  let cached: S | null = null;
  try { cached = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch {}
  if (cached && Date.now() - cached.at < 60_000) show(cached);
  else {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 7000);
    fetch("https://api.mcsrvstat.us/3/play.unstablemc.gg", { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (typeof d?.online !== "boolean") throw 0;
        const motd = Array.isArray(d.motd?.clean) ? d.motd.clean.map((l: string) => l.trim()).filter(Boolean).join(" / ") : undefined;
        const s: S = { online: d.online, players: d.players?.online, motd, at: Date.now() };
        try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch {}
        show(s);
      })
      .catch(() => { el.textContent = "The server didn't answer just now."; })
      .finally(() => clearTimeout(timer));
  }
}


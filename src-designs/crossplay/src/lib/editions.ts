// Crossplay runtime: one document, three editions.
//   pointer     dense, condensed type (wdth 75), hover cross-highlights + a lerped hint
//   touch       thumb-sized cards in swipe rows, regular width (wdth 100)
//   controller  extended type (wdth 125), a chunky focus ring that snaps between tiles;
//               arrow keys or a gamepad (polled only while one is connected)
// Switching re-lays the same DOM with GSAP Flip (0.6 s expo.out) while the width axis tweens.

export type Edition = "pointer" | "touch" | "controller";
export type Motion = "system" | "on" | "off";
const WDTH: Record<Edition, number> = { pointer: 75, touch: 100, controller: 125 };

interface Hooks { onEdition(e: Edition): void; onMotion(m: Motion): void; onPad(name: string): void }

export function start(h: Hooks) {
  const root = document.documentElement;
  const cleanups: (() => void)[] = [];
  const on = <K extends keyof WindowEventMap>(t: Window | Document | HTMLElement, ev: K | string, fn: any, o?: any) => {
    t.addEventListener(ev as string, fn, o);
    cleanups.push(() => t.removeEventListener(ev as string, fn, o));
  };

  let edition = (root.dataset.edition as Edition) || "pointer";
  let motion = (root.dataset.motion as Motion) || "system";
  h.onEdition(edition);
  h.onMotion(motion);
  const reduceMq = matchMedia("(prefers-reduced-motion: reduce)");
  const motionOn = () => motion === "on" || (motion === "system" && !reduceMq.matches);

  // GSAP arrives after first paint; until then switches are instant.
  let g: { gsap: any; Flip: any } | null = null;
  Promise.all([import("gsap"), import("gsap/Flip")]).then(([{ gsap }, { Flip }]) => {
    gsap.registerPlugin(Flip);
    g = { gsap, Flip };
  });

  /* ── toast ── */
  const toastEl = document.querySelector<HTMLElement>(".toast")!;
  let toastT = 0;
  function toast(msg: string) {
    toastEl.textContent = msg;
    toastEl.classList.add("is-on");
    clearTimeout(toastT);
    toastT = window.setTimeout(() => toastEl.classList.remove("is-on"), 3200);
  }

  /* ── edition switching ── */
  function firstVisibleSection() {
    const secs = [...document.querySelectorAll<HTMLElement>("main > section")];
    return secs.find((s) => s.getBoundingClientRect().bottom > 80) ?? secs[0];
  }

  function setEdition(next: Edition, opts: { manual?: boolean } = { manual: true }) {
    if (opts.manual) { try { sessionStorage.setItem("xp-picked", "1"); } catch {} }
    if (next === edition) return;
    const prev = edition;
    const anchor = firstVisibleSection();
    const anchorTop = anchor.getBoundingClientRect().top;
    const animate = motionOn() && !!g;
    const targets = [...document.querySelectorAll<HTMLElement>("[data-flip]")];
    const state = animate ? g!.Flip.getState(targets) : null;

    edition = next;
    root.dataset.edition = next;
    try { localStorage.setItem("xp-edition", next); } catch {}
    h.onEdition(next);

    // keep the section you were reading where it was
    const drift = anchor.getBoundingClientRect().top - anchorTop;
    if (Math.abs(drift) > 1) window.scrollBy(0, drift);

    if (!animate) { placeRing(true); return; }
    g!.gsap.fromTo(root, { "--wdth": WDTH[prev] }, {
      "--wdth": WDTH[next], duration: 0.6, ease: "expo.out",
      onComplete: () => root.style.removeProperty("--wdth"),
    });
    g!.Flip.from(state, {
      duration: 0.6, ease: "expo.out", easeReverse: "power2.in",
      nested: true, scale: false, absolute: false, prune: true,
      onComplete: () => placeRing(true),
    });
  }

  function setMotion(m: Motion) {
    motion = m;
    root.dataset.motion = m;
    try { localStorage.setItem("xp-motion", m); } catch {}
    h.onMotion(m);
  }

  /* ── the controller ring ── */
  const ring = document.querySelector<HTMLElement>(".ring")!;
  let ringTarget: HTMLElement | null = null;
  function placeRing(instant = false) {
    if (!ringTarget || edition !== "controller") { ring.classList.remove("is-on"); return; }
    const r = ringTarget.getBoundingClientRect();
    const box = { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height };
    ring.classList.add("is-on");
    if (g && motionOn() && !instant) g.gsap.to(ring, { ...box, duration: 0.18, ease: "power3.out", overwrite: true });
    else if (g) g.gsap.set(ring, box);
    else Object.assign(ring.style, { transform: `translate(${box.x}px, ${box.y}px)`, width: `${box.width}px`, height: `${box.height}px` });
  }
  on(document, "focusin", (e: FocusEvent) => {
    const t = (e.target as HTMLElement).closest?.<HTMLElement>("[data-nav]");
    ringTarget = t ?? null;
    placeRing();
  });
  on(window, "resize", () => placeRing(true));

  /* ── spatial navigation ── */
  const navItems = () =>
    [...document.querySelectorAll<HTMLElement>("[data-nav]")].filter((el) => el.offsetParent !== null);
  const currentNav = () => (document.activeElement as HTMLElement | null)?.closest?.<HTMLElement>("[data-nav]") ?? null;

  function focusNav(el: HTMLElement) {
    el.focus({ preventScroll: true });
    ringTarget = el;
    placeRing();
    el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: motionOn() ? "smooth" : "auto" });
    const r = el.getBoundingClientRect();
    if (r.top < 90 || r.bottom > innerHeight - 70) {
      scrollTo({ top: scrollY + r.top - innerHeight / 2 + r.height / 2, behavior: motionOn() ? "smooth" : "auto" });
    }
  }
  function firstInView() {
    return navItems().find((el) => { const r = el.getBoundingClientRect(); return r.bottom > 80 && r.top < innerHeight; }) ?? navItems()[0];
  }
  function move(dir: "up" | "down" | "left" | "right") {
    const cur = currentNav();
    if (!cur) return focusNav(firstInView());
    const a = cur.getBoundingClientRect();
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best: HTMLElement | null = null, bestScore = Infinity;
    for (const el of navItems()) {
      if (el === cur) continue;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let primary: number, secondary: number;
      if (dir === "right") { if (r.left < a.right - 8 && cx <= ax + 8) continue; primary = cx - ax; secondary = Math.abs(cy - ay); }
      else if (dir === "left") { if (r.right > a.left + 8 && cx >= ax - 8) continue; primary = ax - cx; secondary = Math.abs(cy - ay); }
      else if (dir === "down") { if (r.top < a.bottom - 8 && cy <= ay + 8) continue; primary = cy - ay; secondary = Math.abs(cx - ax); }
      else { if (r.bottom > a.top + 8 && cy >= ay - 8) continue; primary = ay - cy; secondary = Math.abs(cx - ax); }
      if (primary <= 0) continue;
      const score = primary + secondary * 2.2;
      if (score < bestScore) { bestScore = score; best = el; }
    }
    if (best) focusNav(best);
    else bump(cur, dir);
  }
  function bump(el: HTMLElement, dir: string) {
    // nothing that way: the ring nudges and settles, like a menu edge
    if (!g || !motionOn()) return;
    const d = 6, x = dir === "left" ? -d : dir === "right" ? d : 0, y = dir === "up" ? -d : dir === "down" ? d : 0;
    g.gsap.fromTo(ring, { xPercent: 0, yPercent: 0 }, { x: `+=${x}`, y: `+=${y}`, duration: 0.09, ease: "power3.out", yoyo: true, repeat: 1 });
  }
  function section(step: 1 | -1) {
    const secs = [...document.querySelectorAll<HTMLElement>("main > section")];
    const cur = currentNav()?.closest("section") ?? firstVisibleSection();
    const i = secs.indexOf(cur as HTMLElement);
    const target = secs[Math.max(0, Math.min(secs.length - 1, i + step))];
    const first = target.querySelector<HTMLElement>("[data-nav]");
    if (first) focusNav(first);
  }
  function confirm() {
    const cur = currentNav();
    if (!cur) return;
    if (document.activeElement === cur) cur.querySelector<HTMLElement>("[data-primary]")?.click();
    else (document.activeElement as HTMLElement).click();
  }
  function back() {
    const sw = document.querySelector<HTMLElement>(`[data-edition-set="${edition}"]`);
    sw?.focus();
    if (motionOn()) scrollTo({ top: 0, behavior: "smooth" }); else scrollTo(0, 0);
  }

  function enterController(reason: string) {
    if (edition === "controller") return;
    setEdition("controller", { manual: false });
    toast(reason);
  }

  const ARROWS: Record<string, "up" | "down" | "left" | "right"> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
  on(document, "keydown", (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target as HTMLElement;
    if (t?.closest?.("input, textarea, select, [contenteditable], [role=radiogroup]")) return;
    const dir = ARROWS[e.key];
    if (edition !== "controller") {
      let picked = false;
      try { picked = sessionStorage.getItem("xp-picked") === "1"; } catch {}
      if (dir && !picked) {
        e.preventDefault();
        enterController("Controller edition. Arrows move, Enter selects, Esc goes back. Switch editions top right.");
        requestAnimationFrame(() => focusNav(firstInView()));
      }
      return;
    }
    if (dir) { e.preventDefault(); move(dir); }
    else if (e.key === "Enter" && currentNav() === document.activeElement) { e.preventDefault(); confirm(); }
    else if (e.key === "Escape") { e.preventDefault(); back(); }
    else if (e.key === "]") { e.preventDefault(); section(1); }
    else if (e.key === "[") { e.preventDefault(); section(-1); }
  });

  // the switch itself is a radiogroup: arrows move between editions there
  const radios = [...document.querySelectorAll<HTMLButtonElement>("[data-edition-set]")];
  radios.forEach((b, i) => on(b, "keydown", (e: KeyboardEvent) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = radios[(i + d + radios.length) % radios.length];
    n.focus();
    setEdition(n.dataset.editionSet as Edition);
  }));
  const syncTabIndex = () => radios.forEach((b) => (b.tabIndex = b.dataset.editionSet === edition ? 0 : -1));
  syncTabIndex();
  const origOn = h.onEdition;
  h.onEdition = (e) => { origOn(e); syncTabIndex(); if (e !== "controller") ring.classList.remove("is-on"); };

  /* ── gamepad: polled only while one is connected ── */
  let raf = 0;
  const held: Record<string, number> = {};
  function pressed(id: string, down: boolean, now: number, fire: () => void, repeat = true) {
    if (!down) { delete held[id]; return; }
    const t = held[id];
    if (t === undefined) { held[id] = now + 320; fire(); }
    else if (repeat && now >= t) { held[id] = now + 110; fire(); }
  }
  function poll(now: number) {
    const pads = (navigator.getGamepads?.() ?? []).filter(Boolean) as Gamepad[];
    if (!pads.length) { raf = 0; h.onPad(""); return; }
    const p = pads[0];
    const b = (i: number) => !!p.buttons[i]?.pressed;
    const ax = p.axes[0] ?? 0, ay = p.axes[1] ?? 0, dz = 0.5;
    if (document.visibilityState === "visible") {
      pressed("up", b(12) || ay < -dz, now, () => move("up"));
      pressed("down", b(13) || ay > dz, now, () => move("down"));
      pressed("left", b(14) || ax < -dz, now, () => move("left"));
      pressed("right", b(15) || ax > dz, now, () => move("right"));
      pressed("a", b(0), now, confirm, false);
      pressed("b", b(1), now, back, false);
      pressed("lb", b(4), now, () => section(-1), false);
      pressed("rb", b(5), now, () => section(1), false);
    }
    raf = requestAnimationFrame(poll);
  }
  on(window, "gamepadconnected", (e: GamepadEvent) => {
    h.onPad(e.gamepad.id || "gamepad");
    enterController("Controller connected. The controller edition is on.");
    if (!currentNav()) requestAnimationFrame(() => focusNav(firstInView()));
    if (!raf) raf = requestAnimationFrame(poll);
  });
  cleanups.push(() => cancelAnimationFrame(raf));

  /* ── pointer edition: cross-highlight + a hint that trails the cursor (lerp 0.1) ── */
  const hint = document.querySelector<HTMLElement>(".hint")!;
  let hx = 0, hy = 0, tx = 0, ty = 0, hintRaf = 0, hinting = false;
  const lit: HTMLElement[] = [];
  function clearLit() { lit.splice(0).forEach((el) => el.classList.remove("is-hl")); root.classList.remove("has-hl"); }
  function tickHint() {
    hx += (tx - hx) * 0.1; hy += (ty - hy) * 0.1;
    hint.style.transform = `translate(${hx}px, ${hy}px)`;
    if (hinting || Math.abs(tx - hx) > 0.5 || Math.abs(ty - hy) > 0.5) hintRaf = requestAnimationFrame(tickHint);
    else hintRaf = 0;
  }
  on(document, "pointermove", (e: PointerEvent) => {
    if (edition !== "pointer" || e.pointerType !== "mouse") return;
    tx = e.clientX + 16; ty = e.clientY + 18;
    if (!motionOn()) { hx = tx; hy = ty; hint.style.transform = `translate(${hx}px, ${hy}px)`; }
    else if (!hintRaf) hintRaf = requestAnimationFrame(tickHint);
  });
  on(document, "pointerover", (e: PointerEvent) => {
    if (edition !== "pointer" || e.pointerType !== "mouse") return;
    const el = (e.target as HTMLElement).closest?.<HTMLElement>("[data-keys]");
    clearLit();
    if (!el) { hinting = false; hint.classList.remove("is-on"); return; }
    const keys = (el.dataset.keys || "").split(" ").filter(Boolean);
    keys.forEach((k) => document.querySelectorAll<HTMLElement>(`[data-keys~="${CSS.escape(k)}"]`).forEach((n) => { n.classList.add("is-hl"); lit.push(n); }));
    if (lit.length > 1) root.classList.add("has-hl");
    const text = el.dataset.hint;
    hinting = !!text;
    if (text) {
      if (!hint.classList.contains("is-on")) { hx = e.clientX + 16; hy = e.clientY + 18; tx = hx; ty = hy; }
      hint.textContent = text;
      hint.classList.add("is-on");
    } else hint.classList.remove("is-on");
  });
  on(document, "pointerleave", () => { clearLit(); hinting = false; hint.classList.remove("is-on"); });

  /* ── copy buttons ── */
  document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((btn) => {
    const label = btn.querySelector<HTMLElement>("[data-copy-label]");
    let t = 0;
    on(btn, "click", async () => {
      const text = btn.dataset.copy || "";
      let ok = false;
      try { await navigator.clipboard.writeText(text); ok = true; } catch {
        const ta = Object.assign(document.createElement("textarea"), { value: text });
        document.body.append(ta); ta.select();
        try { ok = document.execCommand("copy"); } catch {}
        ta.remove();
      }
      btn.classList.toggle("is-copied", ok);
      if (label) label.textContent = ok ? "Copied" : "Select it";
      clearTimeout(t);
      t = window.setTimeout(() => { btn.classList.remove("is-copied"); if (label) label.textContent = "Copy"; }, 1800);
    });
  });

  /* ── live status (public API, cached, hidden on failure) ── */
  const statusEl = document.querySelector<HTMLElement>("[data-status]");
  if (statusEl) {
    const KEY = "xp-status-v1";
    const show = (s: { online: boolean; now?: number }) => {
      statusEl.querySelector("[data-status-text]")!.textContent = s.online
        ? `Online${typeof s.now === "number" ? ` · ${s.now} ${s.now === 1 ? "player" : "players"}` : ""} · live via mcsrvstat.us`
        : "Offline right now · live via mcsrvstat.us";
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

  return {
    setEdition: (e: Edition) => setEdition(e),
    setMotion,
    destroy: () => cleanups.forEach((f) => f()),
  };
}

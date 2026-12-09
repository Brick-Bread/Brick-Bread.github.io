// Crossplay runtime. The edition comes from ?edition=, then a gamepad, then pointer/hover media queries.
// Switching by hand runs one Flip between the elements the editions share (name, address, email).
// The controller ring snaps between menu items in 0.18 s. Nothing animates on load.

export type Edition = "pointer" | "touch" | "controller";
interface Hooks { onEdition(e: Edition): void; onPad(p: boolean): void }

export function start(h: Hooks) {
  const root = document.documentElement;
  const offs: (() => void)[] = [];
  const on = (t: EventTarget, ev: string, fn: any, o?: any) => { t.addEventListener(ev, fn, o); offs.push(() => t.removeEventListener(ev, fn, o)); };
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  const fromDevice = (): Edition => (matchMedia("(hover: hover) and (pointer: fine)").matches ? "pointer" : "touch");
  const q = new URLSearchParams(location.search).get("edition");
  let edition: Edition = q === "pointer" || q === "touch" || q === "controller" ? q : location.hash === "#record" ? "pointer" : fromDevice();
  root.dataset.edition = edition;
  h.onEdition(edition);

  let g: { gsap: any; Flip: any } | null = null;
  Promise.all([import("gsap"), import("gsap/Flip")]).then(([{ gsap }, { Flip }]) => { gsap.registerPlugin(Flip); g = { gsap, Flip }; placeRing(true); });

  const shared = (e: Edition) => [...document.querySelectorAll<HTMLElement>(`[data-ed="${e}"] [data-flip-id]`)];

  function set(next: Edition, byHand: boolean) {
    if (next === edition) return;
    const animate = byHand && !!g && !still();
    const state = animate ? g!.Flip.getState(shared(edition)) : null;
    edition = next;
    root.dataset.edition = next;
    h.onEdition(next);
    const url = new URL(location.href);
    url.searchParams.set("edition", next);
    url.hash = "";
    history.replaceState(null, "", url);
    scrollTo(0, 0);
    if (next === "controller") requestAnimationFrame(() => focusItem(items()[0]));
    if (!animate) { placeRing(true); return; }
    g!.Flip.from(state, {
      targets: shared(next), duration: 0.6, ease: "expo.out", absolute: true, scale: true, fade: true,
      onComplete: () => placeRing(true),
    });
    g!.gsap.fromTo(`[data-ed="${next}"]`, { opacity: 0 }, { opacity: 1, duration: 0.6, ease: "expo.out", clearProps: "opacity" });
  }

  /* ── controller menu ── */
  const items = () => [...document.querySelectorAll<HTMLButtonElement>(".c-item")];
  const ring = document.querySelector<HTMLElement>(".c-ring")!;
  let current: HTMLElement | null = null;
  function placeRing(instant = false) {
    if (edition !== "controller" || !current) { ring.style.opacity = "0"; return; }
    const menu = ring.parentElement!.getBoundingClientRect();
    const r = current.getBoundingClientRect();
    const box = { x: r.left - menu.left, y: r.top - menu.top, width: r.width, height: r.height };
    ring.style.opacity = "1";
    if (g && !instant && !still()) g.gsap.to(ring, { ...box, duration: 0.18, ease: "power3.out", overwrite: true });
    else if (g) g.gsap.set(ring, box);
    else Object.assign(ring.style, { transform: `translate(${box.x}px, ${box.y}px)`, width: `${box.width}px`, height: `${box.height}px` });
  }
  function focusItem(el?: HTMLElement) {
    if (!el) return;
    items().forEach((b) => b.classList.toggle("is-on", b === el));
    current = el;
    el.focus({ preventScroll: true });
    placeRing();
  }
  function move(d: 1 | -1) {
    const list = items();
    const i = current ? list.indexOf(current as HTMLButtonElement) : -1;
    focusItem(list[(i + d + list.length) % list.length]);
  }
  items().forEach((b) => {
    on(b, "focus", () => { if (current !== b) focusItem(b); });
    on(b, "mouseenter", () => focusItem(b));
    on(b, "click", () => pick(b));
  });
  on(window, "resize", () => placeRing(true));

  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); return true; } catch {
      const ta = Object.assign(document.createElement("textarea"), { value: text });
      document.body.append(ta); ta.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch {}
      ta.remove(); return ok;
    }
  }
  const P_ADDR = document.querySelector<HTMLElement>("[data-copy]")?.dataset.copy || "";
  const mail = document.querySelector<HTMLAnchorElement>('.ed--pointer a[href^="mailto:"]')?.href || "";
  async function pick(b: HTMLElement) {
    const k = b.dataset.c;
    if (k === "play") {
      const ok = await copy(P_ADDR);
      const act = b.querySelector<HTMLElement>(".c-act");
      if (act) { act.textContent = ok ? "Copied." : "Couldn't copy, it's the address above."; setTimeout(() => (act.textContent = "Pick it to copy the address."), 2200); }
    } else if (k === "who") set("pointer", true);
    else if (k === "work") location.href = `${mail}?subject=${encodeURIComponent("Work")}`;
    else if (k === "contact") location.href = mail;
  }
  on(document, "keydown", (e: KeyboardEvent) => {
    if (edition !== "controller" || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); move(-1); }
  });

  /* ── gamepad, polled only while one is connected ── */
  let raf = 0;
  const held: Record<string, number> = {};
  const press = (id: string, down: boolean, now: number, fire: () => void, rep = true) => {
    if (!down) { delete held[id]; return; }
    if (held[id] === undefined) { held[id] = now + 320; fire(); }
    else if (rep && now >= held[id]) { held[id] = now + 120; fire(); }
  };
  function poll(now: number) {
    const pads = (navigator.getGamepads?.() ?? []).filter(Boolean) as Gamepad[];
    if (!pads.length) { raf = 0; h.onPad(false); return; }
    const p = pads[0], b = (i: number) => !!p.buttons[i]?.pressed, ay = p.axes[1] ?? 0;
    if (document.visibilityState === "visible" && edition === "controller") {
      press("up", b(12) || ay < -0.5, now, () => move(-1));
      press("down", b(13) || ay > 0.5, now, () => move(1));
      press("a", b(0), now, () => current && pick(current), false);
    }
    raf = requestAnimationFrame(poll);
  }
  on(window, "gamepadconnected", () => {
    h.onPad(true);
    set("controller", false);
    if (!raf) raf = requestAnimationFrame(poll);
  });
  offs.push(() => cancelAnimationFrame(raf));
  if (edition === "controller") requestAnimationFrame(() => focusItem(items()[0]));

  /* ── touch copy button ── */
  document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((btn) => on(btn, "click", async () => {
    const ok = await copy(btn.dataset.copy || "");
    const l = btn.querySelector<HTMLElement>("[data-copy-label]");
    if (l) { l.textContent = ok ? "Copied" : "Hold the address to copy it"; setTimeout(() => (l.textContent = "Copy address"), 2000); }
  }));

  return { choose: (e: Edition) => set(e, true), destroy: () => offs.forEach((f) => f()) };
}

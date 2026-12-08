<script lang="ts">
  import { onMount, tick } from "svelte";
  import {
    BUILDS, NEEDS, PLAYERS, TITLES, order, reason, describe,
    type Answers, type Build, type Need, type Players, type SectionId,
  } from "../fit";

  let answers: Answers = $state({});
  let mounted = $state(false);
  let current: SectionId[] = $state(order({}));
  let label = $derived(describe(answers));

  // GSAP is loaded only after the page is interactive
  let g: any = null;
  let tapeEl: HTMLElement | undefined = $state();
  let stripEl: HTMLElement | undefined = $state();
  let ticketEl: HTMLOListElement | undefined = $state();
  let drag: any = null;
  let STOP = 112; // px between tape stops, read from the CSS --stop

  const motionOn = () => {
    const m = document.documentElement.dataset.motion || "system";
    return m === "on" || (m === "system" && !matchMedia("(prefers-reduced-motion: reduce)").matches);
  };

  // Reflows run one after another; a running Flip is finished before the next one measures.
  let chain: Promise<void> = Promise.resolve();
  let active: any = null;
  let splits: any[] = [];
  function apply(next: Answers) {
    answers = next;
    chain = chain.then(() => reflow(next)).catch(() => {});
  }
  async function reflow(next: Answers) {
    if (active) { active.progress(1); active.kill(); active = null; }
    splits.forEach((s) => s.revert()); splits = [];
    const nextOrder = order(next);
    const moved = nextOrder.filter((id, i) => current.indexOf(id) !== i);
    const list = document.getElementById("fit");
    const sections = list ? [...list.querySelectorAll<HTMLElement>("[data-fit]")] : [];
    const anim = motionOn() && g;
    const state = anim ? g.Flip.getState([...sections, ...(ticketEl?.children ?? [])]) : null;

    current = nextOrder;
    await tick();
    if (list) {
      nextOrder.forEach((id, i) => {
        const el = list.querySelector<HTMLElement>(`[data-fit="${id}"]`);
        if (!el) return;
        list.append(el);
        const n = el.querySelector("[data-fit-n]");
        if (n) n.textContent = String(i + 1).padStart(2, "0");
        const r = el.querySelector("[data-fit-why]");
        if (r) r.textContent = reason(id, next);
      });
      list.dataset.tailored = String(!!(next.build || next.need || next.players));
    }
    if (!anim) return;
    active = g.Flip.from(state, { duration: 0.7, ease: "expo.out", stagger: 0.05, absolute: false, nested: true, prune: true });
    // headings of sections that changed place re-enter through a line mask
    for (const id of moved) {
      const h = list?.querySelector<HTMLElement>(`[data-fit="${id}"] [data-fit-title]`);
      if (!h) continue;
      const split = g.SplitText.create(h, { type: "lines", mask: "lines", linesClass: "fit-line" });
      splits.push(split);
      g.gsap.from(split.lines, {
        yPercent: 105, duration: 0.6, ease: "expo.out", stagger: 0.05, delay: 0.1,
        onComplete: () => split.revert(),
      });
    }
  }

  const setBuild = (v: Build) => apply({ ...answers, build: v });
  const setNeed = (v: Need) => apply({ ...answers, need: v });
  function setPlayers(v: Players, fromDrag = false) {
    if (answers.players === v) return;
    apply({ ...answers, players: v });
    if (!fromDrag) moveTape(v);
  }
  function reset() {
    apply({});
    moveTape(undefined);
  }

  function tapeX(v: Players | undefined) {
    const i = v ? PLAYERS.indexOf(v) : 1.5; // resting between 50 and 200 until measured
    return -i * STOP;
  }
  function moveTape(v: Players | undefined) {
    if (!stripEl) return;
    const x = tapeX(v);
    if (g && motionOn()) g.gsap.to(stripEl, { x, duration: 0.6, ease: "expo.out", onUpdate: () => drag?.update() });
    else { if (g) g.gsap.set(stripEl, { x }); else stripEl.style.transform = `translateX(${x}px)`; drag?.update(); }
  }
  function onTapeKey(e: KeyboardEvent) {
    const i = answers.players ? PLAYERS.indexOf(answers.players) : -1;
    let n = i;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") n = i < 0 ? 2 : Math.min(PLAYERS.length - 1, i + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") n = i < 0 ? 1 : Math.max(0, i - 1);
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = PLAYERS.length - 1;
    else return;
    e.preventDefault();
    setPlayers(PLAYERS[n]);
  }

  onMount(() => {
    mounted = true;
    let killed = false;
    (async () => {
      const [{ gsap }, { Flip }, { Draggable }, { InertiaPlugin }, { SplitText }] = await Promise.all([
        import("gsap"), import("gsap/Flip"), import("gsap/Draggable"), import("gsap/InertiaPlugin"), import("gsap/SplitText"),
      ]);
      if (killed) return;
      gsap.registerPlugin(Flip, Draggable, InertiaPlugin, SplitText);
      g = { gsap, Flip, Draggable, SplitText };
      await tick();
      if (!stripEl || !tapeEl) return;
      const readStop = () => (STOP = parseFloat(getComputedStyle(tapeEl!).getPropertyValue("--stop")) || 112);
      readStop();
      gsap.set(stripEl, { x: tapeX(answers.players) });
      let snaps = PLAYERS.map((_, i) => -i * STOP);
      const nearest = (x: number) => snaps.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
      [drag] = Draggable.create(stripEl, {
        type: "x",
        trigger: tapeEl,
        bounds: { minX: snaps[snaps.length - 1] - 24, maxX: 24 },
        edgeResistance: 0.85,
        inertia: true,
        snap: (x: number) => nearest(x),
        cursor: "grab",
        activeCursor: "grabbing",
        onThrowComplete() { commit(this.x); },
        onDragEnd() { if (!motionOn() || !this.tween) { gsap.set(stripEl!, { x: nearest(this.x) }); commit(nearest(this.x)); } },
        onClick(e: PointerEvent) {
          // a click on a printed number measures straight to it
          const stop = (e.target as Element).closest?.("[data-stop]") as HTMLElement | null;
          if (stop) setPlayers(+stop.dataset.stop! as Players);
        },
      });
      addEventListener("resize", () => {
        readStop();
        snaps = PLAYERS.map((_, i) => -i * STOP);
        drag.applyBounds({ minX: snaps[snaps.length - 1] - 24, maxX: 24 });
        gsap.set(stripEl!, { x: tapeX(answers.players) });
      });
      function commit(x: number) {
        const i = Math.round(-x / STOP);
        const v = PLAYERS[Math.max(0, Math.min(PLAYERS.length - 1, i))];
        setPlayers(v, true);
      }
    })();
    return () => { killed = true; drag?.kill(); };
  });
</script>

<form class="fitter" class:is-live={mounted} aria-labelledby="fit-q" onsubmit={(e) => e.preventDefault()}>
  <h2 id="fit-q" class="visually-hidden">Tell me what you're building</h2>

  <div class="sentence">
    <span class="sentence__lead">I'm building</span>
    <fieldset class="choice">
      <legend class="visually-hidden">What are you building?</legend>
      {#each BUILDS as b}
        <label class="opt" class:is-on={answers.build === b.value}>
          <input type="radio" name="build" value={b.value} checked={answers.build === b.value} onchange={() => setBuild(b.value)} />
          <span>{b.label}</span>
        </label>
      {/each}
    </fieldset>
    <span class="sentence__lead">for about</span>

    {#if mounted}
      <span class="tape-wrap">
        <span
          class="tape"
          bind:this={tapeEl}
          role="slider"
          tabindex="0"
          aria-label="Roughly how many players"
          aria-valuemin={10}
          aria-valuemax={1000}
          aria-valuenow={answers.players ?? 50}
          aria-valuetext={answers.players ? `about ${answers.players} players` : "not measured yet"}
          onkeydown={onTapeKey}
        >
          <span class="tape__strip" bind:this={stripEl} style={`transform: translateX(${tapeX(answers.players)}px)`}>
            {#each PLAYERS as p}
              <span class="tape__stop" class:is-on={answers.players === p} data-stop={p}>{p}</span>
            {/each}
          </span>
          <span class="tape__needle" aria-hidden="true"></span>
        </span>
      </span>
    {:else}
      <fieldset class="choice choice--players">
        <legend class="visually-hidden">Roughly how many players?</legend>
        {#each PLAYERS as p}
          <label class="opt">
            <input type="radio" name="players" value={p} />
            <span>{p}</span>
          </label>
        {/each}
      </fieldset>
    {/if}

    <span class="sentence__lead">players, and I need</span>
    <fieldset class="choice">
      <legend class="visually-hidden">Do you need code or hosting?</legend>
      {#each NEEDS as n}
        <label class="opt" class:is-on={answers.need === n.value}>
          <input type="radio" name="need" value={n.value} checked={answers.need === n.value} onchange={() => setNeed(n.value)} />
          <span>{n.label}</span>
        </label>
      {/each}
    </fieldset><span class="sentence__lead">.</span>
  </div>

  <div class="ticket" aria-live="polite">
    <div class="ticket__head">
      <p class="ticket__title">{label ? "Tailored" : "Off the rack"}</p>
      <p class="ticket__for">{label || "answer any question to tailor the order"}</p>
    </div>
    <ol class="ticket__list" bind:this={ticketEl}>
      {#each current as id, i (id)}
        <li class="ticket__item" data-flip-id={`t-${id}`}>
          <a href={`#${id}`}>
            <span class="ticket__n">{String(i + 1).padStart(2, "0")}</span>
            <span class="ticket__name">{TITLES[id]}</span>
            <span class="ticket__why">{reason(id, answers)}</span>
          </a>
        </li>
      {/each}
      <li class="ticket__item ticket__item--end"><a href="#contact"><span class="ticket__n">→</span><span class="ticket__name">Contact</span><span class="ticket__why">Every fitting ends here.</span></a></li>
    </ol>
    <p class="ticket__foot">
      <a href="#fit" onclick={reset}>Show everything</a>
      <span>Answers stay in your browser.</span>
    </p>
  </div>
</form>

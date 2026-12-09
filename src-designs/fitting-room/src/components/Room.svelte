<script lang="ts">
  import { onMount, tick } from "svelte";
  import { BUILDS, NEEDS, PLAYERS, DEFAULT, letter, signoff, type Answers, type Build, type Need, type Players } from "../letter";

  let { base, cv }: { base: string; cv: string } = $props();

  let answers: Answers = $state({ ...DEFAULT });
  let paras = $derived(letter(answers));
  let sign = $derived(signoff(answers));
  let mounted = $state(false);

  let g: any = null;
  let tapeEl: HTMLElement | undefined = $state();
  let stripEl: HTMLElement | undefined = $state();
  let letterEl: HTMLElement | undefined = $state();
  let drag: any = null;
  let STOP = 112;
  let active: any = null;

  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  async function apply(next: Answers) {
    const anim = g && !still() && letterEl;
    if (active) { active.progress(1); active.kill(); active = null; }
    const state = anim ? g.Flip.getState(letterEl!.querySelectorAll("[data-para]")) : null;
    answers = next;
    await tick();
    if (!anim) return;
    active = g.Flip.from(state, {
      targets: letterEl!.querySelectorAll("[data-para]"),
      duration: 0.7, ease: "expo.out", stagger: 0.05, absolute: false,
      onEnter: (els: Element[]) => g.gsap.fromTo(els, { opacity: 0 }, { opacity: 1, duration: 0.7, ease: "expo.out", stagger: 0.05 }),
    });
  }
  const setBuild = (v: Build) => apply({ ...answers, build: v });
  const setNeed = (v: Need) => apply({ ...answers, need: v });
  function setPlayers(v: Players, fromDrag = false) {
    if (answers.players === v) return;
    apply({ ...answers, players: v });
    if (!fromDrag) moveTape(v);
  }

  const tapeX = (v: Players) => -PLAYERS.indexOf(v) * STOP;
  function moveTape(v: Players) {
    if (!stripEl) return;
    if (g && !still()) g.gsap.to(stripEl, { x: tapeX(v), duration: 0.6, ease: "expo.out", onUpdate: () => drag?.update() });
    else if (g) { g.gsap.set(stripEl, { x: tapeX(v) }); drag?.update(); }
    else stripEl.style.transform = `translateX(${tapeX(v)}px)`;
  }
  function onTapeKey(e: KeyboardEvent) {
    const i = PLAYERS.indexOf(answers.players);
    let n = i;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") n = Math.min(PLAYERS.length - 1, i + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") n = Math.max(0, i - 1);
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = PLAYERS.length - 1;
    else return;
    e.preventDefault();
    setPlayers(PLAYERS[n]);
  }

  onMount(() => {
    mounted = true;
    let dead = false;
    (async () => {
      const [{ gsap }, { Flip }, { Draggable }, { InertiaPlugin }] = await Promise.all([
        import("gsap"), import("gsap/Flip"), import("gsap/Draggable"), import("gsap/InertiaPlugin"),
      ]);
      if (dead) return;
      gsap.registerPlugin(Flip, Draggable, InertiaPlugin);
      g = { gsap, Flip };
      await tick();
      if (!stripEl || !tapeEl) return;
      const read = () => (STOP = parseFloat(getComputedStyle(tapeEl!).getPropertyValue("--stop")) || 112);
      read();
      gsap.set(stripEl, { x: tapeX(answers.players) });
      let snaps = PLAYERS.map((_, i) => -i * STOP);
      const nearest = (x: number) => snaps.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
      const commit = (x: number) => setPlayers(PLAYERS[Math.max(0, Math.min(PLAYERS.length - 1, Math.round(-x / STOP)))], true);
      [drag] = Draggable.create(stripEl, {
        type: "x", trigger: tapeEl, bounds: { minX: snaps[snaps.length - 1] - 24, maxX: 24 },
        edgeResistance: 0.85, inertia: true, snap: (x: number) => nearest(x), cursor: "grab", activeCursor: "grabbing",
        onThrowComplete() { commit(this.x); },
        onDragEnd() { if (still() || !this.tween) { gsap.set(stripEl!, { x: nearest(this.x) }); commit(nearest(this.x)); } },
        onClick(e: PointerEvent) {
          const s = (e.target as Element).closest?.("[data-stop]") as HTMLElement | null;
          if (s) setPlayers(+s.dataset.stop! as Players);
        },
      });
      addEventListener("resize", () => {
        read();
        snaps = PLAYERS.map((_, i) => -i * STOP);
        drag.applyBounds({ minX: snaps[snaps.length - 1] - 24, maxX: 24 });
        gsap.set(stripEl!, { x: tapeX(answers.players) });
      });
    })();
    return () => { dead = true; drag?.kill(); };
  });
</script>

<section class="ask" aria-labelledby="ask-q">
  <p class="ask__who">brick_bread</p>
  <h1 id="ask-q" class="visually-hidden">What are you building?</h1>
  <form class="sentence" onsubmit={(e) => e.preventDefault()}>
    I'm building
    <fieldset class="choice">
      <legend class="visually-hidden">What are you building?</legend>
      {#each BUILDS as b}
        <label class="opt"><input type="radio" name="build" value={b.value} checked={answers.build === b.value} onchange={() => setBuild(b.value)} /><span>{b.label}</span></label>
      {/each}
    </fieldset>
    for about
    {#if mounted}
      <span
        class="tape" bind:this={tapeEl} role="slider" tabindex="0"
        aria-label="Roughly how many players" aria-valuemin={10} aria-valuemax={1000}
        aria-valuenow={answers.players} aria-valuetext={`about ${answers.players} players`}
        onkeydown={onTapeKey}
      >
        <span class="tape__strip" bind:this={stripEl} style={`transform: translateX(${tapeX(answers.players)}px)`}>
          {#each PLAYERS as n}<span class="tape__stop" class:is-on={answers.players === n} data-stop={n}>{n}</span>{/each}
        </span>
        <span class="tape__needle" aria-hidden="true"></span>
      </span>
    {:else}
      <fieldset class="choice">
        <legend class="visually-hidden">Roughly how many players?</legend>
        {#each PLAYERS as n}
          <label class="opt"><input type="radio" name="players" value={n} checked={answers.players === n} /><span>{n}</span></label>
        {/each}
      </fieldset>
    {/if}
    players, and I need
    <fieldset class="choice">
      <legend class="visually-hidden">Do you need code, hosting or both?</legend>
      {#each NEEDS as n}
        <label class="opt"><input type="radio" name="need" value={n.value} checked={answers.need === n.value} onchange={() => setNeed(n.value)} /><span>{n.label}</span></label>
      {/each}
    </fieldset>.
  </form>
  <a class="ask__down" href="#letter">My reply is below.</a>
</section>

<article id="letter" class="letter" aria-label="A letter from brick_bread" aria-live="polite" bind:this={letterEl}>
  {#each paras as para (para.id)}
    <div class="para" data-para data-flip-id={para.id}>
      <p>{para.text}</p>
      {#if para.img}
        <figure class="enc">
          <img src={`${base}media/${para.img.src}`} width={para.img.w} height={para.img.h} alt={para.img.alt} loading="lazy" />
          <figcaption>{para.img.caption}</figcaption>
        </figure>
      {/if}
    </div>
  {/each}
  <div class="para sign" data-para data-flip-id="sign">
    <p>{sign.line}</p>
    <p class="sign__name">brick_bread</p>
    <p class="sign__how"><a href={sign.email.href}>{sign.email.text}</a><br />Discord: {sign.discordUser}</p>
  </div>
  <p class="letter__all"><a href={cv}>Read everything instead</a></p>
</article>

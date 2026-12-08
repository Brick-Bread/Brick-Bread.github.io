<script lang="ts">
  import { onMount } from "svelte";
  import Glyph from "../lib/Glyph.svelte";
  import { P, info, unstable, discord, projectKeys, jobKeys, skillKey, skillHint, projectHint, jobHint, gib } from "../lib/content";
  import { start, type Edition, type Motion } from "../lib/editions";

  const EDITIONS: { id: Edition; label: string; note: string }[] = [
    { id: "pointer", label: "Pointer", note: "Dense. Hover anything for where it's used." },
    { id: "touch", label: "Touch", note: "Thumb-sized cards. Swipe each row." },
    { id: "controller", label: "Controller", note: "Arrow keys or a gamepad. The ring follows." },
  ];
  const MOTIONS: Motion[] = ["system", "on", "off"];

  let edition: Edition = $state("pointer");
  let motion: Motion = $state("system");
  let padName = $state("");
  let api: ReturnType<typeof start> | null = null;

  onMount(() => {
    api = start({
      onEdition: (e) => (edition = e),
      onMotion: (m) => (motion = m),
      onPad: (n) => (padName = n),
    });
    return () => api?.destroy();
  });

  const note = $derived(EDITIONS.find((e) => e.id === edition)!.note);
</script>

<svelte:head>
  <title>brick_bread — Crossplay</title>
  <meta name="description" content={P.about[0]} />
</svelte:head>

<a class="skip" href="#main">Skip to content</a>

<header class="bar" data-flip="bar">
  <a class="bar__name" href="#main">{P.name}</a>
  <div class="bar__controls">
    <div class="switch" role="radiogroup" aria-label="Edition">
      {#each EDITIONS as e}
        <button
          type="button"
          role="radio"
          class="switch__btn"
          aria-checked={edition === e.id}
          data-edition-set={e.id}
          onclick={() => api?.setEdition(e.id)}
        >
          <Glyph name={e.id} />
          <span>{e.label}</span>
        </button>
      {/each}
    </div>
    <div class="motion" role="group" aria-label="Motion">
      <span class="motion__label" aria-hidden="true">Motion</span>
      {#each MOTIONS as m}
        <button type="button" aria-pressed={motion === m} onclick={() => api?.setMotion(m)}>{m[0].toUpperCase() + m.slice(1)}</button>
      {/each}
    </div>
  </div>
</header>

<main id="main" tabindex="-1">
  <section class="hero" aria-labelledby="hero-name">
    <p class="hero__edition label" data-flip="ed"><span class="hero__ed">{edition} edition</span> <span class="hero__note">{note}</span></p>
    <h1 id="hero-name" class="hero__name" data-flip="name">{P.name}</h1>
    <div class="hero__meta" data-flip="meta">
      <p class="hero__role">{info.Role}<br />{info.Work}</p>
      <p class="hero__about">{P.about[0]}</p>
    </div>
    <div class="tile tile--join" data-nav data-flip="join" tabindex="-1">
      <p class="label">Join {unstable.name} from Java, Bedrock or console</p>
      <button type="button" class="ip" data-primary data-copy={unstable.address} aria-label={`Copy server address ${unstable.address}`}>
        <span class="ip__text">{unstable.address}</span>
        <span class="ip__act" data-copy-label>Copy</span>
      </button>
      <div class="join__row">
        {#if discord}<a class="link" href={discord[1]} rel="noopener">Discord ↗</a>{/if}
        <p class="status" data-status hidden><span class="status__dot" aria-hidden="true"></span><span data-status-text></span></p>
      </div>
    </div>
  </section>

  <section id="about" class="sec" aria-labelledby="h-about">
    <h2 id="h-about" class="sec__head" data-flip="h-about"><span class="sec__n">01</span> About</h2>
    <div class="row">
      {#each P.about.slice(1) as para, i}
        <article class="tile tile--text" data-nav data-flip={`about-${i}`} tabindex="-1">
          <p class="tile__kicker label">{String(i + 1).padStart(2, "0")} / {String(P.about.length - 1).padStart(2, "0")}</p>
          <p class="tile__text">{para}</p>
        </article>
      {/each}
      <article class="tile tile--facts" data-nav data-flip="facts" tabindex="-1">
        <h3 class="tile__title">At a glance</h3>
        <dl class="facts">
          {#each P.info as [k, v]}<div><dt>{k}</dt><dd>{v}</dd></div>{/each}
        </dl>
      </article>
      <article class="tile tile--machines" data-nav data-flip="machines" tabindex="-1">
        <h3 class="tile__title">Machines</h3>
        <ul class="machines">
          {#each P.servers as m}
            <li>
              <span class="machines__name">{m.name}</span>
              <span class="machines__spec">{"cpu" in m && m.cpu ? `${m.cpu} · ${m.cores} cores · ${m.memGiB} GiB` : "storage"}</span>
              <span class="machines__disk"><span class="bar-meter" style={`--v:${(m.diskUsedGiB / m.diskGiB) * 100}%`} aria-hidden="true"></span>{gib(m.diskUsedGiB)} / {gib(m.diskGiB)}</span>
            </li>
          {/each}
        </ul>
      </article>
    </div>
  </section>

  <section id="projects" class="sec" aria-labelledby="h-projects">
    <h2 id="h-projects" class="sec__head" data-flip="h-projects"><span class="sec__n">02</span> Projects</h2>
    <div class="row">
      {#each P.projects as p}
        <article class="tile tile--project" data-nav data-flip={`p-${p.name}`} data-keys={projectKeys(p)} data-hint={projectHint(p)} tabindex="-1">
          <p class="tile__kicker label">{p.when}</p>
          <h3 class="tile__title tile__title--big">{p.name}</h3>
          <p class="tile__text">{p.description}</p>
          <ul class="chips">{#each p.tags as t}<li>{t}</li>{/each}</ul>
          {#if p.address}
            <p class="tile__actions">
              <button type="button" class="link" data-copy={p.address} aria-label={`Copy ${p.address}`}><span data-copy-label>Copy</span> {p.address}</button>
              {#each p.links ?? [] as [k, u]}<a class="link" href={u} rel="noopener" data-primary>{k} ↗</a>{/each}
            </p>
          {/if}
        </article>
      {/each}
    </div>
  </section>

  <section id="experience" class="sec" aria-labelledby="h-experience">
    <h2 id="h-experience" class="sec__head" data-flip="h-experience"><span class="sec__n">03</span> Experience</h2>
    <div class="row">
      {#each P.experience as e}
        <article class="tile tile--job" data-nav data-flip={`e-${e.place}`} data-keys={jobKeys(e)} data-hint={jobHint(e)} tabindex="-1">
          <p class="tile__kicker label">{e.when}</p>
          <h3 class="tile__title">{e.title}</h3>
          <p class="tile__place">{e.place}</p>
          <ul class="points">{#each e.points as pt}<li>{pt}</li>{/each}</ul>
        </article>
      {/each}
    </div>
  </section>

  <section id="skills" class="sec" aria-labelledby="h-skills">
    <h2 id="h-skills" class="sec__head" data-flip="h-skills"><span class="sec__n">04</span> Skills</h2>
    <div class="row">
      {#each P.skills as [group, list]}
        <article class="tile tile--skills" data-nav data-flip={`s-${group}`} tabindex="-1">
          <h3 class="tile__kicker label">{group}</h3>
          <ul class="skills">
            {#each list as s}
              <li data-keys={skillKey(s)} data-hint={skillHint(s) || undefined}>{s}</li>
            {/each}
          </ul>
        </article>
      {/each}
    </div>
  </section>

  <section id="contact" class="sec sec--contact" aria-labelledby="h-contact">
    <h2 id="h-contact" class="sec__head" data-flip="h-contact"><span class="sec__n">05</span> Contact</h2>
    <p class="pitch" data-flip="pitch">{P.pitch}</p>
    <div class="row">
      {#each P.contact as [k, v, u]}
        <article class="tile tile--contact" data-nav data-flip={`c-${k}`} tabindex="-1">
          <p class="tile__kicker label">{k}</p>
          {#if u}
            <a class="tile__contact" href={u} data-primary rel={u.startsWith("http") ? "noopener" : undefined}>{v}</a>
          {:else}
            <p class="tile__contact">{v}</p>
            <button type="button" class="link" data-primary data-copy={v} aria-label={`Copy ${k} username ${v}`}><span data-copy-label>Copy</span></button>
          {/if}
        </article>
      {/each}
    </div>
  </section>
</main>

<footer class="foot">
  <p>{info.Role}. Built with SvelteKit and GSAP Flip.</p>
  <p>Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</p>
</footer>

<!-- controller edition furniture -->
<div class="ring" aria-hidden="true"></div>
<div class="prompts" aria-hidden="true">
  {#if padName}
    <span><Glyph name="dpad" /> Move</span>
    <span><Glyph name="face" lit="south" /> Select</span>
    <span><Glyph name="face" lit="east" /> Back</span>
    <span><Glyph name="shoulder" /> Section</span>
  {:else}
    <span><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> Move</span>
    <span><kbd>Enter</kbd> Select</span>
    <span><kbd>Esc</kbd> Back</span>
    <span><kbd>[</kbd><kbd>]</kbd> Section</span>
  {/if}
</div>
<div class="hint" aria-hidden="true"></div>
<p class="toast" role="status" aria-live="polite"></p>

<script lang="ts">
  import { onMount } from "svelte";
  import { asset } from "$app/paths";
  import { P, unstable, smp, discordUrl, contact, job, repos, usedFor, alsoUsed, gh } from "../lib/content";
  import { start, type Edition } from "../lib/run";

  const NAMES: Record<Edition, string> = { pointer: "pointer", touch: "touch", controller: "controller" };
  let edition: Edition | null = $state(null);
  let hasPad = $state(false);
  let api: ReturnType<typeof start> | null = null;
  onMount(() => {
    api = start({ onEdition: (e) => (edition = e), onPad: (p) => (hasPad = p) });
    return () => api?.destroy();
  });

  const sylant = job("Sylant"), um = job("UnstableMC"), bs = job("brickSMP");
  const servers = P.servers;
  const game = servers.find((s) => s.name === "game")!, build = servers.find((s) => s.name === "build")!, store = servers.find((s) => s.name === "storage")!;
  const others = (e: Edition) => (["pointer", "touch", "controller"] as Edition[]).filter((x) => x !== e);
</script>

<svelte:head>
  <title>brick_bread — Crossplay</title>
  <meta name="description" content="brick_bread: Minecraft server developer. UnstableMC, brickSMP, Sylant." />
</svelte:head>

{#snippet switcher(e: Edition)}
  <p class="also">
    Also available for
    <a href="?edition={others(e)[0]}" data-edition-set={others(e)[0]} onclick={(ev) => { ev.preventDefault(); api?.choose(others(e)[0]); }}>{NAMES[others(e)[0]]}</a>
    and
    <a href="?edition={others(e)[1]}" data-edition-set={others(e)[1]} onclick={(ev) => { ev.preventDefault(); api?.choose(others(e)[1]); }}>{NAMES[others(e)[1]]}</a>.
  </p>
  <p class="legal">Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</p>
{/snippet}

<!-- ═════════ POINTER: the full record on one screen ═════════ -->
<div class="ed ed--pointer" id="record" data-ed="pointer">
  <a class="skip" href="#rec-work">Skip to work</a>
  <header class="rec-head">
    <h1 class="rec-name" data-flip-id="name">{P.name}</h1>
    <p class="rec-lead">Minecraft server developer. Co-owner and lead developer of {unstable.name} since {um.when.split(" –")[0]}, in sales at {sylant.place} since {sylant.when.split(" –")[0]}.</p>
    <p class="rec-contact"><a href={contact.email.u} data-flip-id="email">{contact.email.v}</a><a href={contact.github.u} rel="noopener">{contact.github.v}</a><span>Discord {contact.discord.v}</span></p>
  </header>

  <div class="rec-grid">
    <section id="rec-work" aria-labelledby="h-work">
      <h2 id="h-work">Work</h2>
      {#each P.experience as e}
        <div class="rec-item">
          <h3>{e.title}, {e.place}</h3>
          <p class="when">{e.when}</p>
          {#if e.place === sylant.place}{#each e.points as pt}<p>{pt}</p>{/each}{/if}
        </div>
      {/each}
    </section>

    <section aria-labelledby="h-servers">
      <h2 id="h-servers">Servers</h2>
      <div class="rec-item">
        <h3>{unstable.name}</h3>
        <p class="when">{unstable.when}</p>
        <p>{unstable.description}</p>
        <p>Join at <strong data-flip-id="addr">{unstable.address}</strong>, or on console add PlayUnstableMC as a friend. <a href={discordUrl} rel="noopener">Discord</a>.</p>
      </div>
      <div class="rec-item">
        <h3>{smp.name}</h3>
        <p class="when">{smp.when}</p>
        <p>{smp.description}</p>
      </div>
      <div class="rec-item">
        <h3>Hardware</h3>
        <p>Game box: {game.cpu}, {game.cores} cores, {game.memGiB} GiB RAM. Build box: {build.cpu}, {build.cores} cores, {build.memGiB} GiB. Storage: {store.diskUsedGiB / 1000} TB used of {store.diskGiB / 1000} TB.</p>
      </div>
    </section>

    <section aria-labelledby="h-code">
      <h2 id="h-code">Code on GitHub</h2>
      <ul class="repos">
        {#each repos as r}
          <li><a href={gh(r.name)} rel="noopener">{r.name}</a>, {r.what}. <span class="when">{r.lang}{r.when ? `, ${r.when}` : ""}</span></li>
        {/each}
      </ul>
    </section>

    <section aria-labelledby="h-skills">
      <h2 id="h-skills">What I've used, and where</h2>
      <dl class="used">
        {#each usedFor as [k, v]}<div><dt>{k}</dt><dd>{v}</dd></div>{/each}
      </dl>
      <p class="also-used">Also: {alsoUsed.join(", ")}.</p>
    </section>
  </div>
  <footer class="ed-foot">{@render switcher("pointer")}</footer>
</div>

<!-- ═════════ TOUCH: six things, one per screen ═════════ -->
<div class="ed ed--touch" data-ed="touch">
  <section class="screen screen--addr" aria-labelledby="t-addr">
    <h1 class="visually-hidden">{P.name}</h1>
    <h2 id="t-addr" class="t-big" data-flip-id="addr">{unstable.address}</h2>
    <button type="button" class="t-btn" data-copy={unstable.address}><span data-copy-label>Copy address</span></button>
    <p class="t-text t-text--small">On console, add PlayUnstableMC as a friend.</p>
  </section>
  <section class="screen" aria-labelledby="t-discord">
    <h2 id="t-discord" class="t-mid">The Discord</h2>
    <a class="t-btn t-btn--solid" href={discordUrl} rel="noopener">Join discord.gg/joinunstable</a>
    <figure class="t-card">
      <img src={asset("/media/promo-discord-card.webp")} width="1080" height="1080" alt="UnstableMC promo card: the UnstableMC logo, discord.gg/joinunstable, Join the Discord!" loading="lazy" />
      <figcaption>Card by ezals / UnstableMC.</figcaption>
    </figure>
  </section>
  <section class="screen" aria-labelledby="t-me">
    <h2 id="t-me" class="t-mid" data-flip-id="name">{P.name}</h2>
    <p class="t-text">I make the plugins for {unstable.name} and keep its servers running. Since December I also sell hosting at {sylant.place}.</p>
  </section>
  <section class="screen" aria-labelledby="t-news">
    <h2 id="t-news" class="t-mid">November 2026</h2>
    <p class="t-text">{unstable.name} moved to new hosting, and the Discord reached 1,065 members on the 7th.</p>
  </section>
  <section class="screen" aria-labelledby="t-mail">
    <h2 id="t-mail" class="t-mid">Email</h2>
    <a class="t-big t-link t-mail" href={contact.email.u} data-flip-id="email">{contact.email.v}</a>
  </section>
  <section class="screen screen--last" aria-labelledby="t-all">
    <h2 id="t-all" class="t-mid">Everything else</h2>
    <a class="t-btn" href="?edition=pointer#record" data-edition-set="pointer" onclick={(ev) => { ev.preventDefault(); api?.choose("pointer"); }}>Open the full record</a>
    <footer class="ed-foot">{@render switcher("touch")}</footer>
  </section>
</div>

<!-- ═════════ CONTROLLER: four items ═════════ -->
<div class="ed ed--controller" data-ed="controller">
  <h1 class="c-name" data-flip-id="name">{P.name}</h1>
  <ul class="c-menu" role="menu" aria-label="Menu">
    <li role="none">
      <button type="button" role="menuitem" class="c-item" data-c="play" aria-describedby="c-play">
        <span class="c-label">Play</span>
        <span class="c-line" id="c-play"><span data-flip-id="addr">{unstable.address}</span>, or add PlayUnstableMC as a friend on console. <span class="c-act" data-copy-label>Pick it to copy the address.</span></span>
      </button>
    </li>
    <li role="none">
      <button type="button" role="menuitem" class="c-item" data-c="who" aria-describedby="c-who">
        <span class="c-label">Who I am</span>
        <span class="c-line" id="c-who">Lead developer on {unstable.name}. My first server was {smp.name}.</span>
      </button>
    </li>
    <li role="none">
      <button type="button" role="menuitem" class="c-item" data-c="work" aria-describedby="c-work">
        <span class="c-label">Work with me</span>
        <span class="c-line" id="c-work">Plugins in Java or Skript, or a hosting plan through {sylant.place}.</span>
      </button>
    </li>
    <li role="none">
      <button type="button" role="menuitem" class="c-item" data-c="contact" aria-describedby="c-contact">
        <span class="c-label">Contact</span>
        <span class="c-line" id="c-contact"><span data-flip-id="email">{contact.email.v}</span>, or {contact.discord.v} on Discord.</span>
      </button>
    </li>
  </ul>
  <p class="c-hint">{hasPad ? "D-pad to move, bottom face button to pick." : "Arrow keys to move, Enter to pick."}</p>
  <footer class="ed-foot">{@render switcher("controller")}</footer>
  <div class="c-ring" aria-hidden="true"></div>
</div>

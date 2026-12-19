// Build-time renderer: every word of the page is in the initial HTML, and the
// default colour scheme is baked into <head>, so nothing waits on script.
import { readFileSync } from "node:fs";
import data from "../../shared/portfolio.json" with { type: "json" };
import { schemeCss, swatch, STYLES } from "./scheme";
import { WALLS, shapePolygon } from "./walls";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Material Symbols (Rounded, 400), inlined. */
function icon(name: string) {
  const svg = readFileSync(
    new URL(`../node_modules/@material-symbols/svg-400/rounded/${name}.svg`, import.meta.url),
    "utf8",
  );
  const d = /d="([^"]+)"/.exec(svg)![1];
  return `<svg class="i" viewBox="0 -960 960 960" aria-hidden="true"><path d="${d}"/></svg>`;
}

type Contact = [string, string, string?];
const contact = data.contact as Contact[];
const get = (k: string) => contact.find((c) => c[0] === k)!;
const email = get("email");
const github = get("github");
const discord = get("discord");
const [unstable, bricksmp] = data.projects;
const address = unstable.address ?? "play.unstablemc.gg";
const invite = unstable.links?.find((l) => l[0] === "discord")?.[1] ?? "";

export const DEFAULT = { wall: WALLS[0].id, seed: WALLS[0].seeds[0], style: "tonal" as const };

const NAV: [string, string, string][] = [
  ["top", "Overview", "home"],
  ["projects", "Projects", "dns"],
  ["experience", "Experience", "work"],
  ["about", "About", "person"],
];

const nav = (cls: string) => `
  <nav class="${cls}" aria-label="Sections">
    ${NAV.map(
      ([id, label, ic], i) =>
        `<a href="#${id}" class="nav-item"${i === 0 ? ' aria-current="location"' : ""}><span class="pill">${icon(ic)}</span><span class="nav-label">${label}</span></a>`,
    ).join("")}
  </nav>`;

const identity = `
  <a href="#top" class="me">
    <img src="./w/pfp-192.webp" alt="" width="48" height="48" />
    <span><strong>brick_bread</strong><span>he/they</span></span>
  </a>`;

const modeButton = `
  <button type="button" class="icon-btn mode" aria-label="Switch light and dark" title="Switch light and dark">
    <span class="to-dark">${icon("dark_mode")}</span><span class="to-light">${icon("light_mode")}</span>
  </button>`;


function picker() {
  const walls = WALLS.map(
    (w, i) => `
      <button type="button" class="wall" data-wall="${w.id}" aria-pressed="${i === 0}" style="--shape:${shapePolygon(w.shape)}">
        <img src="./w/${w.file}-240.webp" alt="" loading="lazy" style="object-position:${w.focus}" />
        <span>${esc(w.name)}</span>
      </button>`,
  ).join("");
  return `
<dialog class="sheet" id="picker" aria-labelledby="picker-title">
  <form method="dialog" class="sheet-in">
    <span class="handle" aria-hidden="true"></span>
    <div class="sheet-head">
      <h2 id="picker-title">Wallpaper and style</h2>
      <button class="icon-btn" value="close" aria-label="Close">${icon("close")}</button>
    </div>
    <p class="hint">Every colour on this page comes from the wallpaper. Pick one, then pick which of its colours leads.</p>
    <div class="walls" role="group" aria-label="Wallpaper">${walls}</div>
    <h3 id="colors-title">Wallpaper colours</h3>
    <div class="swatches" role="group" aria-labelledby="colors-title">${swatchesHtml(WALLS[0].seeds, DEFAULT.seed, DEFAULT.style)}</div>
    <h3>Style</h3>
    <div class="segmented" role="group" aria-label="Style">
      ${STYLES.map(([id, label], i) => `<button type="button" data-style="${id}" aria-pressed="${i === 0}">${icon("check")}${label}</button>`).join("")}
    </div>
    <h3>Theme</h3>
    <div class="segmented" role="group" aria-label="Theme">
      ${["system", "light", "dark"].map((m) => `<button type="button" data-mode="${m}" aria-pressed="${m === "dark"}">${icon("check")}${m[0].toUpperCase() + m.slice(1)}</button>`).join("")}
    </div>
    <label class="any">
      <span>Or any colour</span>
      <input type="color" value="${DEFAULT.seed}" />
    </label>
  </form>
</dialog>`;
}

/** Default swatches for the first wallpaper, so the sheet is right before script runs. */
export function swatchesHtml(seeds: string[], selected: string, style: Parameters<typeof swatch>[1]) {
  return seeds
    .map((seed, i) => {
      const [a, b, c] = swatch(seed, style);
      return `<button type="button" class="sw" data-seed="${seed}" aria-pressed="${seed === selected}" aria-label="Colour ${i + 1}" style="--a:${a};--b:${b};--c:${c}">${icon("check")}</button>`;
    })
    .join("");
}

export function headCss() {
  return schemeCss(DEFAULT.seed, DEFAULT.style);
}

export function render() {
  const w0 = WALLS[0];
  const exp = data.experience.filter((e) => e.place !== bricksmp.name); // brickSMP is a line in the UnstableMC card
  const skills = [...(data.skills as [string, string[]][]).flatMap(([, l]) => l), "Claude Code"];
  const plugins = ["UnstableKoth", "UnstableJobs", "UnstableTranslate", "UnstableLootDrops", "UnstableCrates", "UnstableVillagers"];
  const umcJob = exp.find((e) => e.place === "UnstableMC")!;
  const sylantJob = exp.find((e) => e.place === "Sylant")!;

  return `
<a class="skip" href="#main">Skip to content</a>
<div class="shell">
  <aside class="rail" aria-label="Profile and navigation">
    ${identity}
    ${nav("rail-nav")}
    <div class="rail-tools">
      ${modeButton}
    </div>
  </aside>

  <header class="topbar">
    ${identity}
    <div class="topbar-tools">
      ${modeButton}
    </div>
  </header>

  <main id="main" tabindex="-1">
    <section id="top" class="hero" aria-labelledby="name">
      <div class="hero-copy">
        <h1 id="name">brick_bread<span class="dot">.</span></h1>
        <p class="lead">I write the plugins people play on at UnstableMC, and I keep the machine under them running.</p>
        <div class="actions">
          <a class="btn filled" href="${esc(email[2] ?? "")}">${icon("mail")}Email me</a>
          <button type="button" class="live-chip" data-copy="${esc(address)}" data-copied="Copied ${esc(address)}" hidden>
            <span class="pulse" aria-hidden="true"></span><span class="live-text"></span><span class="swap-icon">${icon("content_copy")}${icon("check")}</span>
          </button>
        </div>
      </div>
      <figure class="hero-art">
        <button type="button" class="art" data-open-picker aria-haspopup="dialog" aria-label="Change the wallpaper the page takes its colours from" style="--shape:${shapePolygon(w0.shape)};--shape-0:${shapePolygon([w0.shape[0], 0])}">
          <img src="./w/${w0.file}-1000.webp" alt="${esc(w0.alt)}" width="1000" height="1000" style="object-position:${w0.focus}" />
        </button>
      </figure>
    </section>

    <section id="projects" class="section" aria-labelledby="projects-h">
      <h2 id="projects-h">What I've made<span class="dot">.</span></h2>
      <div class="server-grid">
        <article class="card feature">
          <img class="cover" src="./w/spawn-1200.webp" width="1200" height="631" loading="lazy" alt="UnstableMC's spawn from the ground: a grey cathedral, trees and a gold tower under a blue sky" />
          <div class="card-body">
            <p class="when">${esc(unstable.when)}</p>
            <h3>${esc(unstable.name)}</h3>
            <p>A Minecraft network for Java, Bedrock and console players. I co-own it, write its plugins and run the self-hosted machine it lives on. Before it I ran brickSMP (2024 to 2026), my first server, which I started after one I played on shut down.</p>
            <div class="card-actions">
              <button type="button" class="address" data-copy="${esc(address)}" data-copied="Copied ${esc(address)}">
                <code>${esc(address)}</code><span class="swap-icon">${icon("content_copy")}${icon("check")}</span><span class="vh">Copy the server address</span>
              </button>
              <a class="btn tonal" href="${esc(invite)}" rel="noopener">Join the Discord${icon("arrow_outward")}</a>
            </div>
          </div>
        </article>
        <article class="card stats" aria-label="UnstableMC in numbers">
          <div class="stat">
            <p class="big">58</p>
            <p>players online at once, our peak at the SMP launch on 14 Nov 2026</p>
          </div>
          <div class="stat">
            <p class="big" data-discord="members">1,065</p>
            <p>Discord members<span data-discord="sub"> by 7 Nov 2026</span></p>
          </div>
        </article>
      </div>
    </section>

    <section id="notch" class="section" data-nav="projects" aria-label="Notch">
      <article class="card notch">
        <div class="card-body">
          <p class="when">Since October 2026</p>
          <h3>Notch</h3>
          <p>A dynamic notch for Windows 11: a small pill at the top of the screen that opens to show music, a timer and your coding agents. Written in C#, open source under MIT.</p>
          <div class="card-actions">
            <a class="btn tonal" href="https://github.com/Brick-Bread/WNotch" rel="noopener">Source on GitHub${icon("arrow_outward")}</a>
          </div>
        </div>
        <div class="notch-demo" aria-hidden="true">
          <div class="desk">
            <div class="np-pill open">
              <div class="pill-closed"><span class="eq"><i></i><i></i><i></i><i></i></span><span class="pill-time">25:00</span></div>
              <div class="pill-open">
                <div class="tile music"><span class="label">Now playing</span><span class="art-sq"></span><span class="bar"><i></i></span><span class="controls"><b></b><b class="play"></b><b></b></span></div>
                <div class="tile timer"><span class="label">Timer</span><span class="big-t">25:00</span><span class="chips-row"><em>Pomodoro</em><em>5 min</em><em>15 min</em></span></div>
                <div class="tile agents"><span class="label">Agents</span><span class="agent"><span class="dot-live"></span>Claude Code</span><span class="agent"><span class="dot-idle"></span>Codex</span></div>
              </div>
            </div>
          </div>
        </div>
      </article>
    </section>

    <section id="experience" class="section" aria-labelledby="experience-h">
      <h2 id="experience-h">Experience<span class="dot">.</span></h2>
      <ol class="xp-line" aria-label="Timeline">
        <li style="--i:0"><span class="xp-when">2024</span><span class="xp-what">Started brickSMP, my first server</span></li>
        <li style="--i:1"><span class="xp-when">Sep 2026</span><span class="xp-what">Co-owner of UnstableMC</span></li>
        <li style="--i:2"><span class="xp-when">14 Nov 2026</span><span class="xp-what">SMP launch, 58 online at once</span></li>
        <li style="--i:3"><span class="xp-when">Dec 2026</span><span class="xp-what">Joined Sylant, now sales manager</span></li>
      </ol>
      <div class="xp-grid">
        <article class="xp xp-umc">
          <img class="xp-logo" src="./w/unstablemc-logo.webp" width="520" height="160" alt="UnstableMC" loading="lazy" />
          <div class="xp-head">
            <h3>${esc(umcJob.title)}</h3>
            <p class="xp-date">${esc(umcJob.when)}</p>
          </div>
          <p class="xp-text">${esc(umcJob.points[0])} ${esc(umcJob.points[1] ?? "")}</p>
          <div class="xp-count"><span class="xp-num">75</span><span>plugins so far, written with Claude Code</span></div>
          <ul class="xp-plugins" aria-label="Some of the plugins">${plugins.map((n, i) => `<li style="--i:${i}">${n}</li>`).join("")}</ul>
        </article>
        <article class="xp xp-sylant">
          <span class="xp-badge" aria-hidden="true" style="clip-path:${shapePolygon([8, 0.09])}">${icon("storefront")}</span>
          <div class="xp-head">
            <h3>${esc(sylantJob.title)}</h3>
            <p class="xp-date">${esc(sylantJob.when)}</p>
          </div>
          <p class="xp-place">Sylant, a Minecraft and VPS hosting company</p>
          <p class="promo">${icon("trending_up")}Promoted from sales representative</p>
          <p class="xp-text">${esc(sylantJob.points[0])}</p>
        </article>
      </div>
    </section>

    <section id="about" class="section about" aria-labelledby="about-h">
      <h2 id="about-h">About me<span class="dot">.</span></h2>
      <div class="about-copy">
        <p>${esc(data.about[0].replace(/^Hi, I'm brick_bread\. /, ""))} The game box has 16 cores and 62 GB of RAM, and every game server on it runs in its own Docker container.</p>
        <p>I'm good at working with Claude, and I use it for most of what I build, this page included.</p>
      </div>
      <ul class="chips skills" aria-label="What I use">${skills.map((k, i) => `<li class="chip" style="--i:${i}">${esc(k)}</li>`).join("")}</ul>
      <footer class="site-foot">
        <div>
          <p class="foot-name">brick_bread<span class="dot">.</span></p>
          <ul class="foot-links">
            <li><a href="${esc(email[2] ?? "")}">${esc(email[1])}</a></li>
            <li><a href="${esc(github[2] ?? "")}" rel="noopener">GitHub</a></li>
            <li><button type="button" data-copy="${esc(discord[1])}" data-copied="Copied my Discord username">Discord: ${esc(discord[1])}</button></li>
          </ul>
          <p class="legal">Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft. Wallpapers other than my skin are UnstableMC's, the trailer shots by ezals.</p>
        </div>
        <a class="btn tonal top" href="#top">${icon("arrow_upward")}Back to top</a>
      </footer>
    </section>

  </main>

  ${nav("bar-nav")}
</div>
${picker()}
<div class="snackbar" role="status" aria-live="polite"></div>`;
}

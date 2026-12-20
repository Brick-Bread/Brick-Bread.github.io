// Build-time renderer: every word of the page is in the initial HTML, and the
// default colour scheme is baked into <head>, so nothing waits on script.
import { readFileSync } from "node:fs";
import data from "../../shared/portfolio.json" with { type: "json" };
import { schemeCss, swatch, STYLES } from "./scheme";
import { WALLS, shapePolygon } from "./walls";
import * as si from "simple-icons";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type SimpleIcon = { path: string; hex: string };
/** Brand logos: simple-icons (CC0) by key, PaperMC's own SVGs (MIT) by file name. */
function brand(key: string): { svg: string; hex: string } {
  const ic = (si as unknown as Record<string, SimpleIcon>)[key];
  if (ic) return { svg: `<svg class="bi" viewBox="0 0 24 24" aria-hidden="true"><path d="${ic.path}"/></svg>`, hex: `#${ic.hex}` };
  const raw = readFileSync(new URL(`../logos/${key}.svg`, import.meta.url), "utf8")
    .replace(/<\?xml[^>]*>/, "")
    .replace(/<svg/, '<svg class="bi" aria-hidden="true"');
  return { svg: raw, hex: "#4f9cf9" };
}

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
// brick_bread's Discord friend invite. These expire after 7 days; main.ts checks it and
// falls back to copying the username when it has expired.
const FRIEND_INVITE = "https://discord.gg/AuRzWeZB";

export const DEFAULT = { wall: WALLS[0].id, seed: WALLS[0].seeds[0], style: "tonal" as const };

const NAV: [string, string, string][] = [
  ["top", "Overview", "home"],
  ["projects", "Projects", "dns"],
  ["experience", "Experience", "work"],
  ["about", "About", "person"],
  ["contact", "Contact", "mail"],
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

const TOOL_LOGOS: Record<string, string> = {
  Java: "siOpenjdk", Python: "siPython", JavaScript: "siJavascript", TypeScript: "siTypescript",
  Paper: "paper", Folia: "folia", Velocity: "velocity", Linux: "siLinux", Docker: "siDocker",
  nginx: "siNginx", Tailscale: "siTailscale", MariaDB: "siMariadb", HTML: "siHtml5", CSS: "siCss",
  Astro: "siAstro", "Claude Code": "siClaude",
};
const TOOL_ICONS: Record<string, string> = { Skript: "description", Bedrock: "devices" };

/** A brand colour that stays readable on the dark theme, else the theme's primary. */
function hoverColour(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  return lum < 0.3 ? "var(--md-primary)" : hex;
}

function toolTile(name: string, i: number) {
  let art = "";
  let colour = "var(--md-primary)";
  if (name === "Minestom") art = `<span class="bi bi-img" style="-webkit-mask-image:url(./w/minestom.png);mask-image:url(./w/minestom.png)"></span>`;
  else if (TOOL_LOGOS[name]) {
    const b = brand(TOOL_LOGOS[name]);
    art = b.svg;
    colour = hoverColour(b.hex);
  } else art = icon(TOOL_ICONS[name] ?? "code");
  return `<li class="tool" style="--i:${i};--brand:${colour}">${art}<span>${esc(name)}</span></li>`;
}

export function render() {
  const w0 = WALLS[0];
    const groupNames: Record<string, string> = { languages: "Languages", minecraft: "Minecraft", infra: "Infrastructure", web: "Web and AI" };
  const toolGroups = (data.skills as [string, string[]][]).map(
    ([k, l]) => [groupNames[k] ?? k, k === "web" ? [...l, "Claude Code"] : l] as [string, string[]],
  );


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
          <a class="btn filled" href="${FRIEND_INVITE}" rel="noopener" data-friend-invite data-username="${esc(discord[1])}">${icon("chat")}DM me on Discord</a>
          <a class="btn tonal" href="${esc(email[2] ?? "")}">${icon("mail")}Email me</a>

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
          <button type="button" class="live-chip" data-copy="${esc(address)}" data-copied="Copied ${esc(address)}" hidden>
            <span class="pulse" aria-hidden="true"></span><span class="live-text"></span><span class="swap-icon">${icon("content_copy")}${icon("check")}</span>
          </button>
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
      <ul class="xp-tiles">
        <li class="xt">
          <div class="xt-art xt-umc"><img src="./w/unstablemc-logo.webp" width="640" height="196" loading="lazy" alt="UnstableMC" /></div>
          <div class="xt-body">
            <p class="xt-co">UnstableMC <span>Sep 2026 to now</span></p>
            <h3>Co-owner and lead developer</h3>
            <p>I build the plugins players use every day, from King of the Hill to jobs, quests and chat translation. 75 so far. I also run the machine underneath, with every game server in its own Docker container.</p>
          </div>
        </li>
        <li class="xt">
          <div class="xt-art xt-sylant"><span class="logo-mask" role="img" aria-label="Sylant"></span></div>
          <div class="xt-body">
            <p class="xt-co">Sylant <span>Dec 2026 to now</span></p>
            <h3>Sales manager</h3>
            <p>Sylant is a Minecraft and VPS host. I joined in sales and was promoted to manager. I help server owners find hosting that fits what they're running.</p>
          </div>
        </li>
        <li class="xt">
          <div class="xt-art xt-shape xt-past"><span style="clip-path:${shapePolygon([5, 0.13])}">${icon("flag")}</span></div>
          <div class="xt-body">
            <p class="xt-co">brickSMP <span>2024 to 2026</span></p>
            <h3>Owner</h3>
            <p>My first server. I started it after the one I played on shut down, and it's where I learned Minecraft development.</p>
          </div>
        </li>
      </ul>
    </section>

    <section id="about" class="section about" aria-labelledby="about-h">
      <h2 id="about-h">About me<span class="dot">.</span></h2>
      <div class="ab-grid">
        <figure class="ab-art">
          <img src="./w/about-skin.webp" width="520" height="941" loading="lazy" alt="brick_bread's Minecraft skin, full body, lit purple" />
        </figure>
        <div class="ab-body">
          <p class="ab-lead">I build and run Minecraft servers: the plugins players use, and the machines underneath them.</p>
          <p>It started when a server I used to play on shut down. I made my own, brickSMP, to replace it, and that pulled me into Minecraft development. Now I co-own UnstableMC and run sales at Sylant. I'm also good at working with Claude, and this page was built with it.</p>
          <div class="tool-groups">${toolGroups
            .map(([label, list], g) => `<div class="tool-row"><p class="tool-label">${label}</p><ul class="tools-grid" aria-label="${label}">${list.map((n, i) => toolTile(n, g * 5 + i)).join("")}</ul></div>`)
            .join("")}</div>
        </div>
      </div>
    </section>

    <section id="contact" class="section contact" aria-labelledby="contact-h">
      <h2 id="contact-h">Contact me<span class="dot">.</span></h2>
      <p class="ct-lead">The quickest way to reach me is a DM on Discord. Email works too, it just takes me longer to reply.</p>
      <div class="ct-grid">
        <a class="ct-card ct-discord" href="${FRIEND_INVITE}" rel="noopener" data-friend-invite data-username="${esc(discord[1])}">
          <span class="ct-top"><span class="ct-icon">${brand("siDiscord").svg}</span><span class="ct-badge">Fastest reply</span></span>
          <span class="ct-kind">Discord</span>
          <span class="ct-handle">${esc(discord[1])}</span>
          <span class="ct-action" data-invite-label>${icon("person_add")}Add me as a friend, then send a DM</span>
        </a>
        <a class="ct-card ct-email" href="${esc(email[2] ?? "")}">
          <span class="ct-top"><span class="ct-icon">${brand("siProtonmail").svg}</span></span>
          <span class="ct-kind">Email</span>
          <span class="ct-handle">${esc(email[1])}</span>
          <span class="ct-action">${icon("arrow_outward")}Write me an email</span>
        </a>
      </div>
      <p class="ct-more">Or add me by username: <button type="button" class="ct-copy" data-copy="${esc(discord[1])}" data-copied="Copied ${esc(discord[1])}">${esc(discord[1])}${icon("content_copy")}</button>. My code is on <a class="gh" href="${esc(github[2] ?? "")}" rel="noopener">${brand("siGithub").svg}GitHub as Brick-Bread</a>.</p>
      <footer class="site-foot slim">
        <p class="legal">Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft. Wallpapers other than my skin are UnstableMC's, the trailer shots by ezals.</p>
        <a class="btn text top" href="#top">${icon("arrow_upward")}Back to top</a>
      </footer>
    </section>

  </main>

  ${nav("bar-nav")}
</div>
${picker()}
<div class="snackbar" role="status" aria-live="polite"></div>`;
}

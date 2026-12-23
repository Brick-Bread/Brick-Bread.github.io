// Build-time renderer: every word of the page is in the initial HTML, and the
// default colour scheme is baked into <head>, so nothing waits on script.
import { readFileSync } from "node:fs";
import data from "../../shared/portfolio.json" with { type: "json" };
import { schemeCss, swatch } from "./scheme";
import { WALLS, shapePolygon } from "./walls";
import * as si from "simple-icons";
import copy from "./copy.json" with { type: "json" };

/** Body text lives in copy.json so it can be edited without touching the layout. */
const T = (k: keyof typeof copy) => copy[k].text;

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
const DUNGEONS_ADDRESS = "dungeons.minekeep.gg";
const address = unstable.address ?? "play.unstablemc.gg";
const invite = unstable.links?.find((l) => l[0] === "discord")?.[1] ?? "";
// brick_bread's Discord profile, by user ID, so it never expires (friend invites do).
const DISCORD_PROFILE = "https://discord.com/users/533350814945640456";

export const DEFAULT = { wall: WALLS[0].id, seed: WALLS[0].seeds[0] };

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
      <h2 id="picker-title">Wallpaper</h2>
      <button class="icon-btn" value="close" aria-label="Close">${icon("close")}</button>
    </div>
    <p class="hint">Every colour on this page comes from the wallpaper. Pick one, then pick which of its colours leads.</p>
    <div class="walls" role="group" aria-label="Wallpaper">${walls}</div>
    <h3 id="colors-title">Wallpaper colours</h3>
    <div class="swatches" role="group" aria-labelledby="colors-title">${swatchesHtml(WALLS[0].seeds, DEFAULT.seed)}</div>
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
export function swatchesHtml(seeds: string[], selected: string) {
  return seeds
    .map((seed, i) => {
      const [a, b, c] = swatch(seed);
      return `<button type="button" class="sw" data-seed="${seed}" aria-pressed="${seed === selected}" aria-label="Colour ${i + 1}" style="--a:${a};--b:${b};--c:${c}">${icon("check")}</button>`;
    })
    .join("");
}

export function headCss() {
  return schemeCss(DEFAULT.seed);
}

const TOOL_LOGOS: Record<string, string> = {
  Java: "siOpenjdk", Python: "siPython", JavaScript: "siJavascript", TypeScript: "siTypescript",
  Paper: "paper", Folia: "folia", Velocity: "velocity", Linux: "siLinux", Docker: "siDocker",
  nginx: "siNginx", Tailscale: "siTailscale", MariaDB: "siMariadb", "C#": "siDotnet", "HTML/CSS": "siHtml5",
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
    <a href="#top" class="me">
      <img src="./w/pfp-192.webp" alt="" width="48" height="48" />
      <span><strong>brick_bread</strong><span class="tb-sub" aria-live="off">he/they</span></span>
    </a>
    <div class="topbar-tools">
      ${modeButton}
    </div>
  </header>

  <main id="main" tabindex="-1">
    <section id="top" class="hero" aria-labelledby="name">
      <div class="hero-copy">
        <h1 id="name">brick_bread<span class="dot">.</span></h1>
        <p class="lead">${esc(T("hero.lead"))}</p>
        <div class="actions">
          <a class="btn filled" href="${DISCORD_PROFILE}" rel="noopener">${icon("chat")}DM me on Discord</a>
          <a class="btn tonal" href="${esc(email[2] ?? "")}">${icon("mail")}Email me</a>

        </div>
      </div>
      <figure class="hero-art">
        <button type="button" class="art" data-open-picker aria-haspopup="dialog" aria-label="Change the wallpaper the page takes its colours from" style="--shape:${shapePolygon(w0.shape)};--shape-0:${shapePolygon([w0.shape[0], 0])}">
          <img src="./w/${w0.file}-1000.webp" srcset="./w/${w0.file}-520.webp 520w, ./w/${w0.file}-1000.webp 1000w" sizes="(max-width: 899px) 60vw, 440px" alt="${esc(w0.alt)}" width="1000" height="1000" style="object-position:${w0.focus}" />
        </button>
      </figure>
    </section>

    <section id="projects" class="section" aria-labelledby="projects-h">
      <h2 id="projects-h">What I've made<span class="dot">.</span></h2>
      <div class="pj-grid">
        <article class="card pj pj-umc">
          <div class="pj-media"><img src="./w/spawn-1200.webp" srcset="./w/spawn-640.webp 640w, ./w/spawn-1200.webp 1200w" sizes="(max-width: 899px) 92vw, 30vw" width="1200" height="631" loading="lazy" alt="UnstableMC's spawn from the ground: a grey cathedral, trees and a gold tower under a blue sky" /></div>
          <div class="pj-body">
            <p class="when">${esc(unstable.when)}</p>
            <h3>${esc(unstable.name)}</h3>
            <p>${esc(T("projects.unstablemc"))}</p>
            <div class="card-actions">
              <button type="button" class="address" data-copy="${esc(address)}" data-copied="Copied ${esc(address)}">
                <code>${esc(address)}</code><span class="swap-icon">${icon("content_copy")}${icon("check")}</span><span class="vh">Copy the server address</span>
              </button>
              <a class="btn tonal" href="${esc(invite)}" rel="noopener">Join the Discord${icon("arrow_outward")}</a>
            </div>
          </div>
        </article>
        <article class="card pj pj-dungeons">
          <div class="pj-media"><img src="./w/dungeons-1200.webp" srcset="./w/dungeons-640.webp 640w, ./w/dungeons-1200.webp 1200w" sizes="(max-width: 899px) 92vw, 40vw" width="1200" height="675" loading="lazy" alt="The Dungeons logo over a party of four facing the Cinder King, a huge armoured boss with a burning sword" /></div>
          <div class="pj-body">
            <p class="when">Since December 2026</p>
            <h3>Dungeons</h3>
            <p>${esc(T("projects.dungeons"))}</p>
            <div class="card-actions">
              <button type="button" class="address" data-copy="${DUNGEONS_ADDRESS}" data-copied="Copied ${DUNGEONS_ADDRESS}">
                <code>${DUNGEONS_ADDRESS}</code><span class="swap-icon">${icon("content_copy")}${icon("check")}</span><span class="vh">Copy the server address</span>
              </button>
            </div>
          </div>
        </article>
        <article class="card pj pj-notch">
          <div class="pj-media">
            <img src="./w/notch-1100.webp" srcset="./w/notch-640.webp 640w, ./w/notch-1100.webp 1100w" sizes="(max-width: 899px) 84vw, 30vw" width="1100" height="553" loading="lazy" alt="Notch open at the top of the screen, showing the song that's playing, a timer and a calendar" />
          </div>
          <div class="pj-body">
            <p class="when">Oct 2026 · 1,300+ downloads</p>
            <h3>Notch</h3>
            <p>${esc(T("projects.notch"))}</p>
            <div class="card-actions">
              <a class="btn tonal" href="https://github.com/Brick-Bread/WNotch/releases/latest" rel="noopener">${icon("download")}Download</a>
              <a class="btn text" href="https://github.com/Brick-Bread/WNotch" rel="noopener">Source${icon("arrow_outward")}</a>
            </div>
          </div>
        </article>
        <article class="card pj pj-mtv">
          <div class="pj-media"><img src="./w/materialtv-1200.webp" srcset="./w/materialtv-640.webp 640w, ./w/materialtv-1200.webp 1200w" sizes="(max-width: 899px) 92vw, 30vw" width="1200" height="675" loading="lazy" alt="MaterialTV's screensaver on a TV: a large clock over soft purple shapes, with weather and countdown chips" /></div>
          <div class="pj-body">
            <p class="when">Since November 2026</p>
            <h3>MaterialTV</h3>
            <p>${esc(T("projects.materialtv"))}</p>
            <div class="card-actions">
              <a class="btn tonal" href="https://github.com/Brick-Bread/MaterialTV" rel="noopener">Source on GitHub${icon("arrow_outward")}</a>
            </div>
          </div>
        </article>
      </div>
      <div class="st-strip" aria-label="UnstableMC in numbers">
        <div class="st st-live" hidden>
          <p class="st-n"><span class="pulse" aria-hidden="true"></span><span data-live-n></span></p>
          <p class="st-l">playing on UnstableMC <span data-live-when></span></p>
        </div>
        <div class="st">
          <p class="st-n">58</p>
          <p class="st-l">${esc(T("stats.peak"))}</p>
        </div>
        <div class="st">
          <p class="st-n" data-discord="members">1,065</p>
          <p class="st-l">Discord members<span data-discord="sub"> by 7 Nov 2026</span></p>
        </div>
      </div>
    </section>

    <section id="experience" class="section" aria-labelledby="experience-h">
      <h2 id="experience-h">Experience<span class="dot">.</span></h2>
      <ul class="xp-tiles">
        <li class="xt">
          <div class="xt-art xt-umc"><img src="./w/unstablemc-logo.webp" width="640" height="196" loading="lazy" alt="UnstableMC" /></div>
          <div class="xt-body">
            <p class="xt-co">UnstableMC <span>Sep 2026 to now</span></p>
            <h3>Co-owner and lead developer</h3>
            <p>${esc(T("experience.unstablemc"))}</p>
          </div>
        </li>
        <li class="xt">
          <div class="xt-art xt-sylant"><span class="logo-mask" role="img" aria-label="Sylant"></span></div>
          <div class="xt-body">
            <p class="xt-co">Sylant <span>Dec 2026 to now</span></p>
            <h3>Sales manager</h3>
            <p>${esc(T("experience.sylant"))}</p>
          </div>
        </li>
        <li class="xt">
          <div class="xt-art xt-photo"><img src="./w/bricksmp-1000.webp" srcset="./w/bricksmp-560.webp 560w, ./w/bricksmp-1000.webp 1000w" sizes="(max-width: 899px) 92vw, 340px" width="1000" height="526" loading="lazy" alt="brickSMP at sunset: a river bank with trees and a giant red mushroom" /></div>
          <div class="xt-body">
            <p class="xt-co">brickSMP <span>2024 to 2026</span></p>
            <h3>Owner</h3>
            <p>${esc(T("experience.bricksmp"))}</p>
          </div>
        </li>
      </ul>
    </section>

    <section id="about" class="section about" aria-labelledby="about-h">
      <h2 id="about-h">About me<span class="dot">.</span></h2>
      <div class="ab-grid">
        <figure class="ab-art sk-frame">
          <img class="sk-still" src="./w/about-skin.webp" width="520" height="941" loading="lazy" alt="brick_bread's Minecraft skin, dark hair and a dark hoodie, lit purple" />
          <canvas class="sk-canvas" aria-hidden="true"></canvas>
          <span class="sk-px" style="--px:8%;--py:22%;--pd:0s"></span><span class="sk-px" style="--px:86%;--py:14%;--pd:-2s"></span><span class="sk-px" style="--px:12%;--py:70%;--pd:-4s"></span><span class="sk-px" style="--px:90%;--py:64%;--pd:-1s"></span><span class="sk-px" style="--px:78%;--py:84%;--pd:-3s"></span>
        </figure>
        <div class="ab-body">
          <p class="ab-lead">${esc(T("about.lead"))}</p>
          <p>${esc(T("about.story"))}</p>
          <div class="tool-groups">${toolGroups
            .map(([label, list], g) => `<div class="tool-row"><p class="tool-label">${label}</p><ul class="tools-grid" aria-label="${label}">${list.map((n, i) => toolTile(n, g * 5 + i)).join("")}</ul></div>`)
            .join("")}</div>
        </div>
      </div>
    </section>

    <section id="contact" class="section contact" aria-labelledby="contact-h">
      <h2 id="contact-h">Contact me<span class="dot">.</span></h2>
      <p class="ct-lead">${esc(T("contact.lead"))}</p>
      <div class="ct-grid">
        <a class="ct-card ct-discord" href="${DISCORD_PROFILE}" rel="noopener">
          <span class="ct-top"><span class="ct-icon">${brand("siDiscord").svg}</span><span class="ct-badge">Fastest reply</span></span>
          <span class="ct-kind">Discord</span>
          <span class="ct-handle">${esc(discord[1])}</span>
          <span class="ct-action">${icon("person_add")}Open my profile and send a DM</span>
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

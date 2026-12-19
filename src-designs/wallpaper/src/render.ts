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
  ["work", "Work", "work"],
  ["tools", "Tools", "code"],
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
  const exp = data.experience.filter((e) => e.place !== bricksmp.name); // brickSMP has its own card
  const skills = [...(data.skills as [string, string[]][]), ["ai", ["Claude", "Claude Code"]] as [string, string[]]];
  const skillNotes: Record<string, string> = {
    languages: "Java and Skript for UnstableMC's plugins.",
    minecraft: "The server software UnstableMC and my test servers run on.",
    infra: "The machines underneath: one Docker container per game server.",
    web: "This site, and the UnstableMC and BrickWorks sites.",
    ai: "Most of what I build, with a tab for it in Notch.",
  };
  const skillNames: Record<string, string> = {
    languages: "Languages",
    minecraft: "Minecraft",
    infra: "Infrastructure",
    web: "Web",
    ai: "AI",
  };

  return `
<a class="skip" href="#main">Skip to content</a>
<div class="shell">
  <aside class="rail" aria-label="Profile and navigation">
    ${identity}
    ${nav("rail-nav")}
    <section class="now-card" aria-labelledby="now-h">
      <h2 id="now-h">Right now</h2>
      <ul>
        <li><span class="pulse" aria-hidden="true"></span><span><strong>UnstableMC</strong>Co-owner, lead developer</span></li>
        <li><span class="pulse" aria-hidden="true"></span><span><strong>Sylant</strong>Sales manager</span></li>
      </ul>
    </section>
    <div class="rail-foot">
      <ul class="links">
        <li><a href="${esc(email[2] ?? "")}">${icon("mail")}<span>Email</span></a></li>
        <li><a href="${esc(github[2] ?? "")}" rel="noopener">${icon("code")}<span>GitHub</span>${icon("arrow_outward")}</a></li>
        <li><button type="button" data-copy="${esc(discord[1])}" data-copied="Copied my Discord username">${icon("chat")}<span>Discord: ${esc(discord[1])}</span>${icon("content_copy")}</button></li>
      </ul>
      <div class="rail-tools">
        ${modeButton}
      </div>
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
        <p class="role">Co-owner and lead developer at UnstableMC</p>
        <p class="lead">I write the plugins people play on at UnstableMC, and I keep the machine under them running. Since December I've also been selling hosting at Sylant.</p>
        <div class="actions">
          <a class="btn filled" href="${esc(email[2] ?? "")}">${icon("mail")}Email me</a>
          <a class="btn text" href="#projects">See what I've made</a>
        </div>
        <button type="button" class="live-chip" data-copy="${esc(address)}" data-copied="Copied ${esc(address)}" hidden>
          <span class="pulse" aria-hidden="true"></span><span class="live-text"></span><span class="swap-icon">${icon("content_copy")}${icon("check")}</span>
        </button>
      </div>
      <figure class="hero-art">
        <button type="button" class="art" data-open-picker aria-haspopup="dialog" aria-label="Change the wallpaper" style="--shape:${shapePolygon(w0.shape)};--shape-0:${shapePolygon([w0.shape[0], 0])}">
          <img src="./w/${w0.file}-1000.webp" alt="${esc(w0.alt)}" width="1000" height="1000" style="object-position:${w0.focus}" />
        </button>
        <figcaption><span class="wall-name">${esc(w0.name)}</span><span class="wall-credit"></span><span class="wall-hint">The page takes its colours from this picture. Click it to pick another.</span></figcaption>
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
          <p>${esc(unstable.description)}</p>
          <p>Java and Bedrock players join on the address below. On console, add PlayUnstableMC as a friend.</p>
          <div class="chips" aria-label="Built with">${unstable.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join("")}</div>
          <div class="card-actions">
            <button type="button" class="address" data-copy="${esc(address)}" data-copied="Copied ${esc(address)}">
              <code>${esc(address)}</code><span class="swap-icon">${icon("content_copy")}${icon("check")}</span><span class="vh">Copy the server address</span>
            </button>
            <a class="btn tonal" href="${esc(invite)}" rel="noopener">Join the Discord${icon("arrow_outward")}</a>
          </div>
        </div>
      </article>
      <article class="card small">
        <div class="year" aria-hidden="true" style="clip-path:${shapePolygon([9, 0.07])}">1st</div>
        <div class="card-body">
          <p class="when">${esc(bricksmp.when)}</p>
          <h3>${esc(bricksmp.name)}</h3>
          <p>${esc(bricksmp.description)}</p>
        </div>
      </article>
      <article class="card stats" aria-labelledby="stats-h">
        <h3 id="stats-h">UnstableMC in numbers</h3>
        <div class="stat">
          <svg class="regions" viewBox="0 0 120 72" aria-hidden="true"><circle cx="6" cy="6" r="4" style="--i:0"/><circle cx="18" cy="6" r="4" style="--i:1"/><circle cx="30" cy="6" r="4" style="--i:2"/><circle cx="42" cy="6" r="4" style="--i:3"/><circle cx="54" cy="6" r="4" style="--i:4"/><circle cx="66" cy="6" r="4" style="--i:5"/><circle cx="78" cy="6" r="4" style="--i:6"/><circle cx="90" cy="6" r="4" style="--i:7"/><circle cx="102" cy="6" r="4" style="--i:8"/><circle cx="114" cy="6" r="4" style="--i:9"/><circle cx="6" cy="18" r="4" style="--i:10"/><circle cx="18" cy="18" r="4" style="--i:11"/><circle cx="30" cy="18" r="4" style="--i:12"/><circle cx="42" cy="18" r="4" style="--i:13"/><circle cx="54" cy="18" r="4" style="--i:14"/><circle cx="66" cy="18" r="4" style="--i:15"/><circle cx="78" cy="18" r="4" style="--i:16"/><circle cx="90" cy="18" r="4" style="--i:17"/><circle cx="102" cy="18" r="4" style="--i:18"/><circle cx="114" cy="18" r="4" style="--i:19"/><circle cx="6" cy="30" r="4" style="--i:20"/><circle cx="18" cy="30" r="4" style="--i:21"/><circle cx="30" cy="30" r="4" style="--i:22"/><circle cx="42" cy="30" r="4" style="--i:23"/><circle cx="54" cy="30" r="4" style="--i:24"/><circle cx="66" cy="30" r="4" style="--i:25"/><circle cx="78" cy="30" r="4" style="--i:26"/><circle cx="90" cy="30" r="4" style="--i:27"/><circle cx="102" cy="30" r="4" style="--i:28"/><circle cx="114" cy="30" r="4" style="--i:29"/><circle cx="6" cy="42" r="4" style="--i:30"/><circle cx="18" cy="42" r="4" style="--i:31"/><circle cx="30" cy="42" r="4" style="--i:32"/><circle cx="42" cy="42" r="4" style="--i:33"/><circle cx="54" cy="42" r="4" style="--i:34"/><circle cx="66" cy="42" r="4" style="--i:35"/><circle cx="78" cy="42" r="4" style="--i:36"/><circle cx="90" cy="42" r="4" style="--i:37"/><circle cx="102" cy="42" r="4" style="--i:38"/><circle cx="114" cy="42" r="4" style="--i:39"/><circle cx="6" cy="54" r="4" style="--i:40"/><circle cx="18" cy="54" r="4" style="--i:41"/><circle cx="30" cy="54" r="4" style="--i:42"/><circle cx="42" cy="54" r="4" style="--i:43"/><circle cx="54" cy="54" r="4" style="--i:44"/><circle cx="66" cy="54" r="4" style="--i:45"/><circle cx="78" cy="54" r="4" style="--i:46"/><circle cx="90" cy="54" r="4" style="--i:47"/><circle cx="102" cy="54" r="4" style="--i:48"/><circle cx="114" cy="54" r="4" style="--i:49"/><circle cx="6" cy="66" r="4" style="--i:50"/><circle cx="18" cy="66" r="4" style="--i:51"/><circle cx="30" cy="66" r="4" style="--i:52"/><circle cx="42" cy="66" r="4" style="--i:53"/><circle cx="54" cy="66" r="4" style="--i:54"/><circle cx="66" cy="66" r="4" style="--i:55"/><circle cx="78" cy="66" r="4" style="--i:56"/><circle cx="90" cy="66" r="4" style="--i:57"/></svg>
          <p><span class="big">58</span> players online at once</p>
          <p class="sub">Our peak, at the SMP launch on 14 Nov 2026. 5,938 players had joined the SMP by 6 Dec.</p>
        </div>
        <div class="stat">
          <svg class="bars" viewBox="0 0 120 70" aria-hidden="true">${[14, 18, 22, 27, 33, 40, 46, 52, 58, 64].map((h, i) => `<rect x="${i * 12 + 2}" y="${66 - h}" width="8" height="${h}" rx="3" style="--i:${i}"/>`).join("")}</svg>
          <p><span class="big" data-discord="members">1,065</span> Discord members</p>
          <p class="sub" data-discord="sub">Climbing since late October. 7 Nov 2026</p>
        </div>
      </article>
      </div>
      <article class="card notch">
        <div class="card-body">
          <p class="when">Since October 2026</p>
          <h3>Notch</h3>
          <p>A dynamic notch for Windows 11. It's a small pill at the top of the screen that opens up to show what's playing, a timer, your calendar, and the coding agents you have running. It stays on top without stealing focus, and it gets out of the way of fullscreen games.</p>
          <p>It's written in C# and open source under MIT. I've also written plugins for it: glass and Catppuccin themes, a music visualiser for the glow, PayNow store alerts, a Calagopus panel view, and an UnstableMC one that shows players online and the next KOTH.</p>
          <div class="card-actions">
            <a class="btn tonal" href="https://github.com/Brick-Bread/WNotch" rel="noopener">Source on GitHub${icon("arrow_outward")}</a>
            <a class="btn text" href="https://brick-bread.github.io/WNotch" rel="noopener">Notch's site</a>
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

    <section id="work" class="section band" aria-labelledby="work-h">
      <h2 id="work-h">Work<span class="dot">.</span></h2>
      <ol class="timeline">
        ${exp
          .map(
            (e, i) => `
        <li class="${i < 2 ? "now" : ""}">
          <div class="t-head">
            <div><h3>${esc(e.title)}</h3><p class="place">${esc(e.place)}</p>${e.place === "Sylant" ? `<p class="place-note">A Minecraft and VPS hosting company.</p><p class="promo">${icon("trending_up")}Promoted from sales representative</p>` : ""}</div>
            <p class="t-date">${esc(e.when)}</p>
          </div>
          <ul class="points">${e.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
          ${
            e.place === "UnstableMC"
              ? `<div class="plugins">
            <p class="plugins-lead"><strong>75 plugins</strong> in the UnstableMC repo, written with Claude Code. A few of them:</p>
            <ul>
              ${[
                ["UnstableKoth", "King of the Hill with a timer that adds up across captures. It replaced LxKoth."],
                ["UnstableJobs", "Seven jobs with levels 1 to 50, plus three daily quests."],
                ["UnstableTranslate", "Translates chat into your language, under the original, only for you."],
                ["UnstableLootDrops", "A glowing loot chest lands every 90 minutes, away from player bases."],
                ["UnstableVillagers", "Stops villagers losing their trades on Folia."],
                ["UnstableBedrockNet", "A Geyser extension that tunes Bedrock connections so they stop timing out."],
              ]
                .map(([n, d], i) => `<li style="--i:${i}"><strong>${n}</strong><span>${d}</span></li>`)
                .join("")}
            </ul>
            <p class="plugins-foot">Before the 14 Nov launch I moved the SMP to Canvas, a Folia fork, and ported every Skript script to Java.</p>
          </div>`
              : ""
          }
        </li>`,
          )
          .join("")}
      </ol>
    </section>

    <section id="tools" class="section" aria-labelledby="tools-h">
      <h2 id="tools-h">What I use<span class="dot">.</span></h2>
      <div class="card tools">
        ${skills
          .map(
            ([k, list]) => `
        <div class="group">
          <h3>${esc(skillNames[k] ?? k)}</h3>
          <p class="note">${esc(skillNotes[k] ?? "")}</p>
          <ul class="chips">${list.map((s, i) => `<li class="chip" style="--i:${i}">${esc(s)}</li>`).join("")}</ul>
        </div>`,
          )
          .join("")}
      </div>
    </section>

    <section id="about" class="section about" aria-labelledby="about-h">
      <h2 id="about-h">About me<span class="dot">.</span></h2>
      <div class="about-copy">
      <p>${esc(data.about[0].replace(/^Hi, I'm brick_bread\. /, ""))}</p>
      <p>The game box has 16 cores and 62 GB of RAM, and every game server on it runs in its own Docker container. I set that up, and I look after it.</p>
      <p>I'm good at working with Claude. I use it for a lot of what I build, this page included, and Notch has a terminal tab so Claude Code sits one click away at the top of my screen.</p>
      <p>Email is the best way to reach me: <a href="${esc(email[2] ?? "")}">${esc(email[1])}</a>. I'm also <a href="${esc(github[2] ?? "")}" rel="noopener">Brick-Bread on GitHub</a> and ${esc(discord[1])} on Discord.</p>
      </div>
    </section>

    <footer class="site-foot">
      <div>
        <p class="foot-name">brick_bread<span class="dot">.</span></p>
        <p>Set in Google Sans Flex. Colours are worked out in your browser from the wallpaper you pick, the same way Android does it. The other wallpapers are UnstableMC's: the key art, and trailer footage by ezals.</p>
        <p>Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</p>
      </div>
      <a class="btn tonal top" href="#top">${icon("arrow_upward")}Back to top</a>
    </footer>
  </main>

  ${nav("bar-nav")}
</div>
${picker()}
<div class="snackbar" role="status" aria-live="polite"></div>`;
}

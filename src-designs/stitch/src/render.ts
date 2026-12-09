// Build-time HTML: the sampler (as a static SVG until the canvas takes over)
// and its key, in the order the motifs sit on the panel.
import data from "../../shared/portfolio.json";
import charts from "./generated/charts.json";
import { Grid, chartSvg } from "../scripts/chart.mjs";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function swatch(name: keyof typeof charts.motifs) {
  const m = charts.motifs[name];
  const g = new Grid(m.cols, m.rows);
  [...m.cells].forEach((v, i) => (g.cells[i] = +v));
  return chartSvg(g, { sw: 6, sh: 5 }).replace("<svg ", `<svg class="swatch" aria-hidden="true" focusable="false" `);
}

export function renderContent() {
  const d = data;
  const email = d.contact.find(([, , h]) => h?.startsWith("mailto:"))!;
  const github = d.contact.find(([k]) => k === "github")!;
  const discordUser = d.contact.find(([k]) => k === "discord")!;
  const unstable = d.projects.find((p) => p.address)!;
  const invite = unstable.links?.find(([k]) => k === "discord")?.[1] ?? "";
  const brickSmp = d.projects.find((p) => p.name === "brickSMP")!;
  const [game] = d.servers;
  const W = charts.wide, N = charts.narrow;
  const alt = `A knitted sampler: ${d.name} 2026 in undyed wool on slate blue, over six motifs: a brick, a loaf, a server rack, a controller, a door and a tag.`;

  const entries: { motifs: (keyof typeof charts.motifs)[]; title: string; body: string[] }[] = [
    {
      motifs: [],
      title: `${d.name}, 2026`,
      body: [
        `My name, and the year I made this. I co-own UnstableMC and write its plugins, and since December I've also worked in sales at Sylant.`,
        `You can write to me at <a href="${email[2]}">${email[1]}</a>, or find me on Discord as ${discordUser[1]}. My code is on <a href="${github[2]}" rel="noopener">GitHub</a>, and the plain version of all this is at <a href="https://brick-bread.me/">brick-bread.me</a>.`,
      ],
    },
    { motifs: ["brick", "loaf"], title: "A brick and a loaf", body: [`For the name.`] },
    {
      motifs: ["rack"],
      title: "The server rack",
      body: [
        `UnstableMC runs on a machine I look after: an ${game.cpu} with ${game.cores} cores and ${game.memGiB} GiB of memory. Every game server on it sits in its own Docker container.`,
        `I write the network's plugins in Java. Some of my plugins are public, like <a href="https://github.com/Brick-Bread/lively-npcs" rel="noopener">lively-npcs</a>: NPCs for Paper that look at you, wave and talk.`,
      ],
    },
    {
      motifs: ["controller"],
      title: "The controller",
      body: [
        `UnstableMC takes Java, Bedrock and console players on the same map. On Java the address is <strong>${unstable.address}</strong>. On console you add PlayUnstableMC as a friend.`,
        `The Discord is <a href="${invite}" rel="noopener">${invite.replace(/^https?:\/\//, "")}</a>.`,
      ],
    },
    {
      motifs: ["door"],
      title: "The door",
      body: [
        `The door is the server I used to play on. It shut down, so I made my own, brickSMP, and kept it going from ${brickSmp.when.replace(" – ", " to ")}. That's how I started making things for Minecraft.`,
      ],
    },
    {
      motifs: ["tag"],
      title: "The tag",
      body: [
        `The tag is Sylant, a Minecraft and VPS host. I've sold their hosting since December 2026. Server owners tell me what they're running and I help them find the plan that fits.`,
      ],
    },
  ];

  return `
  <h1 class="sr">${esc(d.name)}</h1>
  <figure class="sampler" style="--cols:${W.cols};--rows:${W.rows};--ncols:${N.cols};--nrows:${N.rows}">
    <div class="sampler-art" data-panel role="img" aria-label="${esc(alt)}">
      <picture class="sampler-static">
        <source media="(max-width: 600px)" srcset="sampler-narrow.svg" />
        <img src="sampler-wide.svg" alt="" width="${W.cols * 10}" height="${W.rows * 8}" />
      </picture>
      <canvas class="sampler-canvas" aria-hidden="true"></canvas>
    </div>
    <button type="button" class="again" data-again hidden>Knit it again</button>
  </figure>

  <section class="key" aria-labelledby="key-h">
    <h2 id="key-h" class="key-h">Key</h2>
    <ul class="yarns" aria-label="Yarns">
      <li><span class="sym sym-ground" aria-hidden="true"></span>slate blue, the ground</li>
      <li><span class="sym sym-wool" aria-hidden="true">O</span>undyed wool</li>
      <li><span class="sym sym-red" aria-hidden="true">X</span>brick red</li>
    </ul>
    <ol class="entries">
      ${entries
        .map(
          (e) => `<li class="entry">
        <div class="entry-motifs${e.motifs.length ? "" : " is-name"}">${e.motifs.map(swatch).join("")}</div>
        <div class="entry-text">
          <h3>${esc(e.title)}</h3>
          ${e.body.map((p) => `<p>${p}</p>`).join("")}
        </div>
      </li>`,
        )
        .join("")}
    </ol>
  </section>

  <footer class="selvedge">
    <p class="label">Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</p>
  </footer>`;
}

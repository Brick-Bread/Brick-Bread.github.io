// Build-time renderer for Container Yard: the yard plan (SVG) and one section per container.
// Container names are the public server names from unstablemc.gg/status.
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const FT20 = [182, 74], FT40 = [366, 74];
export const BOXES = [
  { id: "me", name: "brick_bread", color: "rust", size: FT20, L: [690, 462], P: [330, 720] },
  { id: "network", name: "Network", color: "navy", size: FT20, L: [232, 100], P: [70, 120], lamp: true },
  { id: "lobby", name: "Lobby", color: "grey", size: FT20, L: [442, 100], P: [330, 120] },
  { id: "main", name: "Main", color: "rust", size: FT40, L: [232, 210], P: [70, 240] },
  { id: "bedrock", name: "Bedrock", color: "grey", size: FT20, L: [652, 210], P: [70, 360] },
  { id: "infra", name: "infra", color: "navy", size: FT40, L: [232, 320], P: [70, 480] },
];
const EMPTY = { L: [[652, 100], [652, 320], [442, 462]], P: [[330, 360], [70, 600]] };
const FILL = { rust: "#8a4a2f", grey: "#7e8489", navy: "#2b3e5c" };

function plan(kind) {
  const land = kind === "L";
  const W = land ? 1000 : 600, H = land ? 620 : 880;
  const bay = ([x, y], [w, h]) => `<rect class="bay" x="${x - 8}" y="${y - 8}" width="${w + 16}" height="${h + 16}"/>`;
  const ribs = ([x, y], [w, h]) => {
    let d = "";
    for (let i = x + 10; i < x + w - 6; i += 9) d += `M${i} ${y + 3}V${y + h - 3}`;
    return `<path class="ribs" d="${d}"/>`;
  };
  const boxes = BOXES.map((b) => {
    const [x, y] = b[kind], [w, h] = b.size;
    const fs = b.name.length > 8 ? 30 : 38;
    return `
    <a href="#c-${b.id}" class="box" data-box="${b.id}">
      <rect class="hl" x="${x - 6}" y="${y - 6}" width="${w + 12}" height="${h + 12}"/>
      <rect class="roof" x="${x}" y="${y}" width="${w}" height="${h}" fill="${FILL[b.color]}"/>
      ${ribs([x, y], [w, h])}
      <text class="mark" x="${x + w / 2}" y="${y + h / 2 + fs * 0.36}" font-size="${fs}">${esc(b.name)}</text>
      ${b.lamp ? `<circle class="lamp" data-lamp="${b.id}" cx="${x + w - 12}" cy="${y + 12}" r="6"/>` : ""}
    </a>`;
  }).join("");
  const sizeOf = (i) => (land ? FT20 : i === 1 ? FT40 : FT20);
  const bays = [...BOXES.map((b) => bay(b[kind], b.size)), ...EMPTY[kind].map((p, i) => bay(p, sizeOf(i)))].join("");
  // fence with a gate, rails, the parked gantry, a lane arrow to the gate
  const fence = land
    ? `<path class="fence" d="M1000 420V18H18V602H1000V560"/><path class="gate" d="M1000 420l-34 22M1000 560l-34-22"/>`
    : `<path class="fence" d="M380 862H18V18H582V862H520"/><path class="gate" d="M380 862l22-30M520 862l-22-30"/>`;
  const rails = land
    ? `<path class="rail" d="M40 56H960M40 586H960"/><g class="gantry"><rect x="882" y="44" width="24" height="554"/><rect x="872" y="42" width="44" height="18"/><rect x="872" y="582" width="44" height="18"/></g>`
    : `<path class="rail" d="M44 90V570M556 90V570"/><g class="gantry"><rect x="30" y="66" width="540" height="24"/><rect x="30" y="58" width="18" height="40"/><rect x="552" y="58" width="18" height="40"/></g>`;
  const lane = land
    ? `<path class="lane" d="M120 566H930"/><path class="arrow" d="M930 552l30 14-30 14z"/><text class="paint" x="918" y="486">Gate</text>`
    : `<path class="lane" d="M200 640V820"/><path class="arrow" d="M186 820l14 30 14-30z"/><text class="paint" x="400" y="850">Gate</text>`;
  return `<svg class="plan plan--${land ? "land" : "port"}" viewBox="0 0 ${W} ${H}" role="group" aria-label="Yard plan">
    <rect width="${W}" height="${H}" class="asphalt"/>
    ${fence}${rails}${lane}${bays}${boxes}
    <a href="#c-gate" class="gate-link" aria-label="Gate: contact"><rect x="${land ? 940 : 370}" y="${land ? 430 : 800}" width="${land ? 60 : 160}" height="${land ? 120 : 62}" fill="transparent"/></a>
  </svg>`;
}

export function render(d) {
  const unstable = d.projects.find((p) => p.address);
  const bricksmp = d.projects.find((p) => !p.address);
  const sylant = d.experience.find((e) => e.place === "Sylant");
  const discord = unstable.links.find((l) => l[0] === "discord")[1];
  const email = d.contact.find((c) => c[0] === "email");
  const github = d.contact.find((c) => c[0] === "github");
  const dname = d.contact.find((c) => c[0] === "discord");
  const game = d.servers.find((s) => s.name === "game");
  const build = d.servers.find((s) => s.name === "build");
  const storage = d.servers.find((s) => s.name === "storage");
  const tb = (g) => `${+(g / 1000).toFixed(1)} TB`;
  const gh = (r) => `${github[2]}/${r}`;
  const img = (src, alt, w, h, cap) =>
    `<figure><img src="img/${src}.webp" alt="${esc(alt)}" width="${w}" height="${h}" loading="lazy" decoding="async">${cap ? `<figcaption>${cap}</figcaption>` : ""}</figure>`;

  const sections = `
  <section class="c" id="c-me" aria-labelledby="h-me" data-box="me">
    <h2 id="h-me" class="c__name">${esc(d.name)}</h2>
    <div class="me">
      <img class="me__pfp" src="img/brand-brick-bread-pfp.webp" alt="brick_bread's Minecraft skin, dark hair and a dark hoodie" width="320" height="320">
      <p>I'm co-owner and lead developer of UnstableMC. I write its plugins and look after this yard.</p>
    </div>
    <p>My first server was brickSMP, ${esc(bricksmp.when.replace(" – ", " to "))}. I made it after a server I used to play on shut down, and that's how I started writing plugins.</p>
    <p>Since ${esc(sylant.when.split(" – ")[0])} I also do sales at Sylant, a Minecraft and VPS host. Owners tell me what they run and I help them pick a plan.</p>
    <h3>Plugins on my GitHub</h3>
    <ul class="list">
      <li><a href="${gh("lively-npcs")}" rel="noopener">lively-npcs</a>, NPCs for Paper that look at you, wave, beckon and talk, with a web editor for their animations</li>
      <li><a href="${gh("Brick-MapProtect")}" rel="noopener">Brick-MapProtect</a>, keeps players who aren't opped from breaking a map's original blocks</li>
    </ul>
  </section>

  <section class="c" id="c-network" aria-labelledby="h-network" data-box="network">
    <h2 id="h-network" class="c__name">Network</h2>
    <p>The proxy. You connect to <b class="addr">${esc(unstable.address)}</b> and it sends you on to Lobby.</p>
    <p class="live" data-live hidden></p>
    <p>Each server's last 24 hours are on the <a href="https://unstablemc.gg/status" rel="noopener">status page</a>, which I built along with the rest of the site.</p>
    ${img("web-unstablemc-status-fold", "The UnstableMC status page: All servers online, then a row of uptime bars for Network and Lobby", 960, 600)}
  </section>

  <section class="c" id="c-lobby" aria-labelledby="h-lobby" data-box="lobby">
    <h2 id="h-lobby" class="c__name">Lobby</h2>
    <p>Where you spawn when you join.</p>
    ${img("build-spawn-towers", "UnstableMC spawn: towers, trees and a parade balloon", 960, 505)}
  </section>

  <section class="c" id="c-main" aria-labelledby="h-main" data-box="main">
    <h2 id="h-main" class="c__name">Main</h2>
    <p>The survival SMP. The home page puts it as "Mine, fight, trade and climb the leaderboards."</p>
    ${img("build-desert-coast-hud", "A large domed hall seen from above in game, with the UnstableMC scoreboard and event panels on screen", 960, 469, "Main on 29 Oct 2026, scoreboard and all.")}
    <p>The Discord is <a href="${esc(discord)}" rel="noopener">discord.gg/joinunstable</a>.</p>
    <figure class="card"><img src="img/promo-console-card.webp" alt="The UnstableMC logo over the words discord.gg/joinunstable and Join the Discord!" width="520" height="520" loading="lazy" decoding="async"><figcaption>Card by ezals.</figcaption></figure>
  </section>

  <section class="c" id="c-bedrock" aria-labelledby="h-bedrock" data-box="bedrock">
    <h2 id="h-bedrock" class="c__name">Bedrock</h2>
    <p>Bedrock and console players come in through this one. On Bedrock the address is <b class="addr">bedrock.unstablemc.gg</b>, port 19132. On console you add PlayUnstableMC as a friend and join from there.</p>
  </section>

  <section class="c" id="c-infra" aria-labelledby="h-infra" data-box="infra">
    <h2 id="h-infra" class="c__name">infra</h2>
    <p>Not a game server: it's what the others sit on. Everything runs on one Debian box, a ${esc(game.cpu)} with ${game.cores} cores and ${Math.round(game.memGiB)} GB of RAM, with each server in its own Docker container behind a panel. An older ${esc(build.cpu.replace("Intel ", ""))} does builds, and a storage machine holds ${tb(storage.diskGiB)} with ${tb(storage.diskUsedGiB)} used.</p>
    ${img("stats-folia-bench-200p-tiles-2026-11-11", "Benchmark tiles: 200 players, 200 regions ticking, median TPS 20, worst MSPT 0.97", 960, 210, "Folia stress test on 11 Nov 2026: 200 bots across 200 regions, median 20 TPS, worst region 0.97 ms a tick. Bots, not players.")}
    ${img("stats-btop-7950x-load-2026-11-09", "btop showing 16 cores of a Ryzen 9 7950X, several at 98 to 99 percent", 337, 209, "A 7950X under load on 9 Nov 2026. That was an earlier box; the network moved hosts in November.")}
  </section>

  <section class="c c--gate" id="c-gate" aria-labelledby="h-gate" data-box="gate">
    <h2 id="h-gate" class="c__name">Contact</h2>
    <p class="mail">Write to me at <a href="${esc(email[2])}">${esc(email[1])}</a>.</p>
    <p>I'm <b>${esc(dname[1])}</b> on Discord, and my code is on <a href="${esc(github[2])}" rel="noopener">${esc(github[1])}</a>.</p>
    <p class="small">The plain version of this page is <a href="https://brick-bread.me">brick-bread.me</a>.</p>
    <p class="small">Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</p>
  </section>`;

  return `
  <a class="skip" href="#dock">Skip to the text</a>
  <main class="yard">
    <div class="yard__plan">
      <div class="yard__head">
        <h1>${esc(d.name)}</h1>
        <p>UnstableMC runs on one machine, and every game server on it is its own Docker container. These are the public ones.</p>
      </div>
      <div class="frame" id="frame">
        ${plan("L")}${plan("P")}
        <div class="stage" id="stage" aria-hidden="true"></div>
        <button type="button" class="crane-btn" id="crane" hidden>Watch the crane</button>
      </div>
    </div>
    <div class="dock" id="dock" tabindex="-1">${sections}</div>
  </main>`;
}

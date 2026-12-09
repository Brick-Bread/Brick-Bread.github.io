// Build-time renderer: the schematic (two fixed drawings, wide and narrow) and the three
// branch texts, all in the initial HTML.
import data from "../../shared/portfolio.json" with { type: "json" };

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const a = (href: string, text: string) => `<a href="${esc(href)}"${href.startsWith("http") ? ' rel="noopener"' : ""}>${text}</a>`;

type Contact = [string, string, string?];
const contact = data.contact as Contact[];
const email = contact.find((c) => c[0] === "email")!;
const github = contact.find((c) => c[0] === "github")!;
const unstable = data.projects[0];
const address = unstable.address ?? "";
const invite = unstable.links?.find((l) => l[0] === "discord")?.[1] ?? "";
const game = data.servers.find((s) => s.name === "game")!;
const build = data.servers.find((s) => s.name === "build")!;
const storage = data.servers.find((s) => s.name === "storage")!;
const tb = (g: number) => `${Math.round(g / 1000)} TB`;
const gh = (r: string) => `https://github.com/Brick-Bread/${r}`;

export const BRANCHES = ["play", "hire", "read"] as const;

/* ---------------- the drawing ---------------- */
type Geo = {
  W: number;
  H: number;
  inX: number;
  inY: number;
  busY: number;
  lampY: number;
  lampX: number[];
  swY: number; // switch: upper contact
  swGap: number;
  labels: { x: number; y: number; t: string; sub?: string }[];
  parts: { x: number; w: number }[];
};

// Column starts on wide screens are 0%, 31%, 64% (see .branches in style.css).
const WIDE: Geo = {
  W: 1200,
  H: 270,
  inX: 16,
  inY: 26,
  busY: 92,
  lampY: 246,
  lampX: [16, 0.31 * 1200 + 16, 0.64 * 1200 + 16],
  swY: 150,
  swGap: 30,
  parts: [
    { x: 150, w: 96 },
    { x: 560, w: 64 },
  ],
  labels: [
    { x: 34, y: 31, t: "you" },
    { x: 150, y: 124, t: "U1", sub: `${game.cpu}, ${game.cores} cores` },
    { x: 560, y: 124, t: "D1", sub: `${tb(storage.diskGiB)} storage` },
    { x: 30, y: 210, t: "J1", sub: "Java, Bedrock, console" },
    { x: 0.31 * 1200 + 30, y: 210, t: "U2", sub: "Java, Python, Skript" },
    { x: 0.64 * 1200 + 30, y: 210, t: "C1", sub: "since 2024" },
  ],
};
const NARROW: Geo = {
  W: 360,
  H: 250,
  inX: 20,
  inY: 22,
  busY: 78,
  lampY: 228,
  lampX: [20, 148, 268],
  swY: 132,
  swGap: 30,
  parts: [{ x: 74, w: 60 }],
  labels: [
    { x: 36, y: 27, t: "you" },
    { x: 74, y: 108, t: "U1", sub: `${game.cores} cores` },
  ],
};

export function paths(g: Geo) {
  // one path per branch, from the terminal to the top of its lamp
  return g.lampX.map((x, i) =>
    i === 0
      ? `M${g.inX} ${g.inY + 9} V${g.lampY - 14}`
      : `M${g.inX} ${g.inY + 9} V${g.busY} H${x} V${g.lampY - 14}`,
  );
}

function drawing(g: Geo, cls: string) {
  const p = paths(g);
  const r = 14;
  const wires = [
    `M${g.inX} ${g.inY + 9} V${g.lampY - r}`,
    `M${g.inX} ${g.busY} H${g.lampX[2]}`,
    ...g.lampX.slice(1).map((x) => `M${x} ${g.busY} V${g.lampY - r}`),
  ];
  // gaps where the switches sit
  const cut = g.lampX
    .map((x) => `<rect x="${x - 5}" y="${g.swY + 2}" width="10" height="${g.swGap - 4}" class="cut"/>`)
    .join("");
  const sw = g.lampX
    .map(
      (x, i) => `<g class="sw" data-i="${i}">
        <circle cx="${x}" cy="${g.swY}" r="2.6" class="contact"/>
        <circle cx="${x}" cy="${g.swY + g.swGap}" r="2.6" class="contact"/>
        <line class="lever" x1="${x}" y1="${g.swY + g.swGap}" x2="${x}" y2="${g.swY}" style="transform-origin:${x}px ${g.swY + g.swGap}px"/>
      </g>`,
    )
    .join("");
  const lamps = g.lampX
    .map(
      (x, i) => `<g class="lamp" data-i="${i}">
        <circle class="halo" cx="${x}" cy="${g.lampY}" r="${r + 7}"/>
        <circle class="bulb" cx="${x}" cy="${g.lampY}" r="${r}"/>
        <path class="x" d="M${x - 9.5} ${g.lampY - 9.5} L${x + 9.5} ${g.lampY + 9.5} M${x + 9.5} ${g.lampY - 9.5} L${x - 9.5} ${g.lampY + 9.5}"/>
      </g>`,
    )
    .join("");
  const junctions = [g.inX, g.lampX[1]].map((x) => `<circle class="node" cx="${x}" cy="${g.busY}" r="3.4"/>`).join("");
  const u1 = g.parts.map((q) => `<rect class="part" x="${q.x}" y="${g.busY - 13}" width="${q.w}" height="26"/>`).join("");
  const labels = g.labels
    .map(
      (l) =>
        `<text class="lbl" x="${l.x}" y="${l.y}"><tspan class="des">${esc(l.t)}</tspan>${l.sub ? `<tspan x="${l.x}" dy="15">${esc(l.sub)}</tspan>` : ""}</text>`,
    )
    .join("");
  const swl = g.lampX.map((x, i) => `<text class="swlabel" x="${x + 14}" y="${g.swY + g.swGap / 2 + 4}">${BRANCHES[i]}</text>`).join("");
  const sigs = p.map((d, i) => `<path class="sig" data-i="${i}" d="${d}" pathLength="1"/>`).join("");
  return `<svg class="drawing ${cls}" viewBox="0 0 ${g.W} ${g.H}" aria-hidden="true" focusable="false">
    <defs><linearGradient id="decay-${cls}" gradientUnits="userSpaceOnUse" x1="${g.inX}" y1="${g.inY}" x2="${g.W}" y2="${g.lampY}">
      <stop offset="0" stop-color="#9A5522" stop-opacity="1"/><stop offset="1" stop-color="#9A5522" stop-opacity="0.68"/></linearGradient></defs>
    <circle class="term" cx="${g.inX}" cy="${g.inY}" r="9"/>
    ${wires.map((d) => `<path class="wire" d="${d}"/>`).join("")}
    ${cut}
    <g class="sigs" style="stroke:url(#decay-${cls})">${sigs}</g>
    ${u1}
    ${junctions}${sw}${lamps}${labels}${swl}
  </svg>`;
}

/* switch buttons sit over the drawn switches, positioned in % of the drawing */
function buttons(g: Geo, cls: string) {
  return `<div class="switches ${cls}" role="group" aria-label="Where the signal goes">${BRANCHES.map(
    (b, i) =>
      `<button type="button" class="swb" data-i="${i}" aria-pressed="false" aria-controls="${b}" style="left:${((g.lampX[i] / g.W) * 100).toFixed(3)}%;top:${(((g.swY + g.swGap / 2) / g.H) * 100).toFixed(3)}%">${b}</button>`,
  ).join("")}</div>`;
}

/* ---------------- the texts ---------------- */
const texts = {
  play: `<h2>Playing on UnstableMC</h2>
    <p>The address is <strong>${esc(address)}</strong> for Java and Bedrock. Console players get in by adding PlayUnstableMC as a friend.</p>
    <p>News, events and help are on ${a(invite, invite.replace(/^https?:\/\//, ""))}. It had 1,065 members on 9 November 2026.</p>`,
  hire: `<h2>Working with me</h2>
    <p>I write Paper plugins in Java, and I use Skript and Python too. Two you can read: ${a(gh("lively-npcs"), "lively-npcs")}, NPCs that look at you, wave and talk, with a web animation editor, and ${a(gh("Brick-MapProtect"), "Brick-MapProtect")}, which stops non-opped players breaking a map's original blocks.</p>
    <p>I also made UnstableMC's ${a(gh("unstablemc-site"), "website")} and its ${a(gh("unstablemc-kitpvp-pack"), "KitPvP resource pack")}.</p>
    <p>Send what you need to ${a(email[2] ?? "", esc(email[1]))}. The rest of my code is at ${a(github[2] ?? "", esc(github[1]))}.</p>`,
  read: `<h2>How I got here</h2>
    <p>I used to play on a server that shut down, so I made my own to replace it. That was brickSMP. I ran it from 2024 to 2026, it's where I learned Minecraft development, and I built ${a(gh("brickworks-site"), "a site for it")} too.</p>
    <p>In September 2026 I became co-owner and lead developer of UnstableMC. I write its custom plugins and look after the machine underneath: a ${esc(game.cpu ?? "")} with ${game.cores} cores and ${game.memGiB} GiB of RAM, running Debian 13, with every game server in its own Docker container. Builds run on a separate ${build.cores}-core Xeon, and there's ${tb(storage.diskGiB)} of storage with ${tb(storage.diskUsedGiB)} used. On 28 October it was holding 20 TPS at 0.63 MSPT.</p>
    <p>In December 2026 I started in sales at Sylant, a Minecraft and VPS host. I help server owners find hosting that fits what they're building.</p>`,
};

export function render() {
  return `
<main class="sheet">
  <header class="head">
    <h1>brick_bread</h1>
  </header>
  <div class="board">
    ${drawing(WIDE, "wide")}${drawing(NARROW, "narrow")}
    ${buttons(WIDE, "wide")}${buttons(NARROW, "narrow")}
  </div>
  <div class="branches">
    ${BRANCHES.map((b) => `<section class="branch" id="${b}" aria-labelledby="h-${b}" data-branch="${b}">${texts[b].replace("<h2>", `<h2 id="h-${b}"><span class="mini-lamp" aria-hidden="true"></span>`)}</section>`).join("\n    ")}
  </div>
  <p class="legal">Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</p>
</main>`;
}

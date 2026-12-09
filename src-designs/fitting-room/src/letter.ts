// The letter. Every paragraph is built from data.js (via portfolio.json) or from the dated material
// in the asset manifest. Answers pick and order paragraphs; nothing here is invented advice.
import data from "../../shared/portfolio.json";

export type Build = "network" | "plugin" | "server";
export type Need = "code" | "hosting" | "both";
export type Players = 10 | 50 | 200 | 1000;
export interface Answers { build: Build; players: Players; need?: Need }

export const BUILDS: { value: Build; label: string }[] = [
  { value: "network", label: "a network" },
  { value: "plugin", label: "a plugin" },
  { value: "server", label: "my first server" },
];
export const NEEDS: { value: Need; label: string }[] = [
  { value: "code", label: "code" },
  { value: "hosting", label: "hosting" },
  { value: "both", label: "both" },
];
export const PLAYERS: Players[] = [10, 50, 200, 1000];
export const DEFAULT: Answers = { build: "server", players: 50 };

const P = data;
const unstable = P.projects.find((p) => p.name === "UnstableMC")!;
const smp = P.projects.find((p) => p.name === "brickSMP")!;
const sylant = P.experience.find((e) => e.place === "Sylant")!;
const game = P.servers.find((s) => s.name === "game")!;
const email = P.contact.find(([k]) => k === "email")!;
const discordUser = P.contact.find(([k]) => k === "discord")![1];
const smpStart = smp.when.split(/\s*[–-]\s*/)[0];

export interface Para { id: string; text: string; img?: { src: string; alt: string; w: number; h: number; caption: string } }

const facts = {
  "open.server": "So it's your first server. Mine was too, not that long ago.",
  "open.network": `A network is what I spend most of my time on. I co-own ${unstable.name} and I'm its lead developer.`,
  "open.plugin": `Writing plugins is most of what I do for ${unstable.name}, in Java and Skript.`,
  origin: `My first was ${smp.name}. I started it in ${smpStart}, after a server I used to play on shut down, and it's how I got into Minecraft development.`,
  unstable: `These days I run ${unstable.name} with a team. It's open to Java, Bedrock and console players, and every game server on it runs in its own Docker container, managed through a panel.`,
  plugins: "Some of my plugins are public. lively-npcs gives Paper servers NPCs that look at you, wave and talk, with a web editor for their animations, and Brick-MapProtect stops players who aren't opped from breaking a map's original blocks. Our supply drops run on unstableenvoys, our fork of AxEnvoys.",
  hardware: `The game box is an ${game.cpu} with ${game.cores} cores and ${game.memGiB} GiB of RAM, running Debian 13.`,
  sylant: `Since December 2026 I've also worked in sales at ${sylant.place}, a Minecraft and VPS hosting company. My job there is helping owners pick the plan that fits what they're running, and I lean on what I've learned keeping ${unstable.name} up.`,
  discord: `The ${unstable.name} Discord had 1,065 members by 7 November 2026.`,
} as const;

const tps: Para = {
  id: "tps",
  text: "This is one of our servers on 28 October 2026: 20.00 TPS, 0.63 MSPT, 1.3 GB of its 13.6 GB of RAM in use.",
  img: { src: "stats-tps-bar-2026-10-28.webp", w: 420, h: 96, alt: "An in-game bar reading RAM 1.3G/13.6G, TPS 20.00, MSPT 0.63, ping 30 ms.", caption: "Screenshot, 28 Oct 2026" },
};
const folia: Para = {
  id: "folia",
  text: "For something bigger, here's a test I ran on 11 November 2026: Folia with 200 simulated players spread across 200 regions. Median TPS stayed at 20, and the worst region averaged 0.97 ms per tick.",
  img: { src: "stats-folia-bench-200p-tiles-2026-11-11.webp", w: 1118, h: 244, alt: "Benchmark tiles: 200 players, 200 regions ticking, median TPS 20, worst MSPT 0.97.", caption: "Folia stress test, bots not players, 11 Nov 2026" },
};

const p = (id: keyof typeof facts): Para => ({ id, text: facts[id] });

export function letter(a: Answers): Para[] {
  const out: Para[] = [];
  const big = a.players >= 200;
  out.push(p(a.build === "network" ? "open.network" : a.build === "plugin" ? "open.plugin" : "open.server"));

  if (a.build === "server") out.push(p("origin"));
  if (a.build === "network") out.push(p("unstable"));

  if (a.need === "hosting") {
    out.push(p("sylant"));
    out.push(big ? folia : p("hardware"));
  } else if (a.need === "code" || a.build === "plugin") {
    out.push(p("plugins"));
    out.push(big ? folia : tps);
  } else if (a.need === "both") {
    out.push(p("plugins"));
    out.push(p("sylant"));
  } else {
    out.push(big ? folia : tps);
    if (a.build !== "network") out.push(p("unstable"));
  }
  if (a.build === "network" && out.length < 5) out.push(p("discord"));
  return out.slice(0, 5);
}

/** How to reach me for this answer. */
export function signoff(a: Answers) {
  const hosting = a.need === "hosting" || a.need === "both";
  return {
    line: hosting
      ? `If you want to talk hosting, mention ${sylant.place} when you email me. Code questions can go in the same email.`
      : a.need === "code" || a.build === "plugin"
        ? "If you've got plugin work, email me what it should do and roughly when you need it."
        : "If you have questions, either of these reaches me.",
    email: { text: email[1], href: email[2]! },
    discordUser,
  };
}

export const intro = (a: Answers) =>
  `${BUILDS.find((b) => b.value === a.build)!.label}, about ${a.players} players${a.need ? `, ${a.need === "both" ? "code and hosting" : a.need}` : ""}`;

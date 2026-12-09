// Build-time renderer: the drawing and its site notes, as static HTML.
import data from "../../shared/portfolio.json" with { type: "json" };
import { ERAS, wallHTML, narrowCount } from "./wall";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Contact = [string, string, string?];
const contact = data.contact as Contact[];
const get = (k: string) => contact.find((c) => c[0] === k)!;
const email = get("email");
const github = get("github");
const discordUser = get("discord");
const unstable = data.projects[0];
const address = unstable.address ?? "";
const invite = unstable.links?.find((l) => l[0] === "discord")?.[1] ?? "";
const gh = (repo: string) => `https://github.com/Brick-Bread/${repo}`;
const a = (href: string, text: string) => `<a href="${esc(href)}" rel="noopener">${text}</a>`;

// Site notes, one per part of the wall, bottom-up. Plain, the way I'd write them on site.
const notes: Record<string, string> = {
  before: `<h2 id="h-before">The server I used to play on</h2>
    <p>It shut down. I made brickSMP to replace it, and that's how I got into Minecraft development.</p>`,
  bricksmp: `<h2 id="h-bricksmp">brickSMP, 2024 to 2026</h2>
    <p>My first server, and where I learned Minecraft development. I made ${a(gh("brickworks-site"), "a website for it")} too.</p>`,
  unstable: `<h2 id="h-unstable">UnstableMC, since September 2026</h2>
    <p>I co-own it and I'm the lead developer. Java, Bedrock and console players all get in on ${esc(address)}. On console you add PlayUnstableMC as a friend.</p>
    <p>I write its custom plugins, built ${a(gh("unstablemc-site"), "its website")} and made the ${a(gh("unstablemc-kitpvp-pack"), "KitPvP resource pack")}. I also run the machine it lives on, with every game server in its own Docker container.</p>
    <figure>
      <img src="./stats-tps-bar-2026-10-28.webp" width="420" height="96" alt="In-game stats bar: RAM 1.30/13.60, TPS 20.00, MSPT 0.63, ping 30 ms" loading="lazy" decoding="async" />
      <figcaption>How it was holding up on 28 Oct 2026.</figcaption>
    </figure>
    <p>Its Discord is ${a(invite, invite.replace(/^https?:\/\//, ""))}.</p>`,
  sylant: `<h2 id="h-sylant">Sylant, since December 2026</h2>
    <p>I started in sales at Sylant, a Minecraft and VPS host. I help server owners pick a plan that fits what they're running.</p>
    <p>This bit's still going up.</p>`,
};

export function render() {
  const wide = wallHTML(5, ERAS.map((e) => e.base));
  const narrow = wallHTML(2, ERAS.map((e) => narrowCount(e)));
  // DOM order is chronological (bottom course first). CSS stacks it bottom-up.
  const eras = ERAS.map(
    (e, i) => `<section class="era era-${e.id}${e.top ? " is-top" : ""}" aria-labelledby="h-${e.id}" data-era="${i}">
      <div class="note">${notes[e.id]}</div>
      <div class="part" data-part="${i}"><div class="w w5">${wide[i]}</div><div class="w w2">${narrow[i]}</div></div>
    </section>`,
  ).join("\n");

  return `
<main class="sheet">
  <header class="title">
    <h1>brick_bread</h1>
    <p>Write to ${a(email[2] ?? "", esc(email[1]))}, or message ${esc(discordUser[1])} on Discord. My code's on ${a(github[2] ?? "", "GitHub")}. The longer list of what I've done is on ${a("https://brick-bread.me/", "brick-bread.me")}.</p>
    <p class="legal">Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</p>
  </header>
  <p id="loose-how" class="vh">A loose brick. Press it to knock it out of the wall; it goes back by itself.</p>
  <div class="ground" aria-hidden="true"></div>
  <div class="eras">
${eras}
  </div>
</main>`;
}

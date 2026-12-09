// Build-time renderer: the whole page is in the initial HTML.
import data from "../../shared/portfolio.json" with { type: "json" };

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Contact = [string, string, string?];
const contact = data.contact as Contact[];
const get = (k: string) => contact.find((c) => c[0] === k);
const email = get("email")!;
const github = get("github")!;
const discordUser = get("discord")!;
const unstable = data.projects[0];
const address = unstable.address ?? "play.unstablemc.gg";
const invite = unstable.links?.find((l) => l[0] === "discord")?.[1] ?? "";

// "play." / "unstablemc" / ".gg": three lines, one object.
const [host, ...rest] = address.split(".");
const lines = [`${host}.`, rest.slice(0, -1).join("."), `.${rest[rest.length - 1]}`];

export function render() {
  return `
<main>
  <section class="front" aria-labelledby="addr">
    <h1 id="addr">
      <button type="button" class="obj" data-copy="${esc(address)}" aria-label="${esc(address)}" aria-describedby="how">
        <span class="layer ink" aria-hidden="true">${lines.map((l) => `<span class="ln">${esc(l)}</span>`).join("")}</span>
        <span class="layer slab" aria-hidden="true">${lines.map((l) => `<span class="ln">${esc(l)}</span>`).join("")}</span>
      </button>
    </h1>
    <p id="how" class="vh">Copies the server address. Press it, or hold it down.</p>
    <p class="live" aria-live="polite"></p>
  </section>

  <section class="note" aria-label="Who runs it">
    <p>That's UnstableMC. I'm brick_bread, I co-own it and write its custom plugins. Java and Bedrock players join on that address. On console, add PlayUnstableMC as a friend. I also run the machine it lives on, and every game server on it gets its own Docker container. Before this I had brickSMP, which I started in 2024 after the server I used to play on shut down. Since December 2026 I've also been doing sales at Sylant, a Minecraft and VPS host, so I'm happy to talk hosting too. If something on the server is broken, tell me on <a href="${esc(invite)}" rel="noopener">the Discord</a>.</p>
    <p class="reach">My email is <a href="${esc(email[2] ?? "")}">${esc(email[1])}</a>. I'm <a href="${esc(github[2] ?? "")}" rel="noopener">Brick-Bread on GitHub</a> and ${esc(discordUser[1])} on Discord. My older projects and the rest are on <a class="nowrap" href="https://brick-bread.me/">brick-bread.me</a>.</p>
    <p class="legal">Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</p>
  </section>
</main>`;
}

// The frame tree. Labels are plain words; each frame's pane is what I actually
// spent that time on. Facts come from portfolio.json and the dated artefacts in
// public/media (see README).
import data from "../../shared/portfolio.json";

export type Frame = {
  id: string;
  label: string;
  title?: string;
  when?: string;
  text: string[]; // paragraphs, may contain links
  media?: string; // html
  weight?: number;
  heat?: number; // 0..5 on the ramp
  children?: Frame[];
};

const email = data.contact.find(([, , h]) => h?.startsWith("mailto:"))!;
const github = data.contact.find(([k]) => k === "github")!;
const discordUser = data.contact.find(([k]) => k === "discord")!;
const unstable = data.projects.find((p) => p.address)!;
const invite = unstable.links?.find(([k]) => k === "discord")?.[1] ?? "";
const brickSmp = data.projects.find((p) => p.name === "brickSMP")!;
const sylant = data.experience.find((e) => e.place === "Sylant")!;
const unstableJob = data.experience.find((e) => e.place === "UnstableMC")!;
const [game, build, storage] = data.servers;
const gh = (repo: string, text = repo) => `<a href="https://github.com/Brick-Bread/${repo}" rel="noopener">${text}</a>`;
const m = (f: string) => `media/${f}`;
const tb = (g: number) => `${Math.round(g / 1000)} TB`;
const now = (when: string) => when.replace(/present/i, "now");

export const tree: Frame = {
  id: "root",
  label: data.name,
  when: "2024 – now",
  text: [
    "I build and run Minecraft servers. I started in 2024 with brickSMP. These days it's UnstableMC, plus a sales job at Sylant.",
  ],
  heat: 2,
  children: [
    {
      id: "bricksmp",
      label: "brickSMP",
      when: brickSmp.when,
      heat: 1,
      text: ["brickSMP was my first server, and where I learned Minecraft development."],
      children: [
        { id: "bricksmp-start", label: "where it started", title: "Where it started", when: "2024", heat: 0, weight: 1.6, text: ["A server I used to play on shut down. I made brickSMP to replace it."] },
        {
          id: "bricksmp-site", label: "BrickWorks site", title: "The BrickWorks site", when: "Aug 2026", heat: 0, weight: 1.4,
          text: [`In August 2026 I made a website for the BrickWorks Network, which brickSMP was part of. The code is ${gh("brickworks-site", "on GitHub")}.`],
        },
      ],
    },
    {
      id: "now",
      label: "now",
      title: "Now",
      when: "Sep 2026 – now",
      heat: 5,
      text: [
        "Since September 2026 I've co-owned UnstableMC and written its plugins. Since December I've also worked in sales at Sylant.",
        `If you want to talk about either, my email is <a href="${email[2]}">${email[1]}</a>.`,
      ],
      children: [
        {
          id: "unstablemc",
          label: "UnstableMC",
          when: now(unstableJob.when),
          heat: 4,
          text: [
            "UnstableMC is a survival SMP for Java and Bedrock, with console players on the same map. The launch was set for Saturday 14 November 2026 at 17:30 UTC.",
            `Java players join on <strong>${unstable.address}</strong>. Bedrock uses bedrock.unstablemc.gg, port 19132. On console you add PlayUnstableMC as a friend. The Discord is <a href="${invite}" rel="noopener">${invite.replace(/^https?:\/\//, "")}</a>.`,
          ],
          media: `<figure><video src="${m("clip-serverlist.mp4")}" poster="${m("clip-serverlist-poster.webp")}" muted playsinline loop preload="none" controls width="1280" height="720" data-autoplay></video><figcaption>30 October 2026: UnstableMC in the multiplayer server list, two weeks before launch.</figcaption></figure>`,
          children: [
            {
              id: "plugins", label: "plugins", title: "UnstableMC's plugins", heat: 3,
              text: ["I write UnstableMC's custom plugins, in Java and some Skript."],
              children: [
                { id: "unstableenvoys", label: "unstableenvoys", heat: 2, weight: 1.1, text: [`My fork of AxEnvoys, changed for UnstableMC's supply drops. ${gh("unstableenvoys", "It's on GitHub")}.`] },
              ],
            },
            {
              id: "infra", label: "infrastructure", title: "Infrastructure", heat: 3,
              text: [
                `UnstableMC is self-hosted. Every game server is its own Docker container, managed through a panel. The network moved hosts in November.`,
                "On 12 November, before launch, I stress-tested one Folia region with 100 bots. Median TPS was 19.75 and the worst tick took 14.87 ms.",
              ],
              media: `<figure><img src="${m("stats-folia-bench-100p-history-2026-11-12.webp")}" width="1115" height="527" loading="lazy" alt="Benchmark dashboard: 100 players in 1 region, median TPS 19.75, worst MSPT 14.87, CPU 160.1%, memory 8.48 of 44 GB, and a history graph with player count stepping up to 400." /><figcaption>Folia stress test with bots, 12 November 2026.</figcaption></figure>`,
              children: [
                { id: "game", label: "game server", title: "The game server", heat: 2, weight: 1.2, text: [`${game.cpu}, ${game.cores} cores, ${game.memGiB} GiB of memory, Debian 13. ${game.diskUsedGiB} of ${game.diskGiB} GiB of disk used.`] },
                { id: "build", label: "build box", title: "The build box", heat: 2, weight: 0.9, text: [`An older ${build.cpu} with ${build.cores} threads and ${build.memGiB} GiB of memory. ${build.diskUsedGiB} of ${build.diskGiB} GiB of disk used.`] },
                { id: "storage", label: "storage", title: "Storage", heat: 2, weight: 0.9, text: [`A separate machine with ${tb(storage.diskGiB)}, about ${tb(storage.diskUsedGiB)} of it used.`] },
              ],
            },
            {
              id: "website", label: "website", title: "The website", heat: 3, weight: 1.3,
              text: ["I built the UnstableMC website, including the status page, which checks every server once a minute."],
              media: `<figure><img src="${m("web-unstablemc-site-fold.webp")}" width="1440" height="900" loading="lazy" alt="The UnstableMC home page: the logo, 'Survival SMP for Java and Bedrock', a Copy the IP button, and join details for Java, Bedrock and console over a screenshot of spawn." /><figcaption>The home page before launch.</figcaption></figure>`,
            },
            {
              id: "community", label: "Discord", title: "The UnstableMC Discord", heat: 3, weight: 1.1,
              text: ["On 9 November 2026 the Discord had 1,065 members. 479 of them had joined in the previous seven days."],
              media: `<figure><img src="${m("stats-discord-members-1065-2026-11-09.webp")}" width="958" height="450" loading="lazy" alt="Graph of Discord members from late October to 9 November 2026, rising to 1,065." /><figcaption>Member graph, 9 November 2026.</figcaption></figure>`,
            },
          ],
        },
        {
          id: "published", label: "published plugins", title: "Published plugins", heat: 4,
          text: ["Plugins and forks I've put on GitHub this year, outside UnstableMC's own."],
          children: [
            { id: "lively-npcs", label: "lively-npcs", heat: 3, weight: 1.2, when: "Oct 2026", text: [`NPCs for Paper 26.3 that look at you, wave, beckon and talk, with a web editor for their animations. GPL-3.0. ${gh("lively-npcs", "Source on GitHub")}.`] },
            { id: "mapprotect", label: "Brick-MapProtect", heat: 3, weight: 1.1, when: "Jul 2026", text: [`A Paper/Spigot plugin that stops players who aren't opped from breaking a map's original blocks. Protection is set per world, block placing can be toggled, and it also stops water, lava and fire griefing. ${gh("Brick-MapProtect", "Source on GitHub")}.`] },
            { id: "plan", label: "Plan fork", title: "Plan, forked", heat: 3, weight: 0.9, when: "Oct 2026", text: [`A fork of the Plan player analytics plugin, on a branch for the RaiseAMob server. ${gh("Plan", "On GitHub")}.`] },
          ],
        },
        {
          id: "sylant", label: "Sylant", title: "Sales at Sylant", when: now(sylant.when), heat: 4, weight: 1.7,
          text: [
            "Sylant does Minecraft and VPS hosting. I work in sales: server owners tell me what they're running and I help them pick the plan that fits.",
            "Having run UnstableMC myself helps when the conversation gets into hardware and setup.",
          ],
        },
        {
          id: "contact", label: "contact", title: "Contact", heat: 4,
          text: [`My email is <a href="${email[2]}">${email[1]}</a>. I'm ${discordUser[1]} on Discord. My code is on <a href="${github[2]}" rel="noopener">GitHub</a>.`],
          children: [
            { id: "email", label: "email", title: "Email", heat: 3, weight: 1, text: [`<a href="${email[2]}">${email[1]}</a>.`] },
            { id: "discord", label: "Discord", title: "Discord", heat: 3, weight: 0.9, text: [`I'm ${discordUser[1]} on Discord.`] },
            { id: "github", label: "GitHub", title: "GitHub", heat: 3, weight: 0.9, text: [`<a href="${github[2]}" rel="noopener">${github[1]}</a>, with the plugins above and a few other things.`] },
          ],
        },
      ],
    },
  ],
};

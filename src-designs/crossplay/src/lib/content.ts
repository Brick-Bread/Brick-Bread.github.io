import data from "../../../shared/portfolio.json";

export const P = data;
export const unstable = P.projects.find((p) => p.address)!;
export const smp = P.projects.find((p) => !p.address)!;
export const discordUrl = unstable.links?.find(([k]) => k === "discord")?.[1] ?? "";
export const contact = Object.fromEntries(P.contact.map(([k, v, u]) => [k, { v, u }])) as Record<string, { v: string; u?: string }>;
export const job = (place: string) => P.experience.find((e) => e.place === place)!;
const skills = Object.fromEntries(P.skills) as Record<string, string[]>;
export const gh = (repo: string) => `https://github.com/Brick-Bread/${repo}`;

/** Public repos on github.com/Brick-Bread (collected 2026-12-09). The descriptions paraphrase each repo's own. */
export const repos = [
  { name: "lively-npcs", when: "Oct 2026", lang: "Java", what: "Paper 26.3 NPCs that look at you, wave, beckon and talk, with a web animation editor" },
  { name: "unstableenvoys", when: "Oct 2026", lang: "Java", what: "our fork of AxEnvoys by Artillex Studios, used for UnstableMC's supply drops" },
  { name: "Plan", when: "Oct 2026", lang: "Java", what: "a fork of Player Analytics for the RaiseAMob server" },
  { name: "Brick-MapProtect", when: "Jul 2026", lang: "Java", what: "Paper/Spigot plugin that stops players who aren't opped from breaking a map's original blocks" },
  { name: "WNotch", when: "", lang: "C#", what: "a dynamic notch for Windows 11, with plugins for store purchase alerts and panel server monitoring" },
  { name: "RE-DITTY", when: "", lang: "Python", what: "a text-to-song web app" },
  { name: "MaterialTV", when: "", lang: "Java", what: "a Material 3 launcher for Fire TV" },
];

/** Skills, each attached to where it was used. Anything without a story goes in the last line. */
export const usedFor: [string, string][] = [
  ["Java", "lively-npcs, Brick-MapProtect, MaterialTV and UnstableMC's plugins, plus our forks of Plan and AxEnvoys"],
  ["Skript", "UnstableMC's plugins, alongside Java"],
  ["Paper", "lively-npcs (Paper 26.3) and Brick-MapProtect"],
  ["Folia", "a stress test on 11 Nov 2026: 200 simulated players across 200 regions held a median of 20 TPS"],
  ["Docker and Linux", "UnstableMC, where every game server runs in its own container"],
  ["Python", "RE-DITTY"],
];
const named = new Set(["Java", "Skript", "Paper", "Folia", "Docker", "Linux", "Python"]);
export const alsoUsed = Object.values(skills).flat().filter((s) => !named.has(s));

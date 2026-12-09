import data from "../../shared/portfolio.json";

export const P = data;
export const BASE = import.meta.env.BASE_URL.replace(/\/?$/, "/");
export const href = (slug: string) => (slug === "hub" ? BASE : `${BASE}${slug}/`);
export const media = (f: string) => `${BASE}media/${f}`;
export const PAGES = ["projects", "work", "contact"] as const;
export type Slug = "hub" | (typeof PAGES)[number];

export const unstable = P.projects.find((p) => p.address)!;
export const smp = P.projects.find((p) => !p.address)!;
export const job = (place: string) => P.experience.find((e) => e.place === place)!;
export const discord = unstable.links?.find(([k]) => k === "discord")?.[1];

/** Public repos (from the GitHub profile, collected 2026-12-09). Descriptions are the repo's own. */
export const repos = [
  { name: "lively-npcs", when: "Oct 2026", what: "Paper 26.3 NPCs that look at you, wave, beckon and talk, with a web animation editor." },
  { name: "unstableenvoys", when: "Oct 2026", what: "Our fork of AxEnvoys by Artillex Studios, used for UnstableMC's supply drops." },
  { name: "Brick-MapProtect", when: "Jul 2026", what: "Stops players who aren't opped from breaking a map's original blocks." },
];
export const gh = (repo: string) => `https://github.com/Brick-Bread/${repo}`;

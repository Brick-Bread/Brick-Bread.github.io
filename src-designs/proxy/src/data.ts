import data from "../../shared/portfolio.json";

export const P = data;
export const BASE = import.meta.env.BASE_URL.replace(/\/?$/, "/");
export const href = (slug: string) => (slug === "hub" ? BASE : `${BASE}${slug}/`);

const info = Object.fromEntries(P.info) as Record<string, string>;

/** The backends behind the proxy. Line one of each MOTD is decorative; line two comes from the data. */
export const servers = [
  { slug: "about", motd: ["the person behind the proxy", info.Role] },
  { slug: "projects", motd: ["servers I built and run", P.projects.map((p) => p.name).join(" · ")] },
  { slug: "experience", motd: ["where I've been online", [...new Set(P.experience.map((e) => e.place))].join(" · ")] },
  { slug: "skills", motd: ["loaded plugins", P.skills.map(([g]) => g).join(" · ")] },
  { slug: "contact", motd: ["open for transfers", P.contact.map(([k]) => k).join(" · ")] },
] as const;

export type Slug = "hub" | (typeof servers)[number]["slug"];
export const unstable = P.projects.find((p) => p.address)!;

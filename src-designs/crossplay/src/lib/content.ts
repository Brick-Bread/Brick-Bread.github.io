import data from "../../../shared/portfolio.json";

export const P = data;
export const info = Object.fromEntries(P.info) as Record<string, string>;
export const unstable = P.projects.find((p) => p.address)!;
export const discord = unstable.links?.find(([k]) => k === "discord");

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, "-");

/** Keys tie the same thing together across sections (a skill, the project that uses it, the job there). */
export const projectKeys = (p: (typeof P.projects)[number]) => [p.name, ...p.tags].map(norm).join(" ");
export const jobKeys = (e: (typeof P.experience)[number]) => norm(e.place);
export const skillKey = (s: string) => norm(s);

/** Pointer-edition hover hints, built only from the data. */
export function skillHint(s: string) {
  const used = P.projects.filter((p) => p.tags.some((t) => norm(t) === norm(s))).map((p) => p.name);
  return used.length ? `${s}: in ${used.join(", ")}` : "";
}
export const projectHint = (p: (typeof P.projects)[number]) => `${p.name}: ${p.tags.join(", ")}`;
export function jobHint(e: (typeof P.experience)[number]) {
  const proj = P.projects.find((p) => p.name === e.place);
  return proj ? `${e.place}: ${proj.when}` : `${e.place}: ${e.when}`;
}

export const gib = (n: number) => (n >= 1000 ? `${+(n / 1000).toFixed(1)} TB` : `${n} GiB`);

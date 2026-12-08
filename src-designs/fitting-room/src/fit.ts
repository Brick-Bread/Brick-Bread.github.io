// The question → section mapping. Content comes from ../shared/portfolio.json; this file only
// decides the ORDER of the sections and the one-line "why it's here" for each answer.
// Answers never leave the browser.

export type Build = "network" | "plugin" | "server";
export type Need = "code" | "hosting" | "both";
export type Players = 10 | 50 | 200 | 1000;
export interface Answers { build?: Build; players?: Players; need?: Need }

export const SECTIONS = ["about", "unstable", "code", "machines", "sylant", "origin", "timeline"] as const;
export type SectionId = (typeof SECTIONS)[number];

export const TITLES: Record<SectionId, string> = {
  about: "Who's measuring",
  unstable: "UnstableMC",
  code: "Plugins & code",
  machines: "The machines",
  sylant: "Sylant",
  origin: "brickSMP",
  timeline: "Timeline",
};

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

const base: Record<Build | "none", Record<SectionId, number>> = {
  none: { about: 9, unstable: 8, code: 7, machines: 6, sylant: 5, origin: 4, timeline: 3 },
  network: { unstable: 10, machines: 9, code: 7, sylant: 5, timeline: 4, origin: 3, about: 2 },
  plugin: { code: 10, unstable: 8, origin: 5, timeline: 4, machines: 3, about: 3, sylant: 2 },
  server: { origin: 10, unstable: 8, machines: 7, sylant: 6, code: 5, timeline: 3, about: 2 },
};

export function order(a: Answers): SectionId[] {
  const s = { ...base[a.build ?? "none"] };
  if (a.need === "hosting") { s.sylant += 20; s.machines += 3; }
  if (a.need === "code") { s.code += 2; }
  if (a.need === "both") { s.sylant += 6; s.code += 2; }
  if (a.players && a.players >= 200) s.machines += 0.5;
  if (a.players === 1000) { s.machines += 2; s.sylant += 2; }
  if (a.players === 10) s.origin += 2;
  return [...SECTIONS].sort((x, y) => s[y] - s[x] || SECTIONS.indexOf(x) - SECTIONS.indexOf(y));
}

/** Why a section sits where it does, phrased as the tailor's chalk note. */
export function reason(id: SectionId, a: Answers): string {
  const p = a.players;
  const crowd = p ? `${p === 1000 ? "a thousand" : p} players` : "";
  switch (id) {
    case "unstable":
      if (a.build === "network") return "You're building a network. This is the one I run.";
      if (a.build === "plugin") return "Where my plugins actually run.";
      if (a.build === "server") return "What brickSMP grew into.";
      return "The network I co-own and develop for.";
    case "code":
      if (a.build === "plugin") return "You need a plugin. Here's what I write them with.";
      if (a.need === "code" || a.need === "both") return "You asked for code.";
      return "What I build with.";
    case "machines":
      if (a.need === "hosting") return "Hosting starts with hardware. Here's what I run on.";
      if (p && p >= 200) return `At ${crowd}, the box underneath matters.`;
      if (a.build === "network") return "One container per server, on hardware I look after.";
      return "The hardware under it all.";
    case "sylant":
      if (a.need === "hosting") return "You need hosting. That's my job at Sylant.";
      if (a.need === "both") return "Code from me, hosting through Sylant.";
      return "Where I help owners pick hosting.";
    case "origin":
      if (a.build === "server") return "You're starting a server. So did I.";
      if (p === 10) return `${crowd[0].toUpperCase()}${crowd.slice(1)} is how brickSMP started too.`;
      return "Where it started.";
    case "timeline":
      return "Every role, in order.";
    case "about":
      return a.build ? "The person doing the fitting." : "Start here.";
  }
}

export const describe = (a: Answers) =>
  [
    a.build && BUILDS.find((b) => b.value === a.build)!.label,
    a.players && `~${a.players} players`,
    a.need && (a.need === "both" ? "code + hosting" : a.need),
  ].filter(Boolean).join(" · ");

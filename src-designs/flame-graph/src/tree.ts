// Builds the career "profile": one frame tree from portfolio.json.
// Used at build time (to render the call tree into index.html) and in the
// browser (to lay out and draw the flame graph). Widths are samples, not
// dates: a frame is as wide as the work under it.
import data from "../../shared/portfolio.json";

export type Frame = {
  id: string;
  label: string; // the short, call-stack style name drawn in the frame
  title: string; // the readable name
  kind: "root" | "role" | "place" | "point" | "tag" | "group" | "skill";
  when?: string;
  copy?: string[];
  hot?: boolean;
  weight?: number;
  children?: Frame[];
};

export const DATA = data;

// Short call names for known bullet points; anything else gets an automatic one.
const CALLS: [RegExp, string][] = [
  [/custom plugins/i, "plugins.custom()"],
  [/infrastructure/i, "infra.run()"],
  [/choose the right/i, "match(owner, plan)"],
  [/hands-on experience/i, "advise(hardware, setup)"],
  [/first server/i, "firstServer()"],
];
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function callName(text: string) {
  for (const [re, name] of CALLS) if (re.test(text)) return name;
  const words = text.replace(/[^\w\s]/g, "").split(/\s+/).slice(0, 2);
  return `${words.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w.toLowerCase())).join("")}()`;
}
// Which project tags go under which bullet (by meaning), the rest stay on the project.
const TAG_HOME: Record<string, RegExp> = { Java: /plugin/i, Skript: /plugin/i, Docker: /infra/i, Linux: /infra/i };

export function buildTree(): Frame {
  const exp = [...data.experience].reverse(); // oldest first, left to right
  const present = data.experience[0];
  const roles: Frame[] = exp.map((j) => {
    const project = data.projects.find((p) => p.name === j.place);
    const tags = project?.tags ?? [];
    const points: Frame[] = j.points.map((pt) => {
      const kids = tags
        .filter((t) => TAG_HOME[t]?.test(pt))
        .map((t): Frame => ({ id: `${slug(j.place)}-${slug(t)}`, label: t, title: t, kind: "tag", weight: 1 }));
      return {
        id: `${slug(j.place)}-${slug(callName(pt))}`,
        label: callName(pt),
        title: pt,
        kind: "point",
        copy: [pt],
        weight: kids.length ? undefined : Math.max(1.4, pt.length / 34),
        children: kids.length ? kids : undefined,
      };
    });
    const hot = j === present;
    const place: Frame = {
      id: slug(j.place),
      label: j.place,
      title: j.place,
      kind: "place",
      when: project?.when ?? j.when,
      copy: project ? [project.description] : undefined,
      hot,
      children: points,
    };
    return { id: `${slug(j.place)}-role`, label: j.title, title: `${j.title}, ${j.place}`, kind: "role", when: j.when, hot, children: [place] };
  });
  const skills: Frame = {
    id: "skills",
    label: "toolbox",
    title: "Skills",
    kind: "group",
    children: data.skills.map(([group, items]) => ({
      id: `skills-${slug(group as string)}`,
      label: group as string,
      title: group as string,
      kind: "group" as const,
      children: (items as string[]).map((s) => ({ id: `skill-${slug(s)}`, label: s, title: s, kind: "skill" as const, weight: 0.42 })),
    })),
  };
  const first = exp[0]?.when.split(/\s*[–-]\s*/)[0] ?? "";
  return {
    id: "root",
    label: data.name,
    title: data.name,
    kind: "root",
    when: `${first} – present`,
    copy: data.about.slice(1),
    children: [...roles, skills],
  };
}

export function walk(f: Frame, fn: (f: Frame, depth: number, parent: Frame | null) => void, depth = 0, parent: Frame | null = null) {
  fn(f, depth, parent);
  f.children?.forEach((c) => walk(c, fn, depth + 1, f));
}

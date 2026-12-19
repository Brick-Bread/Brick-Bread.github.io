import seeds from "./seeds.json" with { type: "json" };

export type Wall = {
  id: string;
  file: string; // base name in public/w/
  name: string;
  alt: string;
  credit?: string;
  focus: string; // object-position for the square crop
  shape: [number, number]; // [lobes, depth] for the hero mask
  seeds: string[];
};

const s = seeds as Record<string, string[]>;

export const WALLS: Wall[] = [
  {
    id: "skin",
    file: "brand-brick-bread-pfp",
    name: "My skin",
    alt: "brick_bread's Minecraft skin, dark hair and a dark hoodie, with a pink rim light",
    focus: "50% 40%",
    shape: [7, 0.08],
    seeds: s["brand-brick-bread-pfp"],
  },
  {
    id: "unstablemc",
    file: "brand-unstablemc-wallpaper",
    name: "UnstableMC",
    alt: "The UnstableMC banner: brick_bread's skin lit purple beside the UnstableMC logo and play.unstablemc.gg",
    focus: "27% 50%",
    shape: [12, 0.055],
    seeds: s["brand-unstablemc-wallpaper"],
  },
  {
    id: "spawn",
    file: "build-spawn-towers",
    name: "Spawn",
    alt: "UnstableMC's spawn from the ground: a grey cathedral, trees, a gold tower and a statue against a blue sky",
    focus: "52% 45%",
    shape: [8, 0.09],
    seeds: s["build-spawn-towers"],
  },
  {
    id: "farlands",
    file: "clip-farlands_broll-poster",
    name: "Far Lands",
    alt: "A player in a boat on open water, rowing toward the broken stone walls of the Far Lands",
    credit: "footage: ezals / UnstableMC",
    focus: "50% 72%",
    shape: [5, 0.13],
    seeds: s["clip-farlands_broll-poster"],
  },
  {
    id: "city",
    file: "build-iso-city",
    name: "City",
    alt: "An isometric render of a ruined city build on a grey ground, with a sign that reads Meltdown",
    focus: "50% 52%",
    shape: [4, 0.16],
    seeds: s["build-iso-city"],
  },
];

/**
 * A rounded star as a 96-point polygon (M3 Expressive's cookie and clover
 * shapes are this family). Every shape has the same point count so
 * clip-path can morph between them.
 */
export function shapePolygon([lobes, depth]: [number, number], points = 96): string {
  const pts: string[] = [];
  const max = 1 + depth;
  for (let i = 0; i < points; i++) {
    const t = (i / points) * Math.PI * 2;
    const r = (1 + depth * Math.cos(lobes * t)) / max;
    const x = 50 + 50 * r * Math.cos(t);
    const y = 50 + 50 * r * Math.sin(t);
    pts.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`);
  }
  return `polygon(${pts.join(",")})`;
}

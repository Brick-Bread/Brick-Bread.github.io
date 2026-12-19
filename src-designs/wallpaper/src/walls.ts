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
    id: "lorebook",
    file: "promo-lorebook-city",
    name: "Lorebook",
    alt: "UnstableMC key art: a player holding a pickaxe looks out over a huge white city in shafts of sunlight",
    credit: "key art: UnstableMC",
    focus: "38% 50%",
    shape: [12, 0.055],
    seeds: s["promo-lorebook-city"],
  },
  {
    id: "capital",
    file: "clip-capitalcity_broll-poster",
    name: "Capital",
    alt: "A tall cream and red tower in UnstableMC's capital city, with a stone lion statue at its foot",
    credit: "footage: ezals / UnstableMC",
    focus: "50% 22%",
    shape: [8, 0.09],
    seeds: s["clip-capitalcity_broll-poster"],
  },
  {
    id: "spawn",
    file: "clip-spawn_broll-poster",
    name: "Spawn",
    alt: "A grey clock tower at UnstableMC's spawn beside a purple statue, under a red ring in a blue sky",
    credit: "footage: ezals / UnstableMC",
    focus: "50% 48%",
    shape: [5, 0.13],
    seeds: s["clip-spawn_broll-poster"],
  },
  {
    id: "plains",
    file: "clip-amplified_plains_broll-poster",
    name: "Plains",
    alt: "Steep green cliffs of an amplified plains world with a pale mountain between them",
    credit: "footage: ezals / UnstableMC",
    focus: "50% 40%",
    shape: [4, 0.16],
    seeds: s["clip-amplified_plains_broll-poster"],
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

// The wall, as data and as markup. Used at build time (static HTML) and at runtime
// (re-laid when the width or the notes' heights change). Courses are listed bottom-up.

export type Era = {
  id: string;
  kind: "blue" | "stock";
  base: number; // courses at the default desktop width
  stamps: string[]; // short phrases pressed into the frogs, in order up the wall
  loose?: { stamp: string; note: string; id: string }[];
  top?: boolean; // the unfinished course
};

export const ERAS: Era[] = [
  { id: "before", kind: "blue", base: 3, stamps: ["shut down"] },
  { id: "bricksmp", kind: "stock", base: 4, stamps: ["brickSMP", "2024", "first server", "2026"] },
  {
    id: "unstable",
    kind: "stock",
    base: 9,
    stamps: ["UnstableMC", "Sep 2026", "co-owner", "Java", "Bedrock", "console", "Docker", "20.00 TPS"],
    loose: [{ id: "loose-plugins", stamp: "plugins", note: "What I'm on now: UnstableMC's plugins." }],
  },
  {
    id: "sylant",
    kind: "stock",
    base: 1,
    top: true,
    stamps: [],
    loose: [{ id: "loose-sylant", stamp: "Sylant", note: "Also now: selling hosting at Sylant." }],
  },
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// small, repeatable variation between stock bricks (real stocks are never one colour)
function shade(seed: number) {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * per: bricks per full course (5 on wide screens, 2 on narrow).
 * counts: courses per era. `course` is a running counter so the bond keeps alternating across eras.
 */
export function wallHTML(per: number, counts: number[]) {
  const sfx = `-${per}`;
  let course = 0;
  let n = 0;
  return ERAS.map((era, ei) => {
    const courses: string[] = [];
    const total = counts[ei];
    // spread the stamps over the era's courses, avoiding the half bats
    const stampAt = new Map<string, string>();
    const slots: string[] = [];
    for (let c = 0; c < total; c++) {
      const offset = (course + c) % 2 === 1;
      const full = offset ? per - 1 : per;
      for (let b = 0; b < full; b++) slots.push(`${c}:${b}`);
    }
    if (era.stamps.length && slots.length) {
      const step = slots.length / era.stamps.length;
      era.stamps.forEach((s, i) => {
        // stagger so stamps don't stack in one column
        const k = Math.min(slots.length - 1, Math.floor(i * step + (i % 2 ? step * 0.65 : step * 0.2)));
        stampAt.set(slots[k], s);
      });
    }
    const looseQueue = [...(era.loose ?? [])];
    for (let c = 0; c < total; c++) {
      const offset = (course % 2) === 1;
      const cells: string[] = [];
      const full = offset ? per - 1 : per;
      const isTop = era.top && c === total - 1;
      const laid = isTop ? Math.max(1, Math.ceil(full / 2)) : full;
      if (offset) cells.push(`<span class="b half ${era.kind}" aria-hidden="true"></span>`);
      for (let b = 0; b < full; b++) {
        n++;
        if (b >= laid) {
          cells.push(`<span class="b gap" aria-hidden="true"></span>`);
          continue;
        }
        const tone = era.kind === "stock" ? ` style="--v:${(shade(n) - 0.5).toFixed(2)}"` : "";
        // the last course of an era carries its loose bricks
        const loose = (c === total - 1 || isTop) && looseQueue.length && b === (isTop ? laid - 1 : Math.floor(full / 2)) ? looseQueue.shift() : undefined;
        if (loose) {
          cells.push(
            `<span class="slot"><span class="cavity" id="${loose.id}${sfx}-note">${esc(loose.note)}</span><button type="button" class="b ${era.kind} loose" aria-describedby="${loose.id}${sfx}-note loose-how"${tone}><span class="frog">${esc(loose.stamp)}</span></button></span>`,
          );
          continue;
        }
        const stamp = stampAt.get(`${c}:${b}`);
        cells.push(`<span class="b ${era.kind}" aria-hidden="true"${tone}>${stamp ? `<span class="frog">${esc(stamp)}</span>` : ""}</span>`);
      }
      if (offset && !isTop) cells.push(`<span class="b half ${era.kind}" aria-hidden="true"></span>`);
      if (isTop && laid === full) cells.push(`<span class="b half gap" aria-hidden="true"></span>`);
      if (isTop) cells.push(`<span class="line" aria-hidden="true"></span>`);
      courses.push(`<div class="course${offset ? " off" : ""}${isTop ? " top" : ""}">${cells.join("")}</div>`);
      course++;
    }
    return courses.join("");
  });
}

// On narrow screens the notes sit under their bricks, so an era only needs room for its stamps.
export function narrowCount(e: Era) {
  if (e.top) return 1;
  const items = e.stamps.length + (e.loose?.length ?? 0);
  return Math.max(2, Math.ceil(items / 1.5) + 1);
}

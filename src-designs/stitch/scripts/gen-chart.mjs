// Compiles the hand-charted text grids in ../motifs into the sampler
// (JSON for the knitting worker, SVG for the no-JS view, swatches for the key).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Grid, TILES, parseGrid, parseGlyphs, stampWord, textWidth, chartSvg } from "./chart.mjs";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const read = (p) => readFileSync(here(p), "utf8");
export const ORDER = ["brick", "loaf", "rack", "controller", "door", "tag"];
const motifs = Object.fromEntries(ORDER.map((m) => [m, parseGrid(read(`../motifs/${m}.txt`))]));
for (const [k, g] of Object.entries(motifs)) {
  if (g.length !== 16 || g.some((l) => l.length !== 16)) throw new Error(`motif ${k} is not 16x16`);
}
const glyphs = parseGlyphs(read("../motifs/glyphs.txt"));
const data = JSON.parse(read("../../shared/portfolio.json"));
const name = data.name.toLowerCase();
const YEAR = "2026";
for (const ch of name + YEAR) if (!glyphs[ch]) throw new Error(`no charted glyph for "${ch}" in motifs/glyphs.txt`);
const MAP = { W: 1, R: 2 };

function sampler(cols, nameLines, perRow, gap) {
  const rowsOfMotifs = Math.ceil(ORDER.length / perRow);
  const rows = 2 + 3 + nameLines.length * 11 + 9 + 3 + 5 + 4 + rowsOfMotifs * 16 + (rowsOfMotifs - 1) * 5 + 4 + 2 + 2;
  const g = new Grid(cols, rows);
  g.ribbing(0, 2);
  g.ribbing(rows - 2, 2);
  g.frame(1, 3);
  for (const [c, r] of [[3, 3], [cols - 4, 3], [3, rows - 4], [cols - 4, rows - 4]]) g.set(c, r, 2);
  let r = 2 + 3 + 2;
  for (const w of nameLines) { stampWord(g, glyphs, w, Math.floor((cols - textWidth(glyphs, w)) / 2), r, 1); r += 11; }
  stampWord(g, glyphs, YEAR, Math.floor((cols - textWidth(glyphs, YEAR)) / 2), r, 2); r += 9 + 3;
  // One peerie row between the lettering and the motifs.
  const tw = TILES.diamond[0].length, reps = Math.floor((cols - 12) / tw), p0 = Math.floor((cols - reps * tw) / 2);
  for (let rr = 0; rr < 5; rr++) for (let c = 0; c < reps * tw; c++) {
    if (TILES.diamond[rr][c % tw] === "X") g.set(p0 + c, r + rr, 2);
  }
  r += 5 + 4;
  const width = perRow * 16 + (perRow - 1) * gap;
  const c0 = Math.floor((cols - width) / 2);
  ORDER.forEach((m, i) => {
    const row = Math.floor(i / perRow), col = i % perRow;
    g.stamp(motifs[m], c0 + col * (16 + gap), r + row * 21, MAP);
  });
  return g;
}

const W = sampler(84, [name], 3, 8);
const split = name.indexOf("_") >= 0 ? [name.slice(0, name.indexOf("_") + 1), name.slice(name.indexOf("_") + 1)] : [name];
const N = sampler(46, split, 2, 6);
const motifGrids = Object.fromEntries(ORDER.map((k) => { const g = new Grid(16, 16); g.stamp(motifs[k], 0, 0, MAP); return [k, g.toJSON()]; }));
mkdirSync(here("../src/generated"), { recursive: true });
writeFileSync(here("../src/generated/charts.json"), JSON.stringify({ wide: W.toJSON(), narrow: N.toJSON(), motifs: motifGrids, order: ORDER }) + "\n");
const alt = `A knitted sampler: ${data.name} ${YEAR} in undyed wool on slate blue, over six motifs: a brick, a loaf, a server rack, a controller, a door and a tag`;
writeFileSync(here("../public/sampler-wide.svg"), chartSvg(W, { title: alt }));
writeFileSync(here("../public/sampler-narrow.svg"), chartSvg(N, { title: alt }));
console.log(`sampler: wide ${W.cols}x${W.rows}, narrow ${N.cols}x${N.rows}`);

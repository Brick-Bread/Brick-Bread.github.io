// Compiles the hand-charted text grids in ../motifs into the hero charts
// (JSON for the knitting worker, SVG for the no-JS / static view).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Grid, TILES, parseGrid, parseGlyphs, stampWord, textWidth, chartSvg } from "./chart.mjs";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const read = (p) => readFileSync(here(p), "utf8");
const motifs = Object.fromEntries(["brick", "loaf", "rack"].map((m) => [m, parseGrid(read(`../motifs/${m}.txt`))]));
for (const [k, g] of Object.entries(motifs)) {
  if (g.length !== 16 || g.some((l) => l.length !== 16)) throw new Error(`motif ${k} is not 16x16`);
}
const glyphs = parseGlyphs(read("../motifs/glyphs.txt"));
const data = JSON.parse(read("../../shared/portfolio.json"));
const name = data.name.toLowerCase();
for (const ch of name) if (!glyphs[ch]) throw new Error(`no charted glyph for "${ch}" in motifs/glyphs.txt`);

const MOTIF_MAP = { B: 1, S: 2 };
const ORDER = ["brick", "loaf", "rack"];

// Wide chart: name at 2x, a row of motifs, peerie bands, ribbing top and bottom.
function wide() {
  const cols = 132;
  const nameW = textWidth(glyphs, name) * 2;
  const rows = 2 + 1 + 5 + 3 + 18 + 3 + 16 + 1 + 5 + 1 + 2;
  const g = new Grid(cols, rows);
  let r = 0;
  g.ribbing(r, 2); r += 3;
  g.band(r, TILES.zigzag, 1); r += 5 + 3;
  stampWord(g, glyphs, name, Math.floor((cols - nameW) / 2), r, 2, 2); r += 18 + 3;
  const n = Math.floor((cols + 2) / 18), start = Math.floor((cols - (n * 18 - 2)) / 2);
  for (let i = 0; i < n; i++) g.stamp(motifs[ORDER[i % 3]], start + i * 18, r, MOTIF_MAP);
  r += 16 + 1;
  g.band(r, TILES.zigzag.slice().reverse(), 2); r += 5 + 1;
  g.ribbing(r, 2);
  return g;
}

// Narrow chart for phones: the name on two lines at 1x, three motifs.
function narrow() {
  const cols = 50;
  const split = name.indexOf("_") >= 0 ? [name.slice(0, name.indexOf("_") + 1), name.slice(name.indexOf("_") + 1)] : [name];
  const rows = 2 + 1 + 4 + 3 + split.length * 9 + (split.length - 1) * 2 + 3 + 16 + 1 + 4 + 1 + 2;
  const g = new Grid(cols, rows);
  let r = 0;
  g.ribbing(r, 2); r += 3;
  g.band(r, TILES.checks, 1); r += 4 + 3;
  split.forEach((w, i) => {
    stampWord(g, glyphs, w, Math.floor((cols - textWidth(glyphs, w)) / 2), r, 2, 1);
    r += 9 + (i < split.length - 1 ? 2 : 0);
  });
  r += 3;
  for (let i = 0; i < 3; i++) g.stamp(motifs[ORDER[i]], 1 + i * 16, r, MOTIF_MAP);
  r += 16 + 1;
  g.band(r, TILES.checks, 2); r += 4 + 1;
  g.ribbing(r, 2);
  return g;
}

const W = wide(), N = narrow();
const motifGrids = Object.fromEntries(Object.entries(motifs).map(([k, lines]) => {
  const g = new Grid(16, 16); g.stamp(lines, 0, 0, MOTIF_MAP); return [k, g.toJSON()];
}));
mkdirSync(here("../src/generated"), { recursive: true });
writeFileSync(here("../src/generated/charts.json"), JSON.stringify({ wide: W.toJSON(), narrow: N.toJSON(), motifs: motifGrids }) + "\n");
const alt = `Knitted chart: ${data.name} in slate yarn over a row of brick, loaf and server-rack motifs`;
writeFileSync(here("../public/chart-wide.svg"), chartSvg(W, { title: alt }));
writeFileSync(here("../public/chart-narrow.svg"), chartSvg(N, { title: alt }));
console.log(`charts: wide ${W.cols}x${W.rows}, narrow ${N.cols}x${N.rows}`);

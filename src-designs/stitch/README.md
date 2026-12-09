# Stitch (remake)

One sampler and its key. The sampler carries "brick_bread 2026" and six
hand-charted motifs (brick, loaf, server rack, controller, door, tag) in undyed
wool and brick red on a slate-blue ground. Below it, the key explains each
motif in the order it sits on the panel. The page ends on the selvedge label,
which carries the Mojang notice.

- Build: `npm install && npm run build` → `../../designs/stitch/`.
- `motifs/*.txt` are the hand-authored 16×16 motifs, and `motifs/glyphs.txt` the
  letters and digits. `scripts/gen-chart.mjs` compiles them into
  `src/generated/charts.json` (for the canvas) and `public/sampler-*.svg` (the
  no-JS image).
- The sampler is shown finished. "Knit it again" replays the knit once, one row
  every 40 ms from the bottom up, in a Web Worker on an OffscreenCanvas
  (`?main-thread` forces the fallback). Hovering tugs nearby stitches 1–2 px.
  Under prefers-reduced-motion there is no replay link and no tug.
- Type: Literata; Jersey 10 only for the yarn symbols in the key.
- Brick red #E8A08C is used for stitches and marks only, never text.

# Seed (remake)

Part 3 brief #7 of `reports/AI design tells and how to avoid them.md`: a printed map plate and its
gazetteer.

- The plate (≈62% width, neat line, A–H / 1–6 grid references) shows terrain generated from the seed
  `fnv1a("brick_bread")`. Places push the land up or down where they sit (`shaping()` in
  `src/noise.ts`), so the lake, the hill, the ridge and the island survive any seed.
- `scripts/gen-fallback.ts` prints the plate for the name seed to `public/plate.svg` at build time
  (marching squares, water tint as an embedded 1-px-per-cell PNG). That SVG is what everyone sees
  first, with or without JS.
- **Reroll** (below the plate) draws the same terrain function on a 2D canvas and tweens between
  the two height fields over 2 s (sine in/out); labels and symbols don't move. "Back to
  brick_bread's seed" returns. Reduced motion swaps instantly. Nothing else moves.
- The gazetteer is alphabetical, with grid references computed from each place's position:
  Brickhill (brickSMP), Folia Ridge (Folia stress test, 11 Nov 2026), Lively Wood (lively-npcs),
  Map Keep (Brick-MapProtect), Notch Island (WNotch), Post (contact), Sylant, Unstable Water
  (UnstableMC). Forks (AxEnvoys, Plan, BrickSMP repo) are deliberately not shown.
- Overpass throughout; Overpass Italic only for the water feature, as on printed maps.
- Real material: the "great sea" b-roll still by ezals (`public/img/great-sea.webp`), Discord count
  from the 9 Nov 2026 screenshot, Folia numbers from the 11 Nov 2026 benchmark.
- Not done: a second plate of the real brickSMP seed (the seed isn't available).
- No three.js any more: the old WebGPU/TSL renderer was replaced by a 2D canvas because the plate is
  small and bounded, which drops ~220 KB gzip and keeps the reroll identical to the printed SVG.

Build: `npm install && npm run build` (regenerates portfolio.json and plate.svg) →
`../../designs/seed/`. `public/preview.png` is the gallery thumbnail.

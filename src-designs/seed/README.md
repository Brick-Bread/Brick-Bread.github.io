# Seed

Direction 7 from `reports/Animated portfolio design patterns.md`: worlds grow from a seed.
The page's background is a contour map generated from `fnv1a("brick_bread:<UTC date>")`, so the map
changes every day but is the same for everyone. Projects are pinned to summits, skills are
"biomes", and the corner shows the seed plus X/Z/elevation under the pointer.

## How it's put together

- **One terrain function, three runtimes.** `src/noise.ts` (2D simplex, Ashima/Gustavson, 4-octave
  fbm) runs in the browser for summit finding and the coordinate readout, and in Node at build time
  (`scripts/gen-fallback.ts`, uses Node's built-in TS type stripping). `src/map.ts` is its TSL twin.
- **Live map** (`src/map.ts`): Three.js 0.187 `WebGPURenderer` with a fullscreen TSL node shader
  (`QuadMesh` + `MeshBasicNodeMaterial`). WebGPU where available, WebGL 2 backend otherwise
  (automatic). Contours from `fract(h / interval)` with `fwidth` anti-aliasing, index contour every 5th,
  shoreline, screen-space relief shading, survey grid, paper grain. Renders only on scroll, resize,
  pointer lift (lerp 0.07) and tweens. No continuous loop.
- **Leaders** (`src/leaders.ts`): every `[data-pin]` label finds the best nearby peak that isn't
  under text, and a leader line draws to it with GSAP DrawSVG (0.8 s `expo.out`). Unclaimed peaks get
  spot heights. Elevations are map units derived from the noise, not measurements.
- **Reroll**: tweens `uSeedMix` between two seeds over 2 s `sine.inOut`; labels stay put, leaders
  retract and redraw to the new peaks. "Today's seed" goes back.
- **Intro**: land rises out of the sea over 2 s, then the leaders draw.
- **Fallback**: `public/fallback.svg` (marching squares over the default `brick_bread` seed,
  ~99 KB gzip) is the CSS background. It's used without JS, without WebGL/WebGPU, under Save-Data,
  and with reduced motion or Motion: Off; reroll and coordinates are hidden then.
- Motion toggle: System / On / Off, persisted as `seed-motion`.

## Build

```
npm install
npm run build   # portfolio.json → fallback.svg → ../../designs/seed/
```

Up front: ~34 KB gzip JS (GSAP + DrawSVG + noise) and 3 KB CSS. The renderer chunk
(three/webgpu + TSL, ~221 KB gzip) loads only when the live map is used.
`public/preview.png` is the gallery thumbnail.

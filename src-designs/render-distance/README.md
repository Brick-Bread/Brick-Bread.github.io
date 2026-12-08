# Render Distance

Direction 15 from `reports/Animated portfolio design patterns.md`.

The page is cut into 64 px chunks anchored to the document origin (48 px under 760 px wide).
Words in chunks near the "player" resolve from Tiny5 pixel placeholders into Public Sans;
chunks further out stay in fog. The player is the pointer, lerped at 0.08, or the focused
element, or the viewport centre. Each chunk resolves over 300 ms after `distance × 40 ms`.

- Astro, static output, one vanilla TS module (`src/scripts/rd.ts`), no libraries.
- Real text is always in the DOM. Each word is a `.w` span (wrapped at build time by
  `src/lib/words.ts`); the pixel placeholder is a CSS `::after` with `content: attr(data-p) / ""`
  so screen readers don't read it twice.
- The light ground behind loaded chunks is a 2D canvas that redraws only while the player
  moves or tiles are fading in.
- Render distance slider: 2–32, persisted (`rd-r`). 32 loads everything.
  Defaults: 6 with a mouse, 32 on touch or with reduced motion.
- Motion toggle: System / On / Off, persisted (`rd-motion`). Off = no lerp, no fades.
- Without JS everything is plain resolved text and the controls are hidden.

## Build

```
npm install
npm run build   # regenerates ../shared/portfolio.json, writes ../../designs/render-distance/
```

`public/preview.png` is the gallery thumbnail (1280×800); it is copied into the build.

# Wallpaper

A Material 3 Expressive page, laid out like harry-w.dev: a sticky profile and navigation
rail on the left, then overview, servers, work, tools and about. Every colour on it is a
Material You role (`--md-*`) generated from a wallpaper: the UnstableMC banner, brick_bread's
skin, the spawn, the Far Lands (footage: ezals / UnstableMC) or a city build. The hero shows
the wallpaper in an M3 shape that morphs when it changes.

- "Wallpaper and style" opens a bottom sheet like Android's picker: five wallpapers, up to
  four colours pulled from each (Celebi quantizer + Score, as Android does), Tonal spot /
  Vibrant / Expressive, System / Light / Dark, and any colour from a colour input. The choice
  is saved in localStorage and restored before first paint by an inline script.
- Colour: `@material/material-color-utilities`, 2025 spec. `scripts/mcu.gen.mjs` is a bundled
  copy (the package's extensionless imports don't load in plain Node), built by `npm run mcu`.
- Seeds are precomputed into `src/seeds.json` with `npm run seeds` (needs `dwebp`, reads the
  originals in /root/portfolio-assets/web). The default scheme is baked into `<head>` at build.
- Stack: Vite + vanilla TypeScript. Font: Google Sans Flex only (the wght+ROND latin subset,
  71 KB, OFL). Icons: Material Symbols Rounded, inlined at build.
- Motion: spring easings via `linear()`; shape morphs on buttons, swatches and the hero;
  re-theming is a circular View Transition from the control you pressed. All of it is off
  under `prefers-reduced-motion`.
- Build: `node ../shared/gen-data.mjs && npm install && npm run build` → `../../designs/wallpaper/`.

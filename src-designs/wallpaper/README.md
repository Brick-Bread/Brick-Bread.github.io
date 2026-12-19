# Wallpaper

A Material 3 Expressive page, laid out like harry-w.dev: a sticky profile and navigation
rail on the left, then overview, projects, experience and about. Every colour on it is a
Material You role (`--md-*`) generated from a wallpaper: brick_bread's skin (the default), the
UnstableMC Lorebook key art, or trailer shots of the capital, the spawn and the amplified plains
(footage: ezals / UnstableMC). The hero shows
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
- Motion: spring easings via `linear()`; shape morphs on buttons, cards, chips, swatches and the
  hero (which morphs in from a circle on load); re-theming is a circular View Transition from the
  control you pressed. Scroll-driven animations (`animation-timeline`, behind `@supports`) lift
  cards into place, drop the heading dots, pop the chips and turn the hero shape as you scroll;
  they only translate or scale, so nothing is hidden without them. All of it is off under
  `prefers-reduced-motion`.
- **This is the live site.** Build: `node ../shared/gen-data.mjs && npm install && npm run build`.
  It builds with canonical and Open Graph tags and `scripts/publish-live.mjs` copies it into the repo root
  (`index.html`, `assets/`, `fonts/`, `w/`). `og.png` at the root is a 1200×630 capture of the page.
  The old terminal portfolio lives at `/terminal/` and still reads `/data.js`.
- The default wallpaper is brick_bread's skin. The picker opens from the hero picture only.
- Notch shots are brick_bread's own screenshots from their Nextcloud (1–2 Oct and 2 Nov 2026),
  cropped to the app. They confirmed Notch is their work; nothing else from that folder is used.

- Layout (Dec 2026, after "too much going on"): one full-screen page per section, CSS scroll snapping
  (mandatory on desktop, proximity on phones) plus a wheel handler in `main.ts` so one wheel or
  trackpad gesture moves exactly one page; pages taller than the screen scroll normally inside.
- Live numbers: players online from a public status lookup, Discord members and online from
  Discord's public invite counts (discord.gg/joinunstable). Both cache 5 minutes and fall back
  to nothing / the dated figure.

# Live Wire

A schematic with one input and three outputs. You are the input terminal at the top left.
Three switches decide where the signal goes: play (the address and Discord), hire (what I
write and how to reach me) and read (how I got here, about 200 words). Flipping one closes
it, the copper signal travels down that path once (0.6 s), and the lamp at its end lights
over the text it belongs to. All three texts are always in the page and readable; the
switches only change emphasis. Flip the same switch again to open it.

- Stack: Vite + TypeScript, no animation library (the signal is an SVG path drawn with
  `stroke-dashoffset` and the Web Animations API). Fonts: B612 for text, B612 Mono for
  component labels. Colours: #F1F1EE, #1C1C1C, copper #9A5522.
- The drawing is generated at build time in `src/render.ts` as two fixed SVGs (wide, and
  narrow under 760 px); switch buttons are real `<button aria-pressed>`s laid over it.
- Component labels are true facts: U1 the game box's CPU and cores, D1 the storage,
  J1 the editions that can join, U2 the languages I write, C1 since 2024.
  The signal fades slightly along long runs.
- Reduced motion: the switch closes and the lamp lights at once, with no travel.
- No JS: the switches are drawn with their names, and everything else is the same.
- Build: `node ../shared/gen-data.mjs && npm install && npm run build` → `../../designs/live-wire/`.

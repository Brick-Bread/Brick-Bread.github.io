# Live Wire

One signal runs the page. It starts at a source at strength 15, loses one unit per
segment of wire (the line dims in steps), and a repeater at every section boundary
restores it to 15 after holding it for 1–4 ticks of 0.1 s. Each section heading is a
lamp that ignites (Sixtyfour's SCAN axis, `steps(3)` over 0.15 s) when the signal
reaches it. Scrolling moves the target; the signal travels there, pausing at repeaters.

- Stack: Vite + TypeScript + GSAP (DrawSVG, ScrollTrigger). Fonts: Sixtyfour (lamps only), Onest.
- Content: rendered at build time from `../shared/portfolio.json` (`src/render.ts`).
- Build: `node ../shared/gen-data.mjs && npm install && npm run build` → `../../designs/live-wire/`.
- The wire is computed at runtime from the layout and rebuilt on resize (ResizeObserver).
  Segment length is chosen per span so the signal never dies between repeaters.
- Motion toggle (System/On/Off) in `localStorage["lw-motion"]`; `?motion=off` forces it off.
  Off, reduced motion or no JS: the wire is fully powered and every lamp is lit
  (no JS shows a static CSS rail instead of the SVG).
- No live data.

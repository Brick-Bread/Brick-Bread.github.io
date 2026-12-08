# Running Bond

The portfolio laid as a brick wall in running bond. Every content block is a brick,
each section is one course, and alternate courses are laid from opposite ends.

- Stack: Vite + TypeScript + GSAP (ScrollTrigger, DrawSVG, Draggable, CustomEase) + Rapier 2D (WASM, lazy-loaded on the first pull).
- Content: rendered at build time from `../shared/portfolio.json` (`src/render.ts`, injected by a Vite HTML transform).
- Build: `node ../shared/gen-data.mjs && npm install && npm run build` → `../../designs/running-bond/`.
- Motion: bricks drop 14 px with `back.out(1.4)` over 0.45 s, staggered 0.06 s; struck joints draw over 0.3 s linear;
  knocks spring back over 0.12 s on cubic-bezier(0.175, 0.885, 0.12, 1.775).
- Loose bricks (soldier courses and header bricks) can be dragged ±10 px; pull more than ~56 px and release and the
  brick pops out, falls under Rapier physics to the bottom of the viewport, settles, then is relaid. Pointer devices only.
- Motion toggle (System/On/Off) is stored in `localStorage["rb-motion"]`; `?motion=off` forces it off.
- No live data.

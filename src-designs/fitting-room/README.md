# The Fitting Room

The portfolio opens the way a Sylant sales call does: what are you building, for roughly how many
players, and do you need code or hosting? The answers reorder the portfolio below. A network leads
with UnstableMC and the machines, a plugin leads with the code, hosting leads with Sylant. Every
order ends at the same contact block.

- Stack: Astro (static HTML for the default order) + one Svelte 5 island (`src/components/Fitter.svelte`)
  + GSAP 3.15 (Flip, Draggable, InertiaPlugin, SplitText; loaded after hydration).
- Build: `npm install && npm run build` → `../../designs/fitting-room/` (served from `/designs/fitting-room/`).
- Content: `../shared/portfolio.json`. The question → section mapping and the "why it's here" notes are
  in `src/fit.ts` (kept beside the design because `data.js` is shared by every design).
- Motion: nothing moves until the visitor answers. Reflow is Flip, 0.7 s expo.out, stagger 0.05 s.
  Moved headings re-enter through SplitText line masks, 0.6 s. The player tape is a Draggable with inertia
  snapping to 10 / 50 / 200 / 1000 (also arrow keys, Home/End, or click a number).
  The Motion toggle (System/On/Off, localStorage `fr-motion`) turns all of it into instant reorders.
- No JS: the form's radio buttons render and the default order shows. Answers never leave the browser.
- Live status for play.unstablemc.gg comes from the public `https://api.mcsrvstat.us/3/` API (cached 60 s,
  hidden on failure). A custom endpoint only needs `{ "online": true, "players": { "online": 8 } }`.

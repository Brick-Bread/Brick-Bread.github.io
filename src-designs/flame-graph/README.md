# Flame Graph

Design 6 from the research report: experience, projects and skills as one
profiler-style flame graph. d3-hierarchy's partition lays out the frame tree
(`src/tree.ts`, built from `../shared/portfolio.json`), a 2D canvas draws it, and
GSAP tweens the zoom. Frame widths are samples of the work (how much sits under
each frame), not dates; each frame carries its own dates from the data.

- Build: `npm install && npm run build` → `../../designs/flame-graph/` (relative base, works at `/designs/flame-graph/`).
- All content is rendered into `index.html` at build time (`src/render.ts`, via a Vite
  `transformIndexHtml` hook): the "Call tree" nested list is the accessible version of the
  graph, and the canvas is `aria-hidden`.
- `#f-<frame-id>` in the URL opens the graph zoomed on that frame.
- Live: player count from `https://api.mcsrvstat.us/3/play.unstablemc.gg`, cached 5 min, hidden on failure.
- The "ticks" unit counts 20 ticks per second from the 1st of a role's start month; it is labelled as such.

A later version could load a real, sanitised profiler export (e.g. spark or
async-profiler collapsed stacks) from one of the plugins as a second graph:
parse `frame;frame;frame count` lines into the same `Frame` shape.

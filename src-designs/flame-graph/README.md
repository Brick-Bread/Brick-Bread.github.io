# Flame Graph (remake)

One instrument: a sentence, the graph across the full width, and a reading pane
for the selected frame. The default selection is "now". Click a frame to zoom it
to the full width (0.5 s, expo out; instant under reduced motion); clicking it
again, or Esc, steps back to its parent.

- Build: `npm install && npm run build` → `../../designs/flame-graph/`.
- `src/frames.ts` holds the frame tree and each pane's text, from
  `../shared/portfolio.json` and the dated artefacts in `public/media/`.
- `src/render.ts` lays the tree out with d3-hierarchy's partition at build time
  and writes it as nested lists of links, so the graph and every pane exist
  without JS (links + `:target` show panes).
- Heat ramp #FBE3A1 → #B3401A: the hotter the frame, the closer it is to now.
  Widths are relative only; no axis or numbers are drawn.
- Not included: the brief's "a real one" spark-profile tab. No spark export was
  supplied; the infrastructure pane shows the real Folia stress-test dashboard
  (12 Nov 2026, bots) instead. Add a sanitised spark export here when there is one.

# Shifts

Design 11 from the research report: the page keeps server hours. Light follows
the visitor's local clock (day shift 07:00–19:00, night shift 19:00–07:00, each
changeover crossing over 20 real minutes). By day the player-facing half leads,
by night the operator half. Both halves are always on the page.

- Build: `npm install && npm run build` → `../../designs/shifts/` (served at `/designs/shifts/`).
- Content: `../shared/portfolio.json` (regenerated from `data.js` by the build script).
- `?shift=day` / `?shift=night` pin a stable hour (13:00 / 01:00).
- Fonts: Gambarino + Supreme from Fontshare (api.fontshare.com).
- `src/palette.js` is inlined into `<head>` so the first paint already has the right light.

## Live data

- Player count: `https://api.mcsrvstat.us/3/play.unstablemc.gg`, client-side, cached
  5 min in sessionStorage, hidden on failure.
- Aggregate machine load (night side): **not wired up yet**. Set `LOAD_URL` in
  `src/main.ts` to an endpoint returning aggregated, non-identifying percentages:

```json
{ "cpu": 23.5, "mem": 41.2, "updated": "2026-12-08T23:00:00Z" }
```

`cpu` and `mem` are averages across the game and build machines (0–100). The
readout stays hidden until a fetch succeeds; nothing is simulated.

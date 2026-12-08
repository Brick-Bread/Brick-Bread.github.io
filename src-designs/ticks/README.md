# Twenty Ticks (`/designs/ticks/`)

Direction 1 from `reports/Animated portfolio design patterns.md`. Every animation is a whole
number of 50 ms server ticks (6, 12 or 40) and moves in `steps()`. A counter in the corner runs
at 20 TPS; scrolling fast "lags" it to ~17 TPS, the second-bar in the hero shows the missed ticks
hatched, and the stepped wipes coarsen until it recovers over 40 ticks.

```
npm install
npm run build   # regenerates ../shared/portfolio.json, builds into ../../designs/ticks/
```

Stack: Astro 7 (static, `base: /designs/ticks`), GSAP 3.15 core (ticker + tweens), Martian Mono
(wdth axis) and Familjen Grotesk via @fontsource-variable.

## Live data

- **Player status** comes from the public `https://api.mcsrvstat.us/3/play.unstablemc.gg`
  (cached 5 min in sessionStorage, hidden if it fails).
- **TPS** is simulated (labelled "simulated") until a real endpoint exists. Build with
  `PUBLIC_TPS_URL=https://…/tps.json npm run build` and the page polls it every 10 s.
  Expected response (CORS-enabled, cache ~10 s):

  ```json
  { "tps": 19.97, "updatedAt": "2026-12-08T22:00:00Z" }
  ```

  Only `tps` (0–20) is read. The label switches to "live from play.unstablemc.gg"; the scroll lag
  is still applied on top as a local joke.

## Motion

System / On / Off toggle (persisted in `localStorage["ticks-motion"]`), `?motion=off|on` also works.
Off or reduced motion: no wipes, no ticking, static "20.0 TPS". Without JS the full content renders
and the counter stays hidden. Keyboard: J / K jump between sections.

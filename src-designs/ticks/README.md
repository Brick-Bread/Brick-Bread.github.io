# Twenty Ticks (`/designs/ticks/`)

Remake per Part 3 #1 of `reports/AI design tells and how to avoid them.md`: the whole page is one
second on the server, exactly twenty rows, one per tick. No sections, no nav.

- Tick 1 is the reading: 20.00 TPS and 0.63 MSPT on UnstableMC, dated 28 October 2026 (from
  brick_bread's own screenshot of the in-game bar), above the 20-cell bar.
- Ticks 2–20 are short true lines: the origin (3), what a tick does (5), the shipped plugins and the AxEnvoys fork (7–9),
  the three jobs (11–13), the Folia stress test, which gets the one long row (14), the hardware (17),
  and how to reach me (20). A link under tick 20 goes to brick-bread.me for everything else.
- Motion: on load the marker walks 1 → 20 in exactly one second (20 × 50 ms) and stops. Press the
  bar to run another second. The dial next to it (20 / paused) is the motion control and is
  remembered; reduced motion starts paused. Without JS the bar is full and static.
- Red #C8102E only marks a tick that ran long: the 19.75 median TPS in the 100-bot Folia run,
  and missed ticks on the bar if a live reading below 20 ever arrives.

## Live TPS

None by default: there is no endpoint yet, so the page shows the dated reading and never a
"simulated" one. Build with `PUBLIC_TPS_URL=https://…/tps.json npm run build` to read a real one.
Expected JSON (CORS-enabled, cached ~10 s):

```json
{ "tps": 19.98, "mspt": 4.2, "at": "2026-12-09T20:00:00Z" }
```

The caption then says "play.unstablemc.gg right now, … checked N min ago".

Real material (copied into `public/`): `stats-folia-bench-100p-history-2026-11-12.webp`. Numbers from
`stats-folia-bench-200p-tiles-2026-11-11.webp` and `stats-tps-bar-2026-10-28.webp` are quoted with
their dates. Plugin facts come from the public GitHub (via `/root/portfolio-assets/MANIFEST.md`).

Stack: Astro 7, no animation library. Type: Martian Mono only (width axis: rows 87.5%, figures
112.5%). Colours: #E3E6E8 / #16191C, red #C8102E.
Build: `npm install && npm run build`, then regenerate `preview.png` (the build wipes the folder).

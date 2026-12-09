# Last Day Online (`/designs/last-day-online/`)

Remake per Part 3 #3 of `reports/AI design tells and how to avoid them.md`: the story as one dated
transcript, readable top to bottom from the first frame.

- Opens on the old server's last restart, labelled as a reconstruction. The countdown is the one
  moment of motion: on load it counts 10 → 0 (0.3 s a step, under 5 s), then "Connection lost"
  appears. "Watch the intro again" at the bottom replays it. Reduced motion: no countdown, the
  line reads "10…" and everything is shown.
- Then dated jumps (2024, 2026, September, October, November, December 2026), which are the only
  larger type. Skills and hardware are left out; the log points to brick-bread.me for those.
- The last line is the email address.
- The only control is "show timestamps" (remembered in localStorage). Without JS the whole log is
  static and the timestamps stay hidden.
- No live data, no player names, no invented messages from other people. Lines from brick_bread
  restate facts from data.js and `/root/portfolio-assets/MANIFEST.md`.

Real material (copied into `public/`): `stats-tps-bar-2026-10-28.webp` (20.00 TPS, 0.63 MSPT on
28 Oct 2026) and `clip-serverlist.mp4` + poster (UnstableMC in the multiplayer list; the Windows
clock in the recording reads 30/10/2026 06:47). The maintenance line quotes the 30 Oct maintenance
card. The clip has controls, plays only in view and only when motion is allowed.

Stack: Astro 7, no animation library. Type: Atkinson Hyperlegible Next + Atkinson Hyperlegible
Mono (timestamps only). Colours: #26303A / #E8ECEF / system lines #9CC9F2.
Build: `npm install && npm run build`, then regenerate `preview.png` (the build wipes the folder).

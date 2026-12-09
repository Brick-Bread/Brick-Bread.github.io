# Container Yard (remake)

Part 3 brief #5 of `reports/AI design tells and how to avoid them.md`.

A top-down plan of the UnstableMC yard, drawn as SVG at build time (`content.mjs`), next to a dock
that shows one container's text at a time.

- Containers are the public server names from unstablemc.gg/status: **Network** (the proxy),
  **Lobby**, **Main** (the survival SMP), **Bedrock**. Plus **infra** (the machine they sit on) and
  **brick_bread** (about). The gate at the yard's edge is contact. 20 ft and 40 ft boxes are drawn
  to scale (30 plan px = 1 m).
- Selecting a container opens its text in the dock, which slides in from the gate side (0.3 s, off
  under reduced motion). Without JS the plan links jump to the sections, which are all visible.
- Real material in `public/img/`: brick_bread's skin portrait, the status page he built, the spawn
  screenshot, an in-game Main screenshot (29 Oct 2026), the Discord card by ezals, the Folia
  stress-test tiles (11 Nov 2026) and a btop capture of the earlier 7950X box (9 Nov 2026).
- **Lamp**: only Network has one. It lights from a public status query of `play.unstablemc.gg`
  (cached 2 min, timestamped in words, absent on failure). Per-container lamps are left out because
  there is no per-server data this page can read.
  - The owner's own endpoint `https://unstablemc.gg/api/status.json`
    (`{"online":true,"players":{"online":10,"max":10000},"checkedAt":"…"}`) would be better, but it
    sends no CORS header. Adding `add_header Access-Control-Allow-Origin https://brick-bread.me;` in
    nginx would let `src/main.ts` read it instead. For per-container lamps, extend it with
    `"servers":[{"id":"network","up":true},{"id":"lobby","up":true},…]` (ids match `data-box`).
- **Watch the crane** (top-right of the plan, only if WebGL exists) lazy-loads the R3F scene
  (~350 KB gzip). It mirrors the plan's coordinates; the gantry fetches the selected container,
  sets it down by the lane and opens the doors (0.9 s traverse `power3.inOut`, 0.4 s lift with a
  2° wiggle, 0.6 s doors `back.out(1.1)`, reverse at 1.5×). Clicking a 3D container selects it.
  Reduced motion places it instantly.

Build: `npm install && npm run build` → `../../designs/container-yard/`. `public/preview.png` is the
gallery thumbnail.

# Container Yard

Direction 5 from `reports/Animated portfolio design patterns.md`: every server on UnstableMC
runs in its own Docker container, so every part of the page sits in its own box.

## How it's put together

- **Content first.** `content.mjs` renders `../shared/portfolio.json` into `index.html` at build
  time (Vite `transformIndexHtml`). Each container is a native `<details name="yard">` in the
  "Manifest" list, so the page works with no JS and one box is open at a time.
- **3D yard** (`src/scene/`): Vite + React Three Fiber + drei. Orthographic iso camera, clamped
  orbit (±18°), `frameloop="demand"` so it renders only while something moves. The stack is one
  `InstancedMesh` for bodies plus three instanced decal meshes (side markings, roof markings,
  door ends) sampling a single canvas-painted atlas, so the yard is a handful of draw calls.
- **Crane timeline** (GSAP): traverse 0.9 s `power3.inOut` → lower 0.35 s → lift 0.4 s
  `power2.out` with a 2° `CustomWiggle` swing → traverse to the bay → set down → doors
  0.6 s `back.out(1.1)`. Choosing another box reverses the timeline at `timeScale(1.5)`.
- Markings: ISO 6346-valid codes (`BRKU 000001 9`, check digit computed), `22G1` size-type,
  `:25565` / `:19132` and image names on the UnstableMC box. The office billboard lists
  `data.servers`.
- **Low tier** (no WebGL, small screens, Save-Data, or 3D switched off): the yard becomes CSS
  container ends whose doors swing open in CSS 3D. On phones it's one horizontal row.
- **Motion toggle** (System/On/Off, `cy-motion`): reduced motion skips the crane and opens the
  doors instantly. **3D toggle** (`cy-3d`) follows Henry Lõiv's "Turn on 3D".

## Live data

Today the page calls the public `https://api.mcsrvstat.us/3/play.unstablemc.gg` client-side,
caches it for 60 s in sessionStorage and, if it answers, shows "Online now · N playing" plus a
lit lamp on the UnstableMC container. If it fails, nothing is shown.

A self-hosted endpoint can replace it later. Expected shape (aggregated, nothing identifying):

```json
{
  "online": true,
  "players": 7,
  "modes": [{ "id": "survival", "up": true }, { "id": "lobby", "up": true }],
  "updated": "2026-12-08T22:00:00Z"
}
```

`modes[].up` would light a lamp per running container; swap the URL in `src/main.ts`.

## Build

```
npm install
npm run build   # regenerates ../shared/portfolio.json, writes ../../designs/container-yard/
```

Built size: ~6 KB JS + 15 KB CSS up front; the 3D chunk (~354 KB gzip, three + R3F) loads
after the page is idle, only when 3D is on. `public/preview.png` is the gallery thumbnail.

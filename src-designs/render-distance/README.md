# Render Distance (remake)

Part 3 brief #15 of `reports/AI design tells and how to avoid them.md`.

The page is a two-dimensional map on 128 px chunks (17 × 14). You pan it with the scrollbars,
trackpad, arrow keys, or by dragging empty ground. Spawn is top-left; UnstableMC is the big region
to the east; the Folia test, Sylant, other projects and brickSMP sit further out.

- Everything on screen is always rendered. The default render distance is computed so it covers the
  whole viewport; only chunks off-screen are coarse (Tiny5 placeholders, 20 px images scaled up
  pixelated) and they resolve in 0.3 s as they come into range.
- The slider (bottom-left) is the only control. Turning it down brings fog onto what you can see;
  32 renders the whole map. Touch, reduced motion and phones use the maximum.
- Below 760 px the map folds into one column, ordered by distance from spawn.
- No JS: all text is plain HTML, all images full resolution, slider hidden.
- Real material (copied into `public/img/`, from the owner's Nextcloud/GitHub): UnstableMC spawn
  screenshot, the UnstableMC website he built, TPS bar (28 Oct 2026), Discord member graph
  (9 Nov 2026), Folia stress-test tiles and region grid (11 Nov 2026).
- Not used, because only the owner can supply it: the real `view-distance` / `simulation-distance`
  from `server.properties` (the brief wants it quoted next to the slider).

Build: `npm install && npm run build` → `../../designs/render-distance/`. `public/preview.png` is the
gallery thumbnail.

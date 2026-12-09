# Running Bond

One elevation of one wall, read from the footing up because that's how walls go up.
Blue engineering bricks at the bottom are the server I used to play on; London stocks above
are brickSMP, then UnstableMC; the top course is Sylant and is only half laid, with a line
strung across it. Site notes sit beside each part of the wall (below it on phones). The page
opens scrolled to the footing; the reading (DOM) order is chronological, bottom course first,
and ends on the unfinished course.

- Stack: Vite + TypeScript; Rapier 2D (WASM) is loaded only when a loose brick is first touched.
  Font: Zilla Slab only. Colours: mortar #BDB8AD, ink and blue brick #26292E, stock #C9A24D,
  stamp outlines #7A5F1F (graphics only).
- `src/wall.ts` lays the wall (running bond, half bats on alternate courses). It runs at build
  time for the static HTML (wide and narrow versions) and again in the browser, where each part
  of the wall gets enough courses to stand as tall as its note.
- Loose bricks: "plugins" and "Sylant", the two things I'm on now. Press, or pull one, and it
  comes out, drops to the ground line or the bottom of the screen, rests, and goes back.
  Its note is printed in the gap behind it. With reduced motion it slides out instead of falling.
- Real artefact: `public/stats-tps-bar-2026-10-28.webp`, my in-game stats bar from 28 Oct 2026.
- Build: `node ../shared/gen-data.mjs && npm install && npm run build` → `../../designs/running-bond/`.

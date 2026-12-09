# Patch Notes (`/designs/patch-notes/`)

Remake per Part 3 #9 of `reports/AI design tells and how to avoid them.md`: release notes, newest first.

- The top entry is the current version (from the real git history of `data.js`) with a written
  note: Added / Still running / Removed, two real screenshots, how to join and how to reach me.
- Older versions are one line each: the real commit message, hash and +/− counts. Expanding one
  shows the actual `git show` diff of `data.js`, the only place IBM Plex Mono appears.
- The scrubber under the name shows the notes as they stood at any version. Newer entries strike
  through (0.15 s) and fold away (0.25 s `power2.in`); moving forward drops them back in from 8 px
  below (0.35 s `expo.out`), 0.03 s apart. The header name and "v." label follow the version
  (at 0.1.0 the site was still called "Brick"). Reduced motion swaps instantly. Keyboard: the
  knob is a slider (arrows, Home, End). `?v=1.1.0` links to a version.
- No JS: the full changelog is static; the version stops are links to the entries.

Build: `npm install && npm run build` (regenerates `../shared/portfolio.json`, reads git read-only,
writes `../../designs/patch-notes/`). Version labels live in `src/versions.json` (the repo has no
tags); unknown commits become a patch bump. Rebuild after committing to `data.js`, then regenerate
`preview.png` (the build wipes the folder).

Real material used (copied into `public/`): `web-unstablemc-site-fold.webp` (the UnstableMC site
brick_bread built, before launch) and `stats-discord-members-1065-2026-11-09.webp`. Plugin facts
(lively-npcs; unstableenvoys is our fork of AxEnvoys) come from the public GitHub via `/root/portfolio-assets/MANIFEST.md`.

Type: Source Serif 4 (prose), IBM Plex Mono (diffs only). Colours: #FFFFFF / #1F2328, diff green
#1A7F37 on #DAFBE1, red #CF222E on #FFEBE9.

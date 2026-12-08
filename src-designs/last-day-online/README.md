# Last Day Online (`/designs/last-day-online/`)

Direction 3 from `reports/Animated portfolio design patterns.md`. The preloader is the last day of
the server brick_bread used to play on, told in server-chat grammar: a restart countdown typed by
GSAP ScrambleText at ~30 characters a second, player lines fading in whole (0.2 s), a disconnect,
black, then "I made my own. brickSMP 2024". The page is three acts (the last day, brickSMP 2024–2026,
UnstableMC & Sylant 2026–) plus a contact epilogue. Each act opens with "blinds", a banded
`--m`/`--r` mask wipe (0.5 s `power2.inOut`, after Flim's `--maskY` transition). Inside each act,
CSS `animation-timeline: view()` raises the act numeral and brings paragraphs up from dim.

```
npm install
npm run build   # regenerates ../shared/portfolio.json, builds into ../../designs/last-day-online/
```

Stack: Astro 7 (static), GSAP 3.15 + ScrambleTextPlugin, Atkinson Hyperlegible Next and
Big Shoulders via @fontsource-variable. No server: the story is fixed history.

## Intro rules

- At most 6 s. "Skip intro" is a real button, focusable from the first frame (Esc also skips).
- Skipping, or watching it once, is remembered in `localStorage["ldo-intro"]`.
  `?intro=0` skips it (shareable), `?intro=1` forces it. "Replay the last day" sits in Act I.
- The transcript is static HTML in Act I; the overlay only restages it (`aria-hidden`).
  The player names (`<friend>`, `<regular>`) are roles, not real accounts, and the transcript is
  labelled "dramatised".
- If the script never runs, a CSS failsafe hides the overlay after 7 s.

## Motion

System / On / Off toggle (persisted in `localStorage["ldo-motion"]`, `?motion=off|on`).
Off or reduced motion: no intro, no curtains, no scroll-linked effects; the transcript reads as a
static prologue at the top of Act I.

Live data: the UnstableMC status line uses the public `https://api.mcsrvstat.us/3/play.unstablemc.gg`
(cached 5 min, hidden on failure).

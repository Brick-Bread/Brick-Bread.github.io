# Patch Notes (`/designs/patch-notes/`)

Direction 9 from `reports/Animated portfolio design patterns.md`. The page is the portfolio as a
versioned document. A scrubber across the top runs through every committed version of the repo's
`data.js`; dragging it (GSAP Draggable, snapping per version), clicking a version or pressing
← / → rewrites the page in place as a diff. Added lines come in from 8 px below (0.35 s `expo.out`)
on a green `+` gutter. Removed lines strike through (0.15 s), then collapse (0.25 s `power2.in`).
Lines stagger by 0.03 s, and the version number scrambles for 0.3 s. The full changelog sits underneath.

```
npm install
npm run build   # regenerates ../shared/portfolio.json, reads git history, builds into ../../designs/patch-notes/
```

## Where the history comes from

`src/lib/history.mjs` runs at build time and only reads git: `git log -- data.js` for the commits
and `git show <hash>:data.js` for each version. It evaluates each version in a `vm` sandbox, flattens
it into display lines (`toLines`) and diffs neighbouring versions with the `diff` package. The
changelog is real: every entry is a commit, with its date, hash and subject, and the lines it changed
on the page. If git isn't available, the page falls back to one version made from the working tree.
Uncommitted edits to `data.js` appear as an extra `-dev` build.

The repo has no tags, so version numbers and the one-line release-note jokes are an explicit map in
`src/versions.json`, keyed by short hash. Unknown commits become a patch bump of the previous
version. The jokes only restate what the diff shows.
Rebuild after committing to `data.js` to publish the new version.

Stack: Astro 7 (static), GSAP 3.15 (Draggable, ScrambleTextPlugin), `diff` 9, Spline Sans and
Spline Sans Mono via @fontsource-variable. The client gets the history as a compact string table
embedded in the page (`#history`).

## Fallbacks

- No JS: the latest version is the static page, the scrubber stops are links to the changelog
  entries, and the changelog `<ol>` is complete.
- Motion off or reduced: version changes swap instantly, with the +/− marks still shown.
- `?v=1.1.0` deep-links to a version. Links from old versions (placeholder URLs) render as text,
  never as clickable links.
- Live status for play.unstablemc.gg comes from the public mcsrvstat.us API, cached 5 min and hidden
  if it fails.

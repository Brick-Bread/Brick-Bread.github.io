# Crossplay

UnstableMC lets Java, Bedrock and console players share one network. This page does the same for
mice, thumbs and gamepads: one semantic document, three editions of its layout.

- **Pointer**: dense index, Mona Sans condensed (wdth 75). Hovering a skill, project or job lights up
  everything it connects to (tags from the data) and a hint trails the cursor (lerp 0.1).
- **Touch**: thumb-sized cards in swipe rows (scroll-snap, no JS), regular width (wdth 100).
- **Controller**: extended type (wdth 125) on dark tiles; a chunky ring snaps between tiles
  (0.18 s power3.out). Arrow keys / d-pad / left stick move, Enter / south button selects,
  Esc / east button goes back to the switch, `[` `]` / shoulder buttons jump sections. Entered from the
  switch, by pressing an arrow key (once per session, until you pick an edition yourself) or when the
  Gamepad API sees a pad. The pad is polled only while one is connected. Prompts use original, generic glyphs.

Switching re-lays the same DOM with GSAP Flip (0.6 s expo.out, `easeReverse: "power2.in"`) while the
`--wdth` font axis tweens alongside. Motion Off (or System + reduced motion) applies the layout instantly.
`?edition=pointer|touch|controller` forces an edition. The default follows `(pointer: coarse)`.

- Stack: SvelteKit 3 (adapter-static, `paths.base = /designs/crossplay`, fully prerendered) + Svelte 5 + GSAP Flip.
- Build: `npm install && npm run build` → `../../designs/crossplay/`.
- Content: `../shared/portfolio.json`.
- Live status for play.unstablemc.gg: public `https://api.mcsrvstat.us/3/` (cached 60 s, hidden on failure).
  A custom endpoint only needs `{ "online": true, "players": { "online": 8 } }`.

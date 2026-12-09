# Crossplay (remake)

Three editions that carry different content, picked by the device:

- **Pointer** (`hover: hover` and `pointer: fine`): the full record on one dense screen: every job, every
  server, the code on GitHub, and each skill attached to where it was used. Other designs link here as the CV
  (`?edition=pointer`, or `#record` without JS).
- **Touch** (everything else): six things, one per screen: the address with a copy button, the Discord,
  one paragraph, the latest news (November 2026), email, and a link to the full record.
- **Controller** (a gamepad connects, or chosen by hand): a four-item menu (Play, Who I am, Work with me,
  Contact) on #1E2127. Arrow keys or the d-pad move an amber ring that snaps in 0.18 s; Enter or the bottom
  face button picks. The pad is polled only while one is connected.

Each edition ends with "Also available for …" linking the other two. Switching by hand runs one GSAP Flip
(0.6 s) between the elements the editions share (name, address, email). Nothing animates on load, and
reduced motion makes the switch instant.

- Stack: SvelteKit 3 (adapter-static, `paths.base = /designs/crossplay`, prerendered) + Svelte 5 + GSAP Flip.
- Type: Encode Sans only, width 75 / 100 / 125 per edition.
- Real material: the UnstableMC Discord card by ezals (touch edition), public GitHub repos, the 11 Nov 2026
  Folia stress test and the 7 Nov 2026 Discord member count (as text).
- Gap: Part 3 asks for a capture of UnstableMC on a phone and on a console; none was in the material.
- Build: `npm install && npm run build` → `../../designs/crossplay/`.

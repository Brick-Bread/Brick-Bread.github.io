# The Fitting Room (remake)

The first screen is one question: "I'm building a network / a plugin / my first server for about [tape] players,
and I need code / hosting / both." The answer writes a short letter from me, three to five paragraphs picked
and ordered from real facts (data.js and dated screenshots), signed, ending with the right way to reach me
for that answer. The default letter, before any answer, is the "my first server, about 50 players" one.

- Stack: Astro + one Svelte 5 island (`src/components/Room.svelte`) + GSAP (Flip, Draggable, InertiaPlugin,
  loaded after hydration). The letter's paragraphs and their order live in `src/letter.ts`.
- Type: Funnel Sans only. Colours: #0F3B2E, #F2F1EC, #F2C230.
- Motion: none until you answer. The letter reflows with Flip (0.7 s, expo.out); the tape has inertia and
  snaps to 10 / 50 / 200 / 1000 (arrow keys, Home/End, or click a number). With reduced motion both are instant.
- Real material: the in-game TPS bar from 28 Oct 2026 and the Folia stress-test tiles from 11 Nov 2026,
  each captioned with its date. No live data.
- Without JS the radio buttons show and the default letter is there in the HTML.
- "Read everything instead" links to the crossplay pointer edition, which is the full record.
- Gaps for the owner: real sizing advice from Sylant sales work (RAM per player count) would make the
  hosting letters much stronger; it isn't in the material, so the letters don't give any.
- Build: `npm install && npm run build` → `../../designs/fitting-room/`.

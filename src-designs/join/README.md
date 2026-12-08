# Join

The first screen is one object: the server address as a large chip. Hold it and it fills
over 0.6 s (linear) and copies; click, Enter or Space copy at once. On release it springs
back with `back.out(1.6)` over 0.3 s. Copying from the big chip "connects": a ticket unfolds
under it once, on a GSAP CustomBounce ease (strength 0.2). The same chip, smaller, copies
the address in Projects and the email and Discord handle in Contact.

- Stack: Vite + vanilla TypeScript, GSAP core + CustomEase/CustomBounce, Web Audio for the
  optional click (off by default, `localStorage["join-sound"]`).
- Fonts: Big Shoulders (address, project names, pitch), DM Mono (everything else).
- Content: rendered at build time from `../shared/portfolio.json` (`src/render.ts`).
- Build: `node ../shared/gen-data.mjs && npm install && npm run build` → `../../designs/join/`.
- Motion toggle (System/On/Off) in `localStorage["join-motion"]`; `?motion=off` forces it off.

## Live data

The "online · N players" pill and the server's MOTD in the ticket come from the public
status API `https://api.mcsrvstat.us/3/play.unstablemc.gg`, fetched client-side after the
page renders, cached in sessionStorage for 60 s, with a 6 s timeout. On any failure the pill
stays hidden and the ticket shows no MOTD; nothing is faked. Player names are never shown.

To swap in your own endpoint later, return JSON in the same shape (only these fields are read)
and change the URL in `status()` in `src/main.ts`:

```json
{ "online": true, "players": { "online": 8 }, "motd": { "clean": ["line one", "line two"] } }
```

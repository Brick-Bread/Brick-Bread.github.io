# Join

One object on a yellow page: the server address, as big as the screen allows. Pressing it
copies the address; holding it fills it black over 0.6 s and copies when full. Click, Enter
and Space copy straight away. A polite live region says "Copied." Below the fold is one
paragraph from brick_bread, a line of ways to reach him, and the Mojang notice.

- Stack: Vite + vanilla TypeScript, no animation library. Font: Familjen Grotesk only.
  Colours: #FFE600 ground, #111111 ink.
- Content is rendered at build time (`src/render.ts`) from `../shared/portfolio.json`;
  the paragraph is written for this page.
- Build: `node ../shared/gen-data.mjs && npm install && npm run build` → `../../designs/join/`.
- Reduced motion: no fill or press animation; pressing just copies.

## Live data

"N people on right now" comes from a public status lookup of play.unstablemc.gg, fetched
after load, cached for 5 minutes in sessionStorage (and then worded "as of N minutes ago").
If the lookup fails or the server reports offline, the line stays empty. To use your own
endpoint, change the URL in `players()` in `src/main.ts`; it reads only
`{ "online": true, "players": { "online": 8 } }`.

# Proxy (remake)

A hub and three pages, joined like servers behind a Velocity proxy.

- **Hub**: the `[servers]` block of a Velocity config, set as a document. The comments are Velocity's own
  default comments. The keys are this site's pages, because the network's real `velocity.toml` wasn't in the
  material I had. To use the real one, swap the block in `src/pages/index.astro` and keep the page keys as links.
  Below it: "This site only pretends to be a network. UnstableMC is the real one.", the address, the live status
  line and a capture of UnstableMC in the multiplayer server list.
- **Projects**: UnstableMC and brickSMP compared row by row, the status page I built for unstablemc.gg, plugins on GitHub.
- **Work**: a plain dated list. **Contact**: three lines.
- Type: Recursive only. The config sets at MONO 1 and the pages at MONO 0. Arriving through a transfer, the
  heading eases from one to the other (0.4 s). The transfer itself is a native cross-document View Transition
  (0.4 s), only when `prefers-reduced-motion: no-preference`. No other motion and no motion control.
- Build: `npm install && npm run build` → `../../designs/proxy/` (served from `/designs/proxy/`).

## Live status
The hub reads `play.unstablemc.gg` through the public mcsrvstat.us API (client side, cached 60 s, 7 s timeout).
The page never names the API. It says "Online, N players, checked … ago" plus the MOTD, or
"The server didn't answer just now." To use your own endpoint, change the URL in `src/scripts/hub.ts`; it needs
`{ "online": true, "players": { "online": 8 }, "motd": { "clean": ["line one", "line two"] } }`.

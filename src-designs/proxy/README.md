# Proxy

The portfolio as a Velocity-style network: the home page is the hub, every section is its own
static page (a "backend") with a two-line MOTD. Clicking a destination plays a 0.6 s handshake
(four dots, 0.15 s each), then a native cross-document View Transition keeps the header (`shell`)
in place and morphs the server name from the hub list into the page heading.

- Stack: Astro (multi-page static output) + native `@view-transition`. No animation library.
- Build: `npm install && npm run build` → `../../designs/proxy/` (served from `/designs/proxy/`).
- Content: `../shared/portfolio.json` (regenerated from `data.js` by the build script).
- Motion: System / On / Off toggle in the header (localStorage `proxy-motion`). Off, or System with
  reduced motion, skips the handshake, the boot sequence and the view transitions.
- `/` opens a command line: `/server projects`, `/hub`, Tab completes.
- Browsers without cross-document view transitions (Firefox stable) just navigate normally.

## Live status

The hub and projects pages show a status line for `play.unstablemc.gg` from the public
`https://api.mcsrvstat.us/3/play.unstablemc.gg` (cached 60 s in sessionStorage, 6 s timeout, hidden on failure).
To swap in your own endpoint, change the URL in `src/scripts/shell.ts`; it only needs:

```json
{ "online": true, "players": { "online": 8, "max": 100 } }
```

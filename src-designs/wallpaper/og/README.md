The link-preview card (Discord, etc.). Edit og.html, then from this folder:
copy the font and images it uses (see the top of og.html: font.woff2, skin.webp, umc.webp, sylant.webp
from ../public), run `node shot.mjs` (needs playwright-core and Chromium) and copy og.png to the repo
root. Bump the `?v=` on og:image in vite.config.ts so Discord fetches the new one.

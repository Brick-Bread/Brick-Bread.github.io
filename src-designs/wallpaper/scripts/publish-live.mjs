// Copies the LIVE=1 build into the repo root, which GitHub Pages serves as
// brick-bread.me/. Only touches index.html, assets/, fonts/ and w/ there.
import { cpSync, rmSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const build = root + ".live-build/";
for (const d of ["assets", "fonts", "w"]) rmSync(root + d, { recursive: true, force: true });
for (const f of ["index.html", "assets", "fonts", "w"]) {
  if (existsSync(build + f)) cpSync(build + f, root + f, { recursive: true });
}
rmSync(build, { recursive: true, force: true });
console.log("published the live build to", root);

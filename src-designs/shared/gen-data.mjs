// Turns the site's data.js (which sets window.PORTFOLIO) into portfolio.json,
// so every design build imports the same content. Run before building:
//   node src-designs/shared/gen-data.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const ctx = { window: {} };
vm.runInNewContext(readFileSync(here("../../data.js"), "utf8"), ctx);
writeFileSync(here("./portfolio.json"), JSON.stringify(ctx.window.PORTFOLIO, null, 2) + "\n");
console.log("wrote src-designs/shared/portfolio.json");

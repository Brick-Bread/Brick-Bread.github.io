// Pulls up to four source colours out of each wallpaper the way Android's
// picker does (Celebi quantizer, then Score), writes src/seeds.json.
// Needs dwebp (libwebp). Run: npm run seeds
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { QuantizerCelebi, Score, hexFromArgb, argbFromRgb } from "./mcu.gen.mjs";

const out = {};
for (const f of process.argv.slice(2)) {
  const pam = execFileSync("dwebp", ["-quiet", "-pam", f, "-o", "-"], { maxBuffer: 1 << 28 });
  const end = pam.indexOf("ENDHDR\n") + 7;
  const head = pam.subarray(0, end).toString();
  const w = +/WIDTH (\d+)/.exec(head)[1], h = +/HEIGHT (\d+)/.exec(head)[1];
  const step = Math.max(1, Math.floor(w / 128));
  const px = [];
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
    const i = end + (y * w + x) * 4;
    if (pam[i + 3] < 255) continue;
    px.push(argbFromRgb(pam[i], pam[i + 1], pam[i + 2]));
  }
  const ranked = Score.score(QuantizerCelebi.quantize(px, 128), { desired: 4, filter: true });
  out[f.split("/").pop().replace(/\.webp$/, "")] = ranked.map(hexFromArgb);
}
writeFileSync(new URL("../src/seeds.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
console.log(out);

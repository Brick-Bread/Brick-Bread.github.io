import { chromium } from "/tmp/opencode/shots/node_modules/playwright-core/index.mjs";
const b = await chromium.launch({ executablePath: "/usr/bin/chromium" });
const p = await (await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
await p.goto("file:///tmp/opencode/og/og.html"); await p.waitForTimeout(600);
await p.screenshot({ path: "/tmp/opencode/og/og.png" });
await b.close();

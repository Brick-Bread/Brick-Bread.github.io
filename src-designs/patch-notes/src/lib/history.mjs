// Build-time only. Reads the real history of the repo's data.js with read-only git
// (`git log`, `git show`) and returns one entry per commit: its version label, date,
// subject, the name the site used at that point, and the unified diff git produced.
// If git isn't available the page falls back to a single entry from the working tree.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";
import labels from "../versions.json" with { type: "json" };

// The build runs from src-designs/patch-notes, so the repo root is two levels up.
const repo = resolve(process.cwd(), "../..") + "/";
const git = (...args) => execFileSync("git", args, { cwd: repo, encoding: "utf8", maxBuffer: 32 << 20 });

const evalData = (src) => {
  const ctx = { window: {} };
  try { vm.runInNewContext(src, ctx, { timeout: 1000 }); } catch {}
  return ctx.window.PORTFOLIO ?? {};
};

const bump = (v) => { const [a, b, c] = v.split(".").map(Number); return `${a}.${b}.${c + 1}`; };

/** Unified diff → lines tagged add / del / ctx / hunk, without the file headers. */
function parseDiff(text) {
  const out = [];
  for (const raw of text.split("\n")) {
    if (/^(diff --git|index |--- |\+\+\+ |new file mode|deleted file mode)/.test(raw)) continue;
    if (raw.startsWith("@@")) { out.push({ k: "hunk", t: raw.replace(/^@@ [^@]+ @@ ?/, "") }); continue; }
    if (raw === "" ) continue;
    const c = raw[0];
    out.push({ k: c === "+" ? "add" : c === "-" ? "del" : "ctx", t: raw.slice(1) });
  }
  return out;
}

export function loadHistory() {
  let commits = [];
  try {
    const log = git("log", "--reverse", "--format=%H%x09%h%x09%aI%x09%s", "--", "data.js").trim();
    commits = log ? log.split("\n").map((row) => { const [hash, short, date, subject] = row.split("\t"); return { hash, short, date, subject }; }) : [];
  } catch { commits = []; }

  const entries = [];
  let prev = "0.0.0";
  for (const c of commits) {
    let data = {}, diff = [];
    try { data = evalData(git("show", `${c.hash}:data.js`)); } catch {}
    try { diff = parseDiff(git("show", "--format=", "--unified=2", c.hash, "--", "data.js")); } catch {}
    const version = labels[c.short] ?? bump(prev);
    prev = version;
    entries.push({
      ...c, version, name: data.name ?? "",
      diff, add: diff.filter((l) => l.k === "add").length, del: diff.filter((l) => l.k === "del").length,
    });
  }
  if (!entries.length) {
    const data = evalData(readFileSync(`${repo}data.js`, "utf8"));
    entries.push({ hash: "", short: "", date: new Date().toISOString(), subject: "", version: "1.0.0", name: data.name ?? "", diff: [], add: 0, del: 0 });
  }
  return entries;
}

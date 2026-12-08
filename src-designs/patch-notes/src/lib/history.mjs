// Build-time only. Reads the repo's real history of data.js (read-only git: `git log`, `git show`),
// turns every committed version into a list of display "lines", and diffs neighbours with `diff`.
// If git isn't available, the page falls back to a single version made from the working tree.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";
import { diffArrays } from "diff";

// The build runs from src-designs/patch-notes, so the repo root is two levels up.
const repo = resolve(process.cwd(), "../..") + "/";
const git = (...args) => execFileSync("git", args, { cwd: repo, encoding: "utf8", maxBuffer: 32 << 20 });

// Version labels are a human call (the repo has no tags), so they live in one small map.
// Every commit not listed here becomes a patch bump of the one before it.
import labels from "../versions.json" with { type: "json" };

const evalData = (src) => {
  const ctx = { window: {} };
  vm.runInNewContext(src, ctx, { timeout: 1000 });
  return ctx.window.PORTFOLIO ?? {};
};

/** One display line: s = section, k = kind, t = text, h = optional href. */
export function toLines(d) {
  const L = [];
  const add = (s, k, t, h) => { if (t != null && t !== "") L.push(h ? { s, k, t: String(t), h } : { s, k, t: String(t) }); };
  add("intro", "name", d.name);
  for (const [k, v] of d.info ?? []) add("intro", "kv", `${k.toLowerCase()}\u241f${v}`);
  for (const p of d.about ?? []) add("about", "p", p);
  for (const p of d.projects ?? []) {
    add("projects", "h3", p.name);
    add("projects", "meta", p.when);
    add("projects", "p", p.description);
    if (p.address) add("projects", "addr", p.address);
    for (const [label, href] of p.links ?? []) add("projects", "link", label, href);
    if (p.source) add("projects", "link", "source", p.source);
    if (p.live) add("projects", "link", "live", p.live);
    if (p.tags?.length) add("projects", "tags", p.tags.join(" · "));
  }
  for (const x of d.experience ?? []) {
    add("experience", "h3", `${x.title}\u241f${x.place}`);
    add("experience", "meta", x.when);
    for (const pt of x.points ?? []) add("experience", "pt", pt);
  }
  for (const x of d.education ?? []) {
    add("education", "h3", `${x.title}\u241f${x.place}`);
    add("education", "meta", x.when);
    for (const pt of x.points ?? []) add("education", "pt", pt);
  }
  for (const [g, items] of d.skills ?? []) add("skills", "kv", `${g}\u241f${items.join(" · ")}`);
  for (const s of d.servers ?? []) {
    const size = (g) => (g >= 1000 ? `${g / 1000} TB` : `${g} GiB`);
    const parts = [s.cpu, s.cores ? `${s.cores} cores` : "", s.memGiB ? `${s.memGiB} GiB RAM` : "",
      s.diskGiB ? `${s.diskUsedGiB != null ? size(s.diskUsedGiB) : "?"} of ${size(s.diskGiB)} disk used` : ""].filter(Boolean);
    add("hardware", "kv", `${s.name}\u241f${parts.join(" · ")}`);
  }
  if (d.pitch) add("contact", "pitch", d.pitch);
  for (const [k, v, h] of d.contact ?? []) add("contact", "contact", `${k}\u241f${v}`, h);
  return L;
}

export const SECTIONS = [
  ["intro", "Intro"], ["about", "About"], ["projects", "Projects"], ["experience", "Experience"],
  ["education", "Education"], ["skills", "Skills"], ["hardware", "Hardware"], ["contact", "Contact"],
];
const keyOf = (l) => `${l.s}|${l.k}|${l.t}|${l.h ?? ""}`;

function bump(prev) {
  const [a, b, c] = prev.split(".").map(Number);
  return `${a}.${b}.${c + 1}`;
}

/** Change summary between two line lists, as readable release-note entries. */
function summarise(prevLines, lines) {
  const out = { added: [], removed: [], stats: { add: 0, del: 0 } };
  const parts = diffArrays(prevLines.map(keyOf), lines.map(keyOf));
  for (const p of parts) {
    if (p.added) { out.stats.add += p.count; out.added.push(...p.value); }
    if (p.removed) { out.stats.del += p.count; out.removed.push(...p.value); }
  }
  const pick = (keys) => keys.map((k) => { const [s, kind, t, h] = k.split("|"); return { s, k: kind, t, h: h || undefined }; });
  return { added: pick(out.added), removed: pick(out.removed), stats: out.stats };
}

export function loadHistory() {
  let commits = [];
  try {
    const log = git("log", "--reverse", "--format=%H%x09%h%x09%aI%x09%s", "--", "data.js").trim();
    commits = log ? log.split("\n").map((row) => { const [hash, short, date, subject] = row.split("\t"); return { hash, short, date, subject }; }) : [];
  } catch { commits = []; }

  const versions = [];
  let prevVer = "0.0.0";
  for (const c of commits) {
    let data;
    try { data = evalData(git("show", `${c.hash}:data.js`)); } catch { continue; }
    const meta = labels[c.short] ?? {};
    const version = meta.version ?? bump(prevVer);
    prevVer = version;
    versions.push({ ...c, version, note: meta.note ?? "", channel: version.startsWith("0.") ? "experimental" : "stable", lines: toLines(data) });
  }

  // Uncommitted edits to data.js show up as an unreleased build on top.
  const work = evalData(readFileSync(`${repo}data.js`, "utf8"));
  const workLines = toLines(work);
  const last = versions.at(-1);
  if (!last || JSON.stringify(last.lines) !== JSON.stringify(workLines)) {
    versions.push({ hash: "", short: "working", date: new Date().toISOString(), subject: "Unreleased changes in data.js", version: last ? bump(last.version) + "-dev" : "0.0.1-dev", note: "", channel: "dev", lines: workLines });
  }

  versions.forEach((v, i) => {
    v.build = i + 1;
    v.changes = summarise(i ? versions[i - 1].lines : [], v.lines);
  });

  // Compact form for the client: a string table of unique lines, versions as index lists.
  const table = [];
  const idx = new Map();
  const ref = (l) => { const k = keyOf(l); if (!idx.has(k)) { idx.set(k, table.length); table.push([l.s, l.k, l.t, l.h ?? ""]); } return idx.get(k); };
  const client = {
    lines: table,
    versions: versions.map((v) => ({ v: v.version, b: v.build, d: v.date, m: v.subject, h: v.short, n: v.note, c: v.channel, l: v.lines.map(ref), a: v.changes.stats.add, r: v.changes.stats.del })),
  };
  return { versions, client };
}

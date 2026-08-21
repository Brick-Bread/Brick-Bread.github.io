const state = {
  catalog: {}, audit: [], recovery: { entries: [] }, research: { entries: {}, sources: {} },
  entries: [], groups: [], filter: "all", query: "", sort: "depth", visible: 48,
};

const $ = selector => document.querySelector(selector);
const grid = $("#evidence-grid"), count = $("#result-count"), search = $("#search"), sort = $("#sort");
const more = $("#load-more"), template = $("#card-template"), viewer = $("#viewer");
const viewerBody = $("#viewer-body"), viewerTitle = $("#viewer-title"), themeToggle = $("#theme-toggle");

const escapeHTML = (value = "") => String(value).replace(/[&<>'"]/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
})[char]);
const formatDate = timestamp => new Intl.DateTimeFormat("en-GB", {
  day: "2-digit", month: "short", year: "numeric", timeZone: "UTC"
}).format(new Date(timestamp));
const formatDateTime = timestamp => new Intl.DateTimeFormat("en-GB", {
  day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  second: "2-digit", timeZone: "UTC", hour12: false
}).format(new Date(timestamp));
const formatBytes = bytes => {
  if (!Number.isFinite(bytes)) return "Unknown";
  const units = ["B", "KB", "MB", "GB"]; let unit = 0, size = bytes;
  while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit += 1; }
  return `${size.toFixed(size >= 10 || unit === 0 ? 0 : 1)} ${units[unit]}`;
};
const dataPath = saved => `data/${saved.split("/").map(encodeURIComponent).join("/")}`;

function classify(entry) {
  const contents = entry.contents || [], types = contents.map(item => item.contentType || "");
  if (types.some(type => /^(image|video|audio)\//.test(type))) return "media";
  if (contents.some(item => item.type === "link")) return "link";
  if (contents.some(item => item.type === "text")) return "text";
  return "response";
}
function responseSummary(entry) {
  const item = entry.contents?.[0] || {};
  if (item.text) return item.text.replace(/<br\s*\/?>/gi, " ").replace(/;/g, " · ");
  if (item.link) return item.link;
  if (entry.files?.length) return `${entry.files.length} preserved response file${entry.files.length === 1 ? "" : "s"}`;
  return "Interactive or uncategorised response";
}
function responseKey(entry) {
  const classified = (entry.contents || []).filter(item => item.type === "text" || item.type === "link");
  return classified.length ? JSON.stringify(classified.map(item => ({
    type: item.type, contentType: item.contentType || "", text: item.text || "", link: item.link || "",
  }))) : null;
}

function buildEntries() {
  const byCode = new Map();
  state.audit.forEach(record => {
    if (!byCode.has(record.code)) byCode.set(record.code, []);
    byCode.get(record.code).push(record);
  });
  (state.recovery.entries || []).forEach(item => {
    if (!byCode.has(item.code)) byCode.set(item.code, []);
    byCode.get(item.code).push({
      saved_body: item.recovered_path, body_complete: true, bytes_received: item.bytes,
      content_type: item.content_type, body_sha256: item.sha256, recorded_at: item.recovered_at,
      recovered: true, recovery_method: item.method,
    });
  });
  state.entries = Object.entries(state.catalog).map(([code, data]) => {
    const records = byCode.get(code) || [];
    const research = state.research.entries?.[code] || {
      summary: "Catalogued response", origin: "Local catalog", depth: { score: 1, label: "surface", rationale: "Not yet interpreted." },
      evidence: { complete: 0, complete_variants: 0 }, findings: [], artifacts: [],
      repeat: { mode: "not documented", note: "No repeat behavior documented." }
    };
    const archivedArtifacts = (research.artifacts || []).map(artifact => ({
      saved_body: artifact.path, body_complete: true, bytes_received: artifact.bytes,
      content_type: artifact.content_type, body_sha256: artifact.sha256,
      archived_dependency: true, featured: artifact.featured, label: artifact.label,
      source_url: artifact.source_url,
    }));
    const files = [...new Map([
      ...records.filter(r => r.saved_body), ...archivedArtifacts,
    ].map(r => [r.saved_body, r])).values()];
    const entry = {
      code, ...data, records, files, hashes: [...new Set(records.map(r => r.body_sha256).filter(Boolean))],
      captured: files.length > 0, recovered: records.some(r => r.recovered),
      research,
    };
    entry.kind = classify(entry); entry.summary = responseSummary(entry); return entry;
  });
}

function buildGroups() {
  const parents = state.entries.map((_, i) => i);
  const find = i => { while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; } return i; };
  const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parents[b] = a; };
  const hashes = new Map(), responses = new Map();
  state.entries.forEach((entry, i) => {
    entry.hashes.forEach(hash => hashes.has(hash) ? union(i, hashes.get(hash)) : hashes.set(hash, i));
    const key = responseKey(entry);
    if (key) responses.has(key) ? union(i, responses.get(key)) : responses.set(key, i);
  });
  const grouped = new Map();
  state.entries.forEach((entry, i) => {
    const root = find(i); if (!grouped.has(root)) grouped.set(root, []); grouped.get(root).push(entry);
  });
  state.groups = [...grouped.values()].map(entries => {
    entries.sort((a, b) => a.code.localeCompare(b.code));
    const representative = entries.find(e => e.contents?.some(item => item.text || item.link)) || entries[0];
    const files = [...new Map(entries.flatMap(e => e.files).map(file => [file.saved_body, file])).values()];
    const kinds = [...new Set(entries.map(e => e.kind))];
    return {
      entries, codes: entries.map(e => e.code), code: entries[0].code, representative, files, kinds,
      kind: kinds.includes("media") ? "media" : kinds.includes("link") ? "link" : kinds.includes("text") ? "text" : "response",
      captured: files.length > 0, recovered: entries.some(e => e.recovered),
      firstSeen: Math.min(...entries.map(e => e.firstSeen)),
      depth: Math.max(...entries.map(e => e.research.depth.score)),
      repeat: entries.some(e => e.research.repeat.mode !== "not documented"),
      summary: representative.research.summary || responseSummary({ ...representative, files }),
    };
  });
}

function filteredGroups() {
  const query = state.query.trim().toLowerCase();
  const groups = state.groups.filter(group => {
    const match = state.filter === "all" || (state.filter === "captured" && group.captured)
      || (state.filter === "deep" && group.depth >= 4) || (state.filter === "repeat" && group.repeat)
      || group.kinds.includes(state.filter);
    if (!match) return false;
    if (!query) return true;
    return group.entries.flatMap(entry => [
      entry.code, entry.summary, entry.research.summary, entry.research.origin, entry.research.repeat.note,
      ...entry.research.findings.map(f => f.text),
      ...(entry.contents || []).flatMap(item => [item.text, item.link, item.contentType]),
      ...entry.files.map(file => file.saved_body),
    ]).join(" ").toLowerCase().includes(query);
  });
  groups.sort((a, b) => {
    if (state.sort === "oldest") return a.firstSeen - b.firstSeen;
    if (state.sort === "newest") return b.firstSeen - a.firstSeen;
    if (state.sort === "shallow") return a.depth - b.depth || a.code.localeCompare(b.code);
    if (state.sort === "code") return a.code.localeCompare(b.code);
    return b.depth - a.depth || a.code.localeCompare(b.code);
  });
  return groups;
}

function render() {
  const groups = filteredGroups(), shown = groups.slice(0, state.visible);
  const fragment = document.createDocumentFragment();
  shown.forEach(group => {
    const card = template.content.firstElementChild.cloneNode(true);
    card.classList.toggle("captured", group.captured); card.classList.toggle("grouped", group.codes.length > 1);
    card.querySelector(".kind").textContent = `${group.codes.length > 1 ? "group · " : ""}${group.kind === "response" ? "interactive" : group.kind}`;
    card.querySelector(".capture-mark").title = group.recovered ? "Complete response recovered" : group.captured ? "Local body preserved" : "Catalog metadata only";
    const badge = card.querySelector(".depth-badge"); badge.textContent = `DEPTH ${group.depth}`; badge.dataset.depth = group.depth;
    card.querySelector(".code").textContent = group.code;
    const aliases = card.querySelector(".aliases");
    aliases.textContent = group.codes.length > 1 ? `+ ${group.codes.length - 1} identical code${group.codes.length === 2 ? "" : "s"}` : "";
    aliases.title = group.codes.join(", ");
    card.querySelector(".response").textContent = group.summary;
    card.querySelector(".repeat-mark").textContent = group.repeat ? "↻ REPEAT / VARIANT" : "";
    card.querySelector(".meta").textContent = `${formatDate(group.firstSeen)} · ${group.codes.length} code${group.codes.length === 1 ? "" : "s"}`;
    card.querySelector("button").addEventListener("click", () => openViewer(group)); fragment.append(card);
  });
  grid.replaceChildren(fragment);
  if (!groups.length) grid.innerHTML = '<p class="empty">No evidence matches that query.</p>';
  grid.setAttribute("aria-busy", "false");
  count.textContent = `${shown.length} of ${groups.length} response groups · ${groups.reduce((n, g) => n + g.codes.length, 0)} codes`;
  more.hidden = groups.length <= state.visible;
}

function contentMarkup(entry) {
  if (!entry.contents?.length) return "<p>No classified response content.</p>";
  return entry.contents.map(item => {
    if (item.text) return `<p class="viewer-response">${escapeHTML(item.text.replace(/<br\s*\/?>/gi, "\n").replace(/;/g, "\n"))}</p>`;
    if (item.link) return `<p><a class="viewer-link" href="${escapeHTML(item.link)}" target="_blank" rel="noopener noreferrer">${escapeHTML(item.link)} ↗</a></p>`;
    return `<p>Interactive response · ${escapeHTML(item.contentType || "unknown type")}</p>`;
  }).join("");
}
function bestPreview(entry) {
  return entry.files.find(f => f.featured) || entry.files.find(f => f.recovered) || entry.files.find(f => f.body_complete && !f.saved_body.includes(".partial."))
    || entry.files.find(f => f.body_complete) || entry.files[0];
}
function previewMarkup(entry) {
  const file = bestPreview(entry); if (!file) return "";
  const src = dataPath(file.saved_body), type = file.content_type || "";
  if (type.startsWith("image/")) return `<div class="viewer-media"><img src="${src}" alt="Preserved response for ${escapeHTML(entry.code)}"></div>`;
  if (type.startsWith("video/")) return `<div class="viewer-media"><video src="${src}" controls preload="metadata"></video></div>`;
  if (type.startsWith("audio/")) return `<div class="viewer-media viewer-audio">${file.label ? `<p class="artifact-caption">${escapeHTML(file.label)}</p>` : ""}<audio src="${src}" controls preload="metadata"></audio></div>`;
  if (type === "text/html" && file.body_complete) return `<div class="viewer-media"><iframe src="${src}" sandbox title="Sandboxed response for ${escapeHTML(entry.code)}"></iframe></div>`;
  return "";
}
function attemptMarkup(entry) {
  const attempts = entry.records.filter(r => !r.recovered).sort((a, b) => (a.attempt || 0) - (b.attempt || 0));
  if (!attempts.length) return '<p class="quiet">Catalog-only response: no raw HTTP attempts were required.</p>';
  const completeHashes = [...new Set(attempts.filter(r => r.body_complete).map(r => r.body_sha256).filter(Boolean))];
  const variant = hash => completeHashes.includes(hash) ? String.fromCharCode(65 + completeHashes.indexOf(hash)) : "—";
  return `<div class="attempt-scroll"><table class="attempt-table"><thead><tr><th>Try</th><th>Captured UTC</th><th>HTTP</th><th>Body</th><th>Variant</th><th>SHA-256</th></tr></thead><tbody>${attempts.map(r => `
    <tr><td>${r.attempt || "—"}</td><td>${escapeHTML(formatDateTime(r.recorded_at))}</td><td>${r.status || "—"}</td><td>${r.body_complete ? "complete" : "range fragment"} · ${formatBytes(r.bytes_received)}</td><td>${r.body_complete ? variant(r.body_sha256) : "fragment"}</td><td><code>${escapeHTML((r.body_sha256 || "—").slice(0, 12))}</code></td></tr>`).join("")}</tbody></table></div>`;
}
function findingsMarkup(entry) {
  return entry.research.findings.map(finding => {
    const source = state.research.sources[finding.source] || {}, external = /^https?:/.test(source.url || "");
    return `<li><span class="finding-status ${escapeHTML(finding.status)}">${escapeHTML(finding.status)}</span><p>${escapeHTML(finding.text)}</p><a href="${escapeHTML(source.url || "#")}" ${external ? 'target="_blank" rel="noopener noreferrer"' : ""}>${escapeHTML(source.title || finding.source)} ↗</a></li>`;
  }).join("");
}
function filesMarkup(entry) {
  return entry.files.map(file => {
    const status = file.archived_dependency ? "archived embedded asset" : file.recovered ? "recovered full copy" : file.body_complete ? "complete" : "original range fragment";
    return `<li><a href="${dataPath(file.saved_body)}" target="_blank">${escapeHTML(file.saved_body)}</a><span>${formatBytes(file.bytes_received)} · ${status}</span></li>`;
  }).join("");
}

function renderViewer(group, selected) {
  const entry = typeof selected === "string" ? group.entries.find(item => item.code === selected) : selected;
  const research = entry.research, attempts = entry.records.filter(r => !r.recovered), files = filesMarkup(entry);
  viewerTitle.textContent = entry.code;
  const codes = group.entries.map(item => `<button class="code-chip ${item.code === entry.code ? "active" : ""}" data-code="${escapeHTML(item.code)}">${escapeHTML(item.code)} <small>D${item.research.depth.score}</small></button>`).join("");
  viewerBody.innerHTML = `
    ${group.entries.length > 1 ? `<section class="viewer-panel viewer-codes"><h3>IDENTICAL RESPONSE GROUP · SELECT A CODE DOSSIER</h3><div class="code-list">${codes}</div></section>` : ""}
    <section class="dossier-head depth-${research.depth.score}">
      <div><span class="depth-number">${research.depth.score}</span><span>DEPTH RANK<br><b>${escapeHTML(research.depth.label)}</b></span></div>
      <div><p class="kicker">${escapeHTML(research.origin)}</p><h2>${escapeHTML(entry.code)}</h2><p>${escapeHTML(research.summary)}</p></div>
    </section>
    <div class="viewer-grid dossier-grid">
      <section class="viewer-panel"><h3>WHY THIS RANKS HERE</h3><p>${escapeHTML(research.depth.rationale)}</p><dl>
        <div><dt>Archived tries</dt><dd>${attempts.length}</dd></div><div><dt>Complete bodies</dt><dd>${research.evidence.complete}</dd></div>
        <div><dt>Complete variants</dt><dd>${research.evidence.complete_variants}</dd></div><div><dt>Response group</dt><dd>${group.entries.length} code${group.entries.length === 1 ? "" : "s"}</dd></div>
      </dl></section>
      <section class="viewer-panel repeat-panel"><h3>REPEAT / STATE BEHAVIOR</h3><strong>${escapeHTML(research.repeat.mode)}</strong><p>${escapeHTML(research.repeat.note)}</p></section>
    </div>
    <section class="viewer-panel findings-panel"><h3>WHAT THE ARCHIVE & COMMUNITY FOUND</h3><ul class="finding-list">${findingsMarkup(entry)}</ul></section>
    <section class="viewer-panel attempts-panel"><h3>EVERY CAPTURE ATTEMPT</h3>${attemptMarkup(entry)}</section>
    <div class="viewer-grid response-grid">
      <section class="viewer-panel"><h3>CLASSIFIED RESPONSE</h3>${contentMarkup(entry)}</section>
      <section class="viewer-panel"><h3>CODE PROVENANCE</h3><dl>
        <div><dt>First catalogued</dt><dd>${formatDate(entry.firstSeen)} UTC</dd></div><div><dt>Classification</dt><dd>${escapeHTML(entry.kind)}</dd></div>
        <div><dt>Content type</dt><dd>${escapeHTML(entry.contents?.[0]?.contentType || attempts[0]?.content_type || "unknown")}</dd></div>
        <div><dt>Local files</dt><dd>${entry.files.length}</dd></div><div><dt>Recovered copies</dt><dd>${entry.records.filter(r => r.recovered).length}</dd></div>
      </dl></section>
    </div>
    ${previewMarkup(entry)}
    ${files ? `<section class="viewer-panel viewer-files"><h3>PRESERVED FILES</h3><ul class="file-list">${files}</ul></section>` : ""}
  `;
  viewerBody.querySelectorAll(".code-chip").forEach(button => button.addEventListener("click", () => renderViewer(group, button.dataset.code)));
}
function openViewer(group) {
  const selected = [...group.entries].sort((a, b) => b.research.depth.score - a.research.depth.score || a.code.localeCompare(b.code))[0];
  renderViewer(group, selected); viewer.showModal();
}

function updateThemeControl() {
  const dark = document.documentElement.dataset.theme === "dark";
  themeToggle.setAttribute("aria-pressed", String(dark)); themeToggle.setAttribute("aria-label", `Switch to ${dark ? "light" : "dark"} mode`);
  themeToggle.querySelector(".theme-label").textContent = dark ? "LIGHT" : "DARK";
  $('meta[name="theme-color"]').content = dark ? "#11110f" : "#e8e2d4";
}
function setTheme(theme, persist = true) {
  document.documentElement.dataset.theme = theme;
  if (persist) try { localStorage.setItem("arg-archive-theme", theme); } catch {}
  updateThemeControl();
}

async function init() {
  try {
    const [catalogRes, auditRes, recoveryRes, researchRes] = await Promise.all([
      fetch("data/catalog.json"), fetch("data/audit.jsonl"), fetch("data/recovery.json").catch(() => null), fetch("data/research.json"),
    ]);
    if (!catalogRes.ok || !auditRes.ok || !researchRes.ok) throw new Error("Archive files could not be loaded.");
    state.catalog = await catalogRes.json();
    state.audit = (await auditRes.text()).trim().split("\n").filter(Boolean).map(line => JSON.parse(line));
    state.recovery = recoveryRes?.ok ? await recoveryRes.json() : { entries: [] };
    state.research = await researchRes.json();
    buildEntries(); buildGroups();
    $("#stat-codes").textContent = state.entries.length; $("#stat-records").textContent = state.audit.length; $("#stat-groups").textContent = state.groups.length;
    const fileCount = new Set(state.entries.flatMap(e => e.files.map(f => f.saved_body))).size;
    $("#stat-files").textContent = fileCount;
    $("#method-codes").textContent = `${state.entries.length} ranked dossiers in ${state.groups.length} response groups`;
    $("#method-records").textContent = `${state.audit.length} HTTP observations with per-attempt history`;
    $("#method-files").textContent = `${fileCount} preserved original and recovered response paths`;
    $("#method-recovery").textContent = `${state.recovery.entries?.length || 0} verified full-copy recoveries`;
    $("#method-research").textContent = `${Object.keys(state.research.sources).length} archive, subreddit, guide, wiki, and original-site sources`;
    render();
  } catch (error) {
    grid.setAttribute("aria-busy", "false"); grid.innerHTML = `<p class="empty">${escapeHTML(error.message)}</p>`; count.textContent = "Archive unavailable";
  }
}

search.addEventListener("input", event => { state.query = event.target.value; state.visible = 48; render(); });
sort.addEventListener("change", event => { state.sort = event.target.value; render(); });
document.querySelectorAll(".filter").forEach(button => button.addEventListener("click", () => {
  $(".filter.active")?.classList.remove("active"); button.classList.add("active");
  state.filter = button.dataset.filter; state.visible = 48; render();
}));
more.addEventListener("click", () => { state.visible += 48; render(); });
themeToggle.addEventListener("click", () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
$("#viewer-close").addEventListener("click", () => viewer.close());
viewer.addEventListener("click", event => { if (event.target === viewer) viewer.close(); });
document.addEventListener("keydown", event => {
  if (event.key === "/" && document.activeElement !== search) { event.preventDefault(); search.focus(); }
  if (event.key === "Escape" && viewer.open) viewer.close();
});

updateThemeControl(); init();

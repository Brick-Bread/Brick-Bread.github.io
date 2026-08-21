const state = {
  catalog: {},
  audit: [],
  entries: [],
  filter: "all",
  query: "",
  sort: "code",
  visible: 48,
};

const grid = document.querySelector("#evidence-grid");
const count = document.querySelector("#result-count");
const search = document.querySelector("#search");
const sort = document.querySelector("#sort");
const more = document.querySelector("#load-more");
const template = document.querySelector("#card-template");
const viewer = document.querySelector("#viewer");
const viewerBody = document.querySelector("#viewer-body");
const viewerTitle = document.querySelector("#viewer-title");

const escapeHTML = (value = "") => String(value).replace(/[&<>'"]/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
})[char]);

const formatDate = timestamp => new Intl.DateTimeFormat("en-GB", {
  day: "2-digit", month: "short", year: "numeric", timeZone: "UTC"
}).format(new Date(timestamp));

const formatBytes = bytes => {
  if (!Number.isFinite(bytes)) return "Unknown";
  const units = ["B", "KB", "MB", "GB"];
  let unit = 0;
  let size = bytes;
  while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit += 1; }
  return `${size.toFixed(size >= 10 || unit === 0 ? 0 : 1)} ${units[unit]}`;
};

function classify(entry) {
  const contents = entry.contents || [];
  const types = contents.map(item => item.contentType || "");
  if (types.some(type => type.startsWith("image/") || type.startsWith("video/") || type.startsWith("audio/"))) return "media";
  if (contents.some(item => item.type === "link")) return "link";
  if (contents.some(item => item.type === "text")) return "text";
  return "response";
}

function responseSummary(entry) {
  const item = entry.contents?.[0] || {};
  if (item.text) return item.text;
  if (item.link) return item.link;
  if (entry.files.length) return `${entry.files.length} preserved response file${entry.files.length === 1 ? "" : "s"}`;
  return "Interactive or uncategorised response";
}

function buildEntries() {
  const auditByCode = new Map();
  state.audit.forEach(record => {
    if (!auditByCode.has(record.code)) auditByCode.set(record.code, []);
    auditByCode.get(record.code).push(record);
  });

  state.entries = Object.entries(state.catalog).map(([code, data]) => {
    const records = auditByCode.get(code) || [];
    const files = [...new Map(records.filter(r => r.saved_body).map(r => [r.saved_body, r])).values()];
    return {
      code,
      ...data,
      records,
      files,
      captured: files.length > 0,
      kind: "",
      summary: "",
    };
  }).map(entry => ({ ...entry, kind: classify(entry), summary: responseSummary(entry) }));
}

function filteredEntries() {
  const query = state.query.trim().toLowerCase();
  const entries = state.entries.filter(entry => {
    const filterMatch = state.filter === "all" || (state.filter === "captured" ? entry.captured : entry.kind === state.filter);
    if (!filterMatch) return false;
    if (!query) return true;
    const haystack = [entry.code, entry.summary, ...(entry.contents || []).flatMap(item => [item.text, item.link, item.contentType])].join(" ").toLowerCase();
    return haystack.includes(query);
  });

  entries.sort((a, b) => {
    if (state.sort === "oldest") return a.firstSeen - b.firstSeen;
    if (state.sort === "newest") return b.firstSeen - a.firstSeen;
    return a.code.localeCompare(b.code);
  });
  return entries;
}

function render() {
  const entries = filteredEntries();
  const shown = entries.slice(0, state.visible);
  const fragment = document.createDocumentFragment();

  shown.forEach(entry => {
    const card = template.content.firstElementChild.cloneNode(true);
    card.classList.toggle("captured", entry.captured);
    card.querySelector(".kind").textContent = entry.kind === "response" ? "interactive response" : entry.kind;
    card.querySelector(".capture-mark").title = entry.captured ? "Local body preserved" : "Catalog metadata only";
    card.querySelector(".code").textContent = entry.code;
    card.querySelector(".response").textContent = entry.summary;
    card.querySelector(".meta").textContent = `${formatDate(entry.firstSeen)} · ${entry.totalChecks} check${entry.totalChecks === 1 ? "" : "s"}`;
    card.querySelector("button").addEventListener("click", () => openViewer(entry));
    fragment.append(card);
  });

  grid.replaceChildren(fragment);
  if (!entries.length) grid.innerHTML = '<p class="empty">No evidence matches that query.</p>';
  grid.setAttribute("aria-busy", "false");
  count.textContent = `${shown.length} of ${entries.length} files shown`;
  more.hidden = entries.length <= state.visible;
}

function contentMarkup(entry) {
  if (!entry.contents?.length) return "<p>No classified response content.</p>";
  return entry.contents.map(item => {
    if (item.text) return `<p class="viewer-response">${escapeHTML(item.text)}</p>`;
    if (item.link) return `<p><a class="viewer-link" href="${escapeHTML(item.link)}" target="_blank" rel="noopener noreferrer">${escapeHTML(item.link)} ↗</a></p>`;
    return `<p>Interactive response · ${escapeHTML(item.contentType || "unknown type")}</p>`;
  }).join("");
}

function bestPreview(entry) {
  const complete = entry.files.find(file => file.body_complete && !file.saved_body.includes(".partial."));
  return complete || entry.files.find(file => file.body_complete) || entry.files[0];
}

function previewMarkup(entry) {
  const file = bestPreview(entry);
  if (!file) return "";
  const src = `data/${file.saved_body.split("/").map(encodeURIComponent).join("/")}`;
  const type = file.content_type || "";
  if (type.startsWith("image/")) return `<div class="viewer-media"><img src="${src}" alt="Preserved response for ${escapeHTML(entry.code)}"></div>`;
  if (type.startsWith("video/")) return `<div class="viewer-media"><video src="${src}" controls preload="metadata"></video></div>`;
  if (type === "text/html" && file.body_complete) return `<div class="viewer-media"><iframe src="${src}" sandbox title="Sandboxed preserved response for ${escapeHTML(entry.code)}"></iframe></div>`;
  return "";
}

function openViewer(entry) {
  viewerTitle.textContent = entry.code;
  const item = entry.contents?.[0] || {};
  const files = entry.files.map(file => {
    const href = `data/${file.saved_body.split("/").map(encodeURIComponent).join("/")}`;
    const status = file.body_complete ? "complete" : "partial";
    return `<li><a href="${href}" target="_blank">${escapeHTML(file.saved_body.split("/").pop())}</a><span>${formatBytes(file.bytes_received)} · ${status}</span></li>`;
  }).join("");

  viewerBody.innerHTML = `
    <div class="viewer-grid">
      <section class="viewer-panel">
        <h3>RESPONSE</h3>
        ${contentMarkup(entry)}
      </section>
      <section class="viewer-panel">
        <h3>PROVENANCE</h3>
        <dl>
          <div><dt>First seen</dt><dd>${formatDate(entry.firstSeen)} UTC</dd></div>
          <div><dt>Classification</dt><dd>${escapeHTML(entry.kind)}</dd></div>
          <div><dt>Content type</dt><dd>${escapeHTML(item.contentType || entry.records[0]?.content_type || "unknown")}</dd></div>
          <div><dt>Catalog checks</dt><dd>${entry.totalChecks}</dd></div>
          <div><dt>HTTP records</dt><dd>${entry.records.length}</dd></div>
          <div><dt>Local files</dt><dd>${entry.files.length}</dd></div>
        </dl>
      </section>
    </div>
    ${previewMarkup(entry)}
    ${files ? `<section class="viewer-panel" style="margin-top:18px"><h3>PRESERVED FILES</h3><ul class="file-list">${files}</ul></section>` : ""}
  `;
  viewer.showModal();
}

async function init() {
  try {
    const [catalogResponse, auditResponse] = await Promise.all([
      fetch("data/catalog.json"),
      fetch("data/audit.jsonl")
    ]);
    if (!catalogResponse.ok || !auditResponse.ok) throw new Error("Archive files could not be loaded.");
    state.catalog = await catalogResponse.json();
    state.audit = (await auditResponse.text()).trim().split("\n").filter(Boolean).map(line => JSON.parse(line));
    buildEntries();

    document.querySelector("#stat-codes").textContent = state.entries.length;
    document.querySelector("#stat-records").textContent = state.audit.length;
    document.querySelector("#stat-bodies").textContent = new Set(state.audit.map(record => record.body_sha256)).size;
    const fileCount = new Set(state.audit.map(record => record.saved_body).filter(Boolean)).size;
    document.querySelector("#stat-files").textContent = fileCount;
    document.querySelector("#method-codes").textContent = `${state.entries.length} known inputs`;
    document.querySelector("#method-records").textContent = `${state.audit.length} HTTP observations`;
    document.querySelector("#method-files").textContent = `${fileCount} preserved response paths`;
    render();
  } catch (error) {
    grid.setAttribute("aria-busy", "false");
    grid.innerHTML = `<p class="empty">${escapeHTML(error.message)}</p>`;
    count.textContent = "Archive unavailable";
  }
}

search.addEventListener("input", event => { state.query = event.target.value; state.visible = 48; render(); });
sort.addEventListener("change", event => { state.sort = event.target.value; render(); });
document.querySelectorAll(".filter").forEach(button => button.addEventListener("click", () => {
  document.querySelector(".filter.active")?.classList.remove("active");
  button.classList.add("active");
  state.filter = button.dataset.filter;
  state.visible = 48;
  render();
}));
more.addEventListener("click", () => { state.visible += 48; render(); });
document.querySelector("#viewer-close").addEventListener("click", () => viewer.close());
viewer.addEventListener("click", event => { if (event.target === viewer) viewer.close(); });
document.addEventListener("keydown", event => {
  if (event.key === "/" && document.activeElement !== search) { event.preventDefault(); search.focus(); }
  if (event.key === "Escape" && viewer.open) viewer.close();
});

init();

const state = {
  catalog: {},
  audit: [],
  recovery: { entries: [] },
  entries: [],
  groups: [],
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
const themeToggle = document.querySelector("#theme-toggle");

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

function responseKey(entry) {
  const classifiable = (entry.contents || []).filter(item => item.type === "text" || item.type === "link");
  if (!classifiable.length) return null;
  return JSON.stringify(classifiable.map(item => ({
    type: item.type,
    contentType: item.contentType || "",
    text: item.text || "",
    link: item.link || "",
  })));
}

function buildEntries() {
  const auditByCode = new Map();
  state.audit.forEach(record => {
    if (!auditByCode.has(record.code)) auditByCode.set(record.code, []);
    auditByCode.get(record.code).push(record);
  });
  (state.recovery.entries || []).forEach(item => {
    if (!auditByCode.has(item.code)) auditByCode.set(item.code, []);
    auditByCode.get(item.code).push({
      saved_body: item.recovered_path,
      body_complete: true,
      bytes_received: item.bytes,
      content_type: item.content_type,
      body_sha256: item.sha256,
      recorded_at: item.recovered_at,
      recovered: true,
      recovery_method: item.method,
    });
  });

  state.entries = Object.entries(state.catalog).map(([code, data]) => {
    const records = auditByCode.get(code) || [];
    const files = [...new Map(records.filter(record => record.saved_body).map(record => [record.saved_body, record])).values()];
    const entry = {
      code,
      ...data,
      records,
      files,
      hashes: [...new Set(records.map(record => record.body_sha256).filter(Boolean))],
      captured: files.length > 0,
      recovered: records.some(record => record.recovered),
    };
    entry.kind = classify(entry);
    entry.summary = responseSummary(entry);
    return entry;
  });
}

function buildGroups() {
  const parents = state.entries.map((_, index) => index);
  const find = index => {
    while (parents[index] !== index) {
      parents[index] = parents[parents[index]];
      index = parents[index];
    }
    return index;
  };
  const union = (left, right) => {
    const leftRoot = find(left);
    const rightRoot = find(right);
    if (leftRoot !== rightRoot) parents[rightRoot] = leftRoot;
  };

  const hashOwners = new Map();
  const responseOwners = new Map();
  state.entries.forEach((entry, index) => {
    entry.hashes.forEach(hash => {
      if (hashOwners.has(hash)) union(index, hashOwners.get(hash));
      else hashOwners.set(hash, index);
    });
    const key = responseKey(entry);
    if (key) {
      if (responseOwners.has(key)) union(index, responseOwners.get(key));
      else responseOwners.set(key, index);
    }
  });

  const grouped = new Map();
  state.entries.forEach((entry, index) => {
    const root = find(index);
    if (!grouped.has(root)) grouped.set(root, []);
    grouped.get(root).push(entry);
  });

  state.groups = [...grouped.values()].map(entries => {
    entries.sort((a, b) => a.code.localeCompare(b.code));
    const representative = entries.find(entry => entry.contents?.some(item => item.text || item.link)) || entries[0];
    const records = entries.flatMap(entry => entry.records);
    const files = [...new Map(entries.flatMap(entry => entry.files).map(file => [file.saved_body, file])).values()];
    const hashes = [...new Set(entries.flatMap(entry => entry.hashes))];
    const kinds = [...new Set(entries.map(entry => entry.kind))];
    const group = {
      entries,
      codes: entries.map(entry => entry.code),
      code: entries[0].code,
      representative,
      contents: representative.contents || [],
      records,
      files,
      hashes,
      kinds,
      kind: kinds.includes("media") ? "media" : kinds.includes("link") ? "link" : kinds.includes("text") ? "text" : "response",
      captured: files.length > 0,
      recovered: entries.some(entry => entry.recovered),
      firstSeen: Math.min(...entries.map(entry => entry.firstSeen)),
      totalChecks: entries.reduce((total, entry) => total + entry.totalChecks, 0),
    };
    group.summary = entries.length > 1 && !representative.contents?.some(item => item.text || item.link)
      ? `Same captured response · ${files.length} preserved paths`
      : responseSummary({ ...representative, files });
    return group;
  });
}

function filteredGroups() {
  const query = state.query.trim().toLowerCase();
  const groups = state.groups.filter(group => {
    const filterMatch = state.filter === "all" || (state.filter === "captured" ? group.captured : group.kinds.includes(state.filter));
    if (!filterMatch) return false;
    if (!query) return true;
    const haystack = group.entries.flatMap(entry => [
      entry.code,
      entry.summary,
      ...((entry.contents || []).flatMap(item => [item.text, item.link, item.contentType])),
      ...entry.files.map(file => file.saved_body),
    ]).join(" ").toLowerCase();
    return haystack.includes(query);
  });

  groups.sort((a, b) => {
    if (state.sort === "oldest") return a.firstSeen - b.firstSeen;
    if (state.sort === "newest") return b.firstSeen - a.firstSeen;
    return a.code.localeCompare(b.code);
  });
  return groups;
}

function render() {
  const groups = filteredGroups();
  const shown = groups.slice(0, state.visible);
  const fragment = document.createDocumentFragment();

  shown.forEach(group => {
    const card = template.content.firstElementChild.cloneNode(true);
    card.classList.toggle("captured", group.captured);
    card.classList.toggle("grouped", group.codes.length > 1);
    card.querySelector(".kind").textContent = `${group.codes.length > 1 ? "group · " : ""}${group.kind === "response" ? "interactive response" : group.kind}`;
    card.querySelector(".capture-mark").title = group.recovered ? "Complete response recovered" : group.captured ? "Local body preserved" : "Catalog metadata only";
    card.querySelector(".code").textContent = group.code;
    const aliases = card.querySelector(".aliases");
    aliases.textContent = group.codes.length > 1 ? `+ ${group.codes.length - 1} identical code${group.codes.length === 2 ? "" : "s"}` : "";
    aliases.title = group.codes.join(", ");
    card.querySelector(".response").textContent = group.summary;
    card.querySelector(".meta").textContent = `${formatDate(group.firstSeen)} · ${group.codes.length} code${group.codes.length === 1 ? "" : "s"}`;
    card.querySelector("button").addEventListener("click", () => openViewer(group));
    fragment.append(card);
  });

  grid.replaceChildren(fragment);
  if (!groups.length) grid.innerHTML = '<p class="empty">No evidence matches that query.</p>';
  grid.setAttribute("aria-busy", "false");
  const matchedCodes = groups.reduce((total, group) => total + group.codes.length, 0);
  count.textContent = `${shown.length} of ${groups.length} response groups · ${matchedCodes} codes`;
  more.hidden = groups.length <= state.visible;
}

function contentMarkup(group) {
  if (!group.contents?.length) return "<p>No classified response content.</p>";
  return group.contents.map(item => {
    if (item.text) return `<p class="viewer-response">${escapeHTML(item.text)}</p>`;
    if (item.link) return `<p><a class="viewer-link" href="${escapeHTML(item.link)}" target="_blank" rel="noopener noreferrer">${escapeHTML(item.link)} ↗</a></p>`;
    return `<p>Interactive response · ${escapeHTML(item.contentType || "unknown type")}</p>`;
  }).join("");
}

function bestPreview(group) {
  const recovered = group.files.find(file => file.recovered);
  const complete = group.files.find(file => file.body_complete && !file.saved_body.includes(".partial."));
  return recovered || complete || group.files.find(file => file.body_complete) || group.files[0];
}

function previewMarkup(group) {
  const file = bestPreview(group);
  if (!file) return "";
  const src = `data/${file.saved_body.split("/").map(encodeURIComponent).join("/")}`;
  const type = file.content_type || "";
  const codeLabel = group.codes.join(", ");
  if (type.startsWith("image/")) return `<div class="viewer-media"><img src="${src}" alt="Preserved response for ${escapeHTML(codeLabel)}"></div>`;
  if (type.startsWith("video/")) return `<div class="viewer-media"><video src="${src}" controls preload="metadata"></video></div>`;
  if (type.startsWith("audio/")) return `<div class="viewer-media viewer-audio"><audio src="${src}" controls preload="metadata"></audio></div>`;
  if (type === "text/html" && file.body_complete) return `<div class="viewer-media"><iframe src="${src}" sandbox title="Sandboxed preserved response for ${escapeHTML(codeLabel)}"></iframe></div>`;
  return "";
}

function openViewer(group) {
  viewerTitle.textContent = group.codes.length > 1 ? `${group.code} +${group.codes.length - 1}` : group.code;
  const item = group.contents?.[0] || {};
  const files = group.files.map(file => {
    const href = `data/${file.saved_body.split("/").map(encodeURIComponent).join("/")}`;
    const status = file.recovered ? "recovered full copy" : file.body_complete ? "complete" : "original range fragment";
    return `<li><a href="${href}" target="_blank">${escapeHTML(file.saved_body)}</a><span>${formatBytes(file.bytes_received)} · ${status}</span></li>`;
  }).join("");
  const codes = group.codes.map(code => `<span>${escapeHTML(code)}</span>`).join("");

  viewerBody.innerHTML = `
    <section class="viewer-panel viewer-codes">
      <h3>${group.codes.length > 1 ? "IDENTICAL RESPONSE CODES" : "RESPONSE CODE"}</h3>
      <div class="code-list">${codes}</div>
    </section>
    <div class="viewer-grid">
      <section class="viewer-panel">
        <h3>RESPONSE</h3>
        ${contentMarkup(group)}
      </section>
      <section class="viewer-panel">
        <h3>GROUP PROVENANCE</h3>
        <dl>
          <div><dt>First seen</dt><dd>${formatDate(group.firstSeen)} UTC</dd></div>
          <div><dt>Classification</dt><dd>${escapeHTML(group.kind)}</dd></div>
          <div><dt>Content type</dt><dd>${escapeHTML(item.contentType || group.records[0]?.content_type || "unknown")}</dd></div>
          <div><dt>Codes grouped</dt><dd>${group.codes.length}</dd></div>
          <div><dt>Body fingerprints</dt><dd>${group.hashes.length}</dd></div>
          <div><dt>HTTP records</dt><dd>${group.records.filter(record => !record.recovered).length}</dd></div>
          <div><dt>Recovered copies</dt><dd>${group.records.filter(record => record.recovered).length}</dd></div>
          <div><dt>Local files</dt><dd>${group.files.length}</dd></div>
        </dl>
      </section>
    </div>
    ${previewMarkup(group)}
    ${files ? `<section class="viewer-panel viewer-files"><h3>PRESERVED FILES</h3><ul class="file-list">${files}</ul></section>` : ""}
  `;
  viewer.showModal();
}

function updateThemeControl() {
  const dark = document.documentElement.dataset.theme === "dark";
  themeToggle.setAttribute("aria-pressed", String(dark));
  themeToggle.setAttribute("aria-label", `Switch to ${dark ? "light" : "dark"} mode`);
  themeToggle.querySelector(".theme-label").textContent = dark ? "LIGHT" : "DARK";
  document.querySelector('meta[name="theme-color"]').content = dark ? "#11110f" : "#e8e2d4";
}

function setTheme(theme, persist = true) {
  document.documentElement.dataset.theme = theme;
  if (persist) {
    try { localStorage.setItem("arg-archive-theme", theme); } catch {}
  }
  updateThemeControl();
}

async function init() {
  try {
    const [catalogResponse, auditResponse, recoveryResponse] = await Promise.all([
      fetch("data/catalog.json"),
      fetch("data/audit.jsonl"),
      fetch("data/recovery.json").catch(() => null),
    ]);
    if (!catalogResponse.ok || !auditResponse.ok) throw new Error("Archive files could not be loaded.");
    state.catalog = await catalogResponse.json();
    state.audit = (await auditResponse.text()).trim().split("\n").filter(Boolean).map(line => JSON.parse(line));
    state.recovery = recoveryResponse?.ok ? await recoveryResponse.json() : { entries: [] };
    buildEntries();
    buildGroups();

    document.querySelector("#stat-codes").textContent = state.entries.length;
    document.querySelector("#stat-records").textContent = state.audit.length;
    document.querySelector("#stat-groups").textContent = state.groups.length;
    const fileCount = new Set(state.entries.flatMap(entry => entry.files.map(file => file.saved_body))).size;
    document.querySelector("#stat-files").textContent = fileCount;
    document.querySelector("#method-codes").textContent = `${state.entries.length} known inputs in ${state.groups.length} response groups`;
    document.querySelector("#method-records").textContent = `${state.audit.length} HTTP observations`;
    document.querySelector("#method-files").textContent = `${fileCount} preserved original and recovered response paths`;
    document.querySelector("#method-recovery").textContent = `${state.recovery.entries?.length || 0} verified full-copy recoveries`;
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
themeToggle.addEventListener("click", () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
document.querySelector("#viewer-close").addEventListener("click", () => viewer.close());
viewer.addEventListener("click", event => { if (event.target === viewer) viewer.close(); });
document.addEventListener("keydown", event => {
  if (event.key === "/" && document.activeElement !== search) { event.preventDefault(); search.focus(); }
  if (event.key === "Escape" && viewer.open) viewer.close();
});

updateThemeControl();
init();

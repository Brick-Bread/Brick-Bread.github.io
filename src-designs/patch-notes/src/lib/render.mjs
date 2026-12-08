// Shared by the Astro build (static latest version) and the client (any other version),
// so the document is pixel-identical whichever side drew it.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const split = (t) => { const i = t.indexOf("\u241f"); return i < 0 ? [t, ""] : [t.slice(0, i), t.slice(i + 1)]; };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export const keyOf = ([s, k, t, h]) => `${s}|${k}|${t}|${h ?? ""}`;

/** Plain-text form of a line, for the changelog. */
export function plain([s, k, t, h]) {
  const [a, b] = split(t);
  if (k === "kv" || k === "contact") return `${a}: ${b}`;
  if (k === "h3" && b) return `${a} at ${b}`;
  if (k === "link") return `${a} link: ${h}`;
  if (k === "addr") return `address: ${t}`;
  return t;
}

/**
 * HTML for one line. `live` says whether this line exists in the current release:
 * links from old versions (placeholder URLs) are shown as text, never as clickable links.
 */
export function lineHTML(line, live) {
  const [s, k, t, h] = line;
  const [a, b] = split(t);
  switch (k) {
    case "name": return `<h1 class="ln ln--name" id="name">${esc(t)}</h1>`;
    case "kv": return `<p class="ln ln--kv"><span class="ln__k">${esc(a)}</span><span class="ln__v">${esc(b)}</span></p>`;
    case "h3": return b
      ? `<h3 class="ln ln--h3 ln--role">${esc(a)} <span class="ln__at">at</span> ${esc(b)}</h3>`
      : `<h3 class="ln ln--h3">${esc(a)}</h3>`;
    case "meta": return `<p class="ln ln--meta">${esc(t)}</p>`;
    case "addr": return `<p class="ln ln--addr"><span class="ln__k">server address</span><span class="ln__v"><button type="button" class="copy" data-copy="${esc(t)}"><span class="copy__a">${esc(t)}</span><span class="copy__b" aria-hidden="true">copy</span><span class="sr-only">, copy to clipboard</span></button><span class="status" data-status hidden></span></span></p>`;
    case "link": return live && h
      ? `<p class="ln ln--link"><a class="btn" href="${esc(h)}" target="_blank" rel="noopener">${a === "discord" ? "Join the Discord" : esc(cap(a))} <span aria-hidden="true">↗</span></a></p>`
      : `<p class="ln ln--link ln--dead"><span class="ln__k">${esc(a)}</span><span class="ln__v">${esc(h || "")}</span></p>`;
    case "tags": return `<p class="ln ln--tags">${esc(t)}</p>`;
    case "pt": return `<p class="ln ln--pt">${esc(t)}</p>`;
    case "pitch": return `<p class="ln ln--pitch">${esc(t)}</p>`;
    case "contact": return `<p class="ln ln--kv ln--contact"><span class="ln__k">${esc(a)}</span><span class="ln__v">${live && h ? `<a href="${esc(h)}"${h.startsWith("http") ? ' rel="noopener"' : ""}>${esc(b)}</a>` : esc(b)}</span></p>`;
    default: return `<p class="ln ln--p">${esc(t)}</p>`;
  }
}

/** A gutter + line row. */
export function rowHTML(line, live, n) {
  return `<div class="row" data-key="${esc(keyOf(line))}"><span class="g" aria-hidden="true"><span class="g__n">${n}</span><span class="g__m"></span></span>${lineHTML(line, live)}</div>`;
}

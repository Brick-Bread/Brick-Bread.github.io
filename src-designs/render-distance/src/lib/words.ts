// Build-time helper: wraps every word (or every character) of a string in a
// `.w` span. The real text stays in the span as ordinary, selectable text;
// `data-p` feeds the pixel placeholder drawn by CSS (::after, hidden from AT).
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function words(text: string): string {
  return text
    .split(/(\s+)/)
    .map((part) => (/^\s+$/.test(part) || part === "" ? part : `<span class="w" data-p="${esc(part)}">${esc(part)}</span>`))
    .join("");
}

export function chars(text: string): string {
  return [...text].map((c) => `<span class="w" data-p="${esc(c)}">${esc(c)}</span>`).join("");
}

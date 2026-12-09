// Chart building blocks, shared by the build script (SVG fallback, JSON) and
// the page. Colour indexes: 0 slate blue (the ground yarn), 1 undyed wool,
// 2 brick red, 3 a darker slate for the cast-on and cast-off edges.
export const PALETTE = ["#3F5872", "#F1ECE2", "#E8A08C", "#33485D"];
export const PALETTE_NAMES = ["slate blue", "undyed wool", "brick red", "slate blue, dark"];

// Small repeating "peerie" bands: [tile rows], X = yarn colour.
export const TILES = {
  zigzag: ["X.......", ".X.....X", "..X...X.", "...X.X..", "....X..."],
  checks: ["XX..", "XX..", "..XX", "..XX"],
  diamond: ["...X...", "..XXX..", ".XX.XX.", "..XXX..", "...X..."],
  ladder: ["X.X.X.X.", "XXXXXXXX", "X.X.X.X."],
  bricks: ["XXX.XXXX", "........", "X.XXXX.X", "........"],
};

export function parseGrid(text) {
  return text.split("\n").map((l) => l.trimEnd()).filter((l) => l && !l.startsWith("#"));
}

export function parseGlyphs(text) {
  const out = {};
  let cur = null;
  for (const line of text.split("\n")) {
    if (line.startsWith("#") || !line.trim()) continue;
    const m = line.match(/^= (.)$/);
    if (m) { cur = m[1]; out[cur] = []; continue; }
    out[cur].push(line.trim());
  }
  return out;
}

export class Grid {
  constructor(cols, rows, fill = 0) { this.cols = cols; this.rows = rows; this.cells = new Uint8Array(cols * rows).fill(fill); }
  set(c, r, v) { if (c >= 0 && r >= 0 && c < this.cols && r < this.rows) this.cells[r * this.cols + c] = v; }
  get(c, r) { return this.cells[r * this.cols + c]; }
  // Stamp a text grid; map: char -> colour index (unmapped chars are skipped).
  stamp(lines, c0, r0, map, scale = 1) {
    lines.forEach((line, r) => [...line].forEach((ch, c) => {
      if (!(ch in map)) return;
      for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) this.set(c0 + c * scale + dx, r0 + r * scale + dy, map[ch]);
    }));
  }
  band(r0, tile, colour, bg = 0) {
    for (let r = 0; r < tile.length; r++) for (let c = 0; c < this.cols; c++) this.set(c, r0 + r, tile[r][c % tile[r].length] === "X" ? colour : bg);
  }
  ribbing(r0, rows) {
    // k2 p2 rib reads as alternating columns of ground and a shaded purl.
    for (let r = 0; r < rows; r++) for (let c = 0; c < this.cols; c++) this.set(c, r0 + r, c % 4 < 2 ? 0 : 3);
  }
  frame(colour, inset = 1) {
    const a = inset, b = this.cols - 1 - inset, t = inset, u = this.rows - 1 - inset;
    for (let c = a; c <= b; c++) { this.set(c, t, colour); this.set(c, u, colour); }
    for (let r = t; r <= u; r++) { this.set(a, r, colour); this.set(b, r, colour); }
  }
  toJSON() { return { cols: this.cols, rows: this.rows, cells: Array.from(this.cells).join("") }; }
}

export function textWidth(glyphs, word, gap = 1) {
  return [...word].reduce((w, ch, i) => w + glyphs[ch][0].length + (i ? gap : 0), 0);
}
export function stampWord(grid, glyphs, word, c0, r0, colour, scale = 1, gap = 1) {
  let c = c0;
  for (const ch of word) {
    grid.stamp(glyphs[ch], c, r0, { X: colour }, scale);
    c += (glyphs[ch][0].length + gap) * scale;
  }
}

// Static SVG of a chart: horizontal runs of one colour filled with that
// colour's stitch pattern, so the file stays small.
export function chartSvg(grid, { sw = 10, sh = 8, title = "" } = {}) {
  const W = grid.cols * sw, H = grid.rows * sh;
  const legs = (fill, shade) =>
    `<rect width="${sw}" height="${sh}" fill="${shade}"/>` +
    `<ellipse cx="${sw * 0.29}" cy="${sh * 0.5}" rx="${sw * 0.25}" ry="${sh * 0.62}" transform="rotate(-24 ${sw * 0.29} ${sh * 0.5})" fill="${fill}"/>` +
    `<ellipse cx="${sw * 0.71}" cy="${sh * 0.5}" rx="${sw * 0.25}" ry="${sh * 0.62}" transform="rotate(24 ${sw * 0.71} ${sh * 0.5})" fill="${fill}"/>`;
  const defs = PALETTE.map((p, i) => `<pattern id="s${i}" width="${sw}" height="${sh}" patternUnits="userSpaceOnUse">${legs(p, shadeOf(p))}</pattern>`).join("");
  let body = "";
  for (let r = 0; r < grid.rows; r++) {
    let c = 0;
    while (c < grid.cols) {
      const v = grid.get(c, r);
      let e = c + 1;
      while (e < grid.cols && grid.get(e, r) === v) e++;
      body += `<rect x="${c * sw}" y="${r * sh}" width="${(e - c) * sw}" height="${sh}" fill="url(#s${v})"/>`;
      c = e;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" shape-rendering="geometricPrecision">${title ? `<title>${title}</title>` : ""}<defs>${defs}</defs>${body}</svg>`;
}

export function shadeOf(hex, k = 0.72) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.round(v * k).toString(16).padStart(2, "0");
  return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`;
}

// The knitting renderer. Runs inside a Web Worker on an OffscreenCanvas (or on
// the main thread as a fallback). A chart starts as chart paper and is knitted
// one row every 40 ms from the bottom up, each stitch a small "V".

export type ChartData = { cols: number; rows: number; cells: Uint8Array };
export type Setup = {
  chart: ChartData;
  sw: number; // stitch width, css px (integer)
  sh: number; // stitch height, css px (integer)
  dpr: number;
  palette: string[];
  lut: number[]; // yarn-tension ease, sampled 0..1
  animate: boolean;
  tug: boolean;
};

type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;
type Ctx = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

const ROW_MS = 40; // one row every 40 ms
const SETTLE_MS = 300; // yarn tension settles
const TUG_R = 64; // px
const TUG_MAX = 2; // px
const LERP = 0.1;

function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

export class Knitter {
  private ctx: Ctx;
  private s!: Setup;
  private sprites: AnyCanvas[] = [];
  private paper: AnyCanvas | null = null;
  private t0 = -1;
  private ox = new Float32Array(0);
  private oy = new Float32Array(0);
  private ptr: { x: number; y: number } | null = null;
  private done = false;
  started = false;

  constructor(private canvas: AnyCanvas, private make: (w: number, h: number) => AnyCanvas) {
    this.ctx = canvas.getContext("2d") as Ctx;
  }

  setup(s: Setup) {
    this.s = s;
    const { chart, sw, sh, dpr } = s;
    this.canvas.width = chart.cols * sw * dpr;
    this.canvas.height = chart.rows * sh * dpr;
    this.ox = new Float32Array(chart.cols * chart.rows);
    this.oy = new Float32Array(chart.cols * chart.rows);
    this.sprites = s.palette.map((c) => this.sprite(c));
    this.paper = this.chartPaper();
    if (!s.animate) { this.started = true; this.done = true; this.t0 = -1e9; }
    else if (!this.started) { this.done = false; }
    else { this.done = true; this.t0 = -1e9; } // re-setup after resize: already knitted
    this.draw(performance.now());
  }

  start(now: number) {
    if (this.started) return;
    this.started = true;
    this.t0 = now;
  }

  pointer(x: number, y: number) { if (this.s?.tug) this.ptr = { x, y }; }
  leave() { this.ptr = null; }

  // One stitch: two leaning legs of yarn over a shaded gap.
  private sprite(color: string) {
    const { sw, sh, dpr } = this.s;
    const W = sw * dpr, H = Math.ceil(sh * 1.3) * dpr;
    const c = this.make(W, H);
    const g = c.getContext("2d") as Ctx;
    g.fillStyle = shade(color, 0.7);
    g.fillRect(0, 0, W, sh * dpr);
    const leg = (cx: number, rot: number) => {
      const grad = g.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, shade(color, 1.1));
      grad.addColorStop(0.55, color);
      grad.addColorStop(1, shade(color, 0.82));
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(cx * W, sh * dpr * 0.62, W * 0.25, sh * dpr * 0.64, rot, 0, Math.PI * 2);
      g.fill();
    };
    leg(0.29, -0.42);
    leg(0.71, 0.42);
    // A thin highlight on each leg, the sheen of wool.
    g.strokeStyle = "rgba(255,250,240,0.18)";
    g.lineWidth = Math.max(1, dpr * 0.8);
    g.beginPath(); g.moveTo(W * 0.16, sh * dpr * 0.2); g.lineTo(W * 0.36, sh * dpr * 0.95); g.stroke();
    g.beginPath(); g.moveTo(W * 0.62, sh * dpr * 0.95); g.lineTo(W * 0.8, sh * dpr * 0.3); g.stroke();
    return c;
  }

  // The chart as a knitter reads it: squares, with a symbol per colour.
  private chartPaper() {
    const { chart, sw, sh, dpr, palette } = this.s;
    const c = this.make(chart.cols * sw * dpr, chart.rows * sh * dpr);
    const g = c.getContext("2d") as Ctx;
    g.fillStyle = "#f6f0e4";
    g.fillRect(0, 0, c.width, c.height);
    for (let r = 0; r < chart.rows; r++) {
      for (let col = 0; col < chart.cols; col++) {
        const v = chart.cells[r * chart.cols + col];
        const x = col * sw * dpr, y = r * sh * dpr;
        if (v === 1 || v === 2) {
          g.fillStyle = palette[v];
          g.globalAlpha = 0.22;
          g.fillRect(x, y, sw * dpr, sh * dpr);
          g.globalAlpha = 0.75;
          const cx = x + (sw * dpr) / 2, cy = y + (sh * dpr) / 2, rr = Math.min(sw, sh) * dpr * 0.2;
          if (v === 1) { g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2); g.fill(); }
          else { g.fillRect(cx - rr, cy - rr, rr * 2, rr * 2); }
          g.globalAlpha = 1;
        } else if (v === 3) {
          g.fillStyle = "rgba(120,100,70,0.08)";
          g.fillRect(x, y, sw * dpr, sh * dpr);
        }
      }
    }
    g.strokeStyle = "rgba(90,70,50,0.16)";
    g.lineWidth = 1;
    g.beginPath();
    for (let col = 0; col <= chart.cols; col++) { const x = Math.round(col * sw * dpr) + 0.5; g.moveTo(x, 0); g.lineTo(x, c.height); }
    for (let r = 0; r <= chart.rows; r++) { const y = Math.round(r * sh * dpr) + 0.5; g.moveTo(0, y); g.lineTo(c.width, y); }
    g.stroke();
    // Heavier line every 10 stitches, as on printed charts.
    g.strokeStyle = "rgba(90,70,50,0.32)";
    g.beginPath();
    for (let col = 0; col <= chart.cols; col += 10) { const x = Math.round(col * sw * dpr) + 0.5; g.moveTo(x, 0); g.lineTo(x, c.height); }
    for (let r = chart.rows; r >= 0; r -= 10) { const y = Math.round(r * sh * dpr) + 0.5; g.moveTo(0, y); g.lineTo(c.width, y); }
    g.stroke();
    return c;
  }

  private ease(t: number) {
    const L = this.s.lut;
    if (t <= 0) return L[0];
    if (t >= 1) return L[L.length - 1];
    const f = t * (L.length - 1), i = Math.floor(f);
    return L[i] + (L[i + 1] - L[i]) * (f - i);
  }

  /** Draws one frame; returns true while there is more to animate. */
  draw(now: number): boolean {
    if (!this.s) return false;
    const { chart, sw, sh, dpr } = this.s;
    const ctx = this.ctx;
    const elapsed = this.started ? now - this.t0 : -1;
    // Rows knitted so far, counted from the bottom.
    const knitted = !this.started ? 0 : this.done ? chart.rows : Math.min(chart.rows, Math.floor(elapsed / ROW_MS) + 1);
    const firstRow = chart.rows - knitted; // top-most knitted row index
    ctx.drawImage(this.paper as CanvasImageSource, 0, 0);
    // Knitted fabric has no gaps: the shaded wool behind the stitches.
    if (knitted) {
      ctx.fillStyle = shade(this.s.palette[0], 0.7);
      const yk = Math.round(firstRow * sh * dpr);
      ctx.fillRect(0, yk, this.canvas.width, this.canvas.height - yk);
    }

    // Tug: nearby stitches lean toward the pointer, then relax.
    let moving = false;
    const tugOn = this.s.tug && this.done;
    if (tugOn) {
      for (let i = 0; i < this.ox.length; i++) {
        let tx = 0, ty = 0;
        if (this.ptr) {
          const c = i % chart.cols, r = (i / chart.cols) | 0;
          const dx = this.ptr.x - (c + 0.5) * sw, dy = this.ptr.y - (r + 0.5) * sh;
          const d = Math.hypot(dx, dy);
          if (d < TUG_R && d > 0.01) { const f = (1 - d / TUG_R) ** 2 * TUG_MAX; tx = (dx / d) * f; ty = (dy / d) * f; }
        }
        this.ox[i] += (tx - this.ox[i]) * LERP;
        this.oy[i] += (ty - this.oy[i]) * LERP;
        if (Math.abs(this.ox[i] - tx) > 0.02 || Math.abs(this.oy[i] - ty) > 0.02) moving = true;
      }
    }

    const spH = Math.ceil(sh * 1.3) * dpr;
    // Bottom row first, so each row's leg tips lie over the row below.
    for (let r = chart.rows - 1; r >= firstRow; r--) {
      const age = this.done ? 1e9 : elapsed - (chart.rows - 1 - r) * ROW_MS;
      const t = Math.min(1, age / SETTLE_MS);
      const s = 1.38 - 0.38 * this.ease(t); // stretched on the needle, then settles
      const y = r * sh * dpr;
      const h = Math.round(spH * s);
      const yTop = Math.round(y + sh * dpr - (sh * dpr) * s);
      for (let col = 0; col < chart.cols; col++) {
        const i = r * chart.cols + col;
        const v = chart.cells[i];
        const x = Math.round((col * sw + (tugOn ? this.ox[i] : 0)) * dpr);
        const yy = yTop + Math.round((tugOn ? this.oy[i] : 0) * dpr);
        ctx.drawImage(this.sprites[v] as CanvasImageSource, x, yy, sw * dpr, h);
      }
    }

    // The needle rides the live row.
    if (this.started && !this.done) {
      const y = Math.round(firstRow * sh * dpr);
      const lw = Math.max(3, sh * 0.45) * dpr;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#8a6237";
      ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(lw, y); ctx.lineTo(this.canvas.width - lw * 2, y); ctx.stroke();
      ctx.strokeStyle = "rgba(255,236,200,0.45)";
      ctx.lineWidth = Math.max(1, lw * 0.3);
      ctx.beginPath(); ctx.moveTo(lw, y - lw * 0.18); ctx.lineTo(this.canvas.width - lw * 2, y - lw * 0.18); ctx.stroke();
      ctx.fillStyle = "#45586d";
      ctx.beginPath(); ctx.arc(this.canvas.width - lw * 1.6, y, lw * 0.95, 0, Math.PI * 2); ctx.fill();
      if (knitted >= chart.rows && elapsed > chart.rows * ROW_MS + SETTLE_MS) { this.done = true; return true; }
    }
    return (this.started && !this.done) || moving || !!this.ptr;
  }
}

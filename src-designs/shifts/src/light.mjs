// The light of each minute of the day. Day sky and night blue, crossing over
// 20 minutes at 07:00 and 19:00. Used at build time (row colours, no-JS view)
// and in the browser (page ground, the current hour).
export const DAY = { bg: "#CFE3F2", ink: "#0D2235" };
export const NIGHT = { bg: "#10213A", ink: "#E9EEF5", accent: "#F6B04A" };

function hex(h) { return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); }
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const unlin = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
function toLab(h) {
  const [r, g, b] = hex(h).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function fromLab([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return "#" + rgb.map((c) => Math.round(Math.min(1, Math.max(0, unlin(c))) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
}
export function mix(a, b, t) { const A = toLab(a), B = toLab(b); return fromLab(A.map((v, i) => v + (B[i] - v) * t)); }
const lum = (h) => { const [r, g, b] = hex(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// 0 = full night, 1 = full day.
export function daylight(min) {
  min = ((min % 1440) + 1440) % 1440;
  if (min < 420 || min >= 1160) return 0;
  if (min < 440) return (min - 420) / 20;
  if (min < 1140) return 1;
  return 1 - (min - 1140) / 20;
}
export function at(min) {
  const d = daylight(min);
  const bg = mix(NIGHT.bg, DAY.bg, d);
  const ink = contrast(DAY.ink, bg) >= contrast(NIGHT.ink, bg) ? DAY.ink : NIGHT.ink;
  const night = ink === NIGHT.ink;
  return {
    bg,
    ink,
    soft: mix(ink, bg, 0.32),
    rule: mix(ink, bg, night ? 0.82 : 0.8),
    mark: night ? NIGHT.accent : DAY.ink,
    night,
  };
}

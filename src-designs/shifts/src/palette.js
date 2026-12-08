// Shifts light engine. Inlined into <head> so the first paint already has the
// visitor's local light (no day-to-night flash). Plain JS on purpose.
(function () {
  // Minute-of-day keyframes. The two shift changes (07:00 and 19:00) cross from
  // one light to the other over 20 real minutes: one in-game day.
  var P = {
    night: { skyTop: "#090b09", skyBot: "#1f2214", bg: "#121410", surface: "#1a1d16", accent: "#ffa53a", disc: "#ece2c6", shadow: "#000000", stars: 1 },
    nightEarly: { skyTop: "#0d100d", skyBot: "#3b3518", bg: "#13150f", surface: "#1c1e15", accent: "#ffa53a", disc: "#efe3c2", shadow: "#000000", stars: 0.8 },
    nightLate: { skyTop: "#0c0f14", skyBot: "#2a2a24", bg: "#131512", surface: "#1b1e19", accent: "#ff9e3d", disc: "#e5dfcf", shadow: "#000000", stars: 0.7 },
    dawn: { skyTop: "#43587a", skyBot: "#e7a487", bg: "#7d7770", surface: "#857e76", accent: "#d0643c", disc: "#ffd2a0", shadow: "#2c2a33", stars: 0.15 },
    morningEarly: { skyTop: "#7aa6cc", skyBot: "#f1d2b8", bg: "#eeebe6", surface: "#e3ded6", accent: "#b2432a", disc: "#ffe9c4", shadow: "#6a6f7c", stars: 0 },
    morning: { skyTop: "#79b2dc", skyBot: "#dcebf1", bg: "#eef2f1", surface: "#e2e9ea", accent: "#b2432a", disc: "#fff7de", shadow: "#7b8d99", stars: 0 },
    noon: { skyTop: "#4d93cf", skyBot: "#c9e2f0", bg: "#f1f4f3", surface: "#e3eaec", accent: "#b2432a", disc: "#fffbea", shadow: "#8295a3", stars: 0 },
    afternoon: { skyTop: "#5f98c6", skyBot: "#e4e3d2", bg: "#f3f1ea", surface: "#e7e3d8", accent: "#ad3f22", disc: "#fff0c8", shadow: "#8a8a86", stars: 0 },
    golden: { skyTop: "#6a8db2", skyBot: "#f2b45e", bg: "#f4e9d5", surface: "#ebdbbd", accent: "#a33a1c", disc: "#ffcf73", shadow: "#8c6a48", stars: 0 },
    dusk: { skyTop: "#2f3c55", skyBot: "#c46a3e", bg: "#6b5a4a", surface: "#73614f", accent: "#e9893a", disc: "#ffb35c", shadow: "#241a14", stars: 0.2 },
  };
  var K = [
    [0, P.night], [300, P.night], [410, P.nightLate], [420, P.dawn], [430, P.morningEarly],
    [540, P.morning], [780, P.noon], [1050, P.afternoon], [1130, P.golden], [1140, P.dusk],
    [1150, P.nightEarly], [1260, P.night], [1440, P.night],
  ];
  var DAY_START = 420, DAY_END = 1140;

  function hex(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16) / 255; }); }
  function lin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function unlin(c) { return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; }
  function toLab(h) {
    var c = hex(h).map(lin);
    var l = Math.cbrt(0.4122214708 * c[0] + 0.5363325363 * c[1] + 0.0514459929 * c[2]);
    var m = Math.cbrt(0.2119034982 * c[0] + 0.6806995451 * c[1] + 0.1073969566 * c[2]);
    var s = Math.cbrt(0.0883024619 * c[0] + 0.2817188376 * c[1] + 0.6299787005 * c[2]);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function fromLab(L) {
    var l = Math.pow(L[0] + 0.3963377774 * L[1] + 0.2158037573 * L[2], 3);
    var m = Math.pow(L[0] - 0.1055613458 * L[1] - 0.0638541728 * L[2], 3);
    var s = Math.pow(L[0] - 0.0894841775 * L[1] - 1.291485548 * L[2], 3);
    var rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
    return "#" + rgb.map(function (c) { var v = Math.round(Math.min(1, Math.max(0, unlin(c))) * 255); return (v < 16 ? "0" : "") + v.toString(16); }).join("");
  }
  function mix(a, b, t) { var A = toLab(a), B = toLab(b); return fromLab([0, 1, 2].map(function (i) { return A[i] + (B[i] - A[i]) * t; })); }
  function lum(h) { var c = hex(h).map(lin); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }

  function at(min) {
    min = ((min % 1440) + 1440) % 1440;
    var i = 0;
    while (i < K.length - 2 && K[i + 1][0] <= min) i++;
    var a = K[i], b = K[i + 1], t = (min - a[0]) / (b[0] - a[0] || 1);
    var o = {};
    for (var k in a[1]) o[k] = typeof a[1][k] === "number" ? a[1][k] + (b[1][k] - a[1][k]) * t : mix(a[1][k], b[1][k], t);
    // Ink is whichever of the two inks reads better on the current ground, so
    // the page stays AA through the 20-minute crossings.
    var dark = contrast("#14202a", o.bg) >= contrast("#f2e8cf", o.bg);
    o.ink = dark ? "#14202a" : "#f2e8cf";
    o.muted = dark ? mix("#14202a", o.bg, 0.3) : mix("#f2e8cf", o.bg, 0.3);
    o.line = dark ? mix("#14202a", o.bg, 0.78) : mix("#f2e8cf", o.bg, 0.8);
    o.skyInk = contrast("#14202a", o.skyTop) >= contrast("#f2e8cf", o.skyTop) ? "#14202a" : "#f2e8cf";
    o.accentInk = dark ? o.accent : o.accent;
    // Where the sun (07:00-19:00) or the moon (19:00-07:00) sits on its arc.
    var day = min >= DAY_START && min < DAY_END;
    var x = day ? (min - DAY_START) / 720 : (((min - DAY_END) + 1440) % 1440) / 720;
    var elev = Math.sin(Math.PI * x);
    o.discX = x; o.discY = 1 - elev; o.elev = elev; o.isDay = day;
    // Long shadow away from the light, longer when it is low.
    var len = Math.min(0.9, 0.06 / (elev + 0.06));
    // Shadows thin out to nothing at each changeover, then grow the other way;
    // moonlight casts a shorter one.
    var gap = Math.min(Math.abs(min - DAY_START), Math.abs(min - DAY_END), 1440 - min + DAY_START);
    len *= Math.min(1, gap / 12) * (day ? 1 : 0.45);
    o.shX = -(x - 0.5) * 2 * len; o.shY = (1 - elev) * 0.25 * len + 0.02;
    return o;
  }
  function shiftOf(min) { min = ((min % 1440) + 1440) % 1440; return min >= DAY_START && min < DAY_END ? "day" : "night"; }
  function nowMin(d) { d = d || new Date(); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; }
  function apply(min, root) {
    root = root || document.documentElement;
    var o = at(min), s = root.style;
    s.setProperty("--sky-top", o.skyTop); s.setProperty("--sky-bot", o.skyBot);
    s.setProperty("--bg", o.bg); s.setProperty("--surface", o.surface);
    s.setProperty("--ink", o.ink); s.setProperty("--muted", o.muted); s.setProperty("--line", o.line);
    s.setProperty("--accent", o.accent); s.setProperty("--disc", o.disc); s.setProperty("--shadow", o.shadow);
    s.setProperty("--sky-ink", o.skyInk);
    s.setProperty("--stars", o.stars.toFixed(3));
    s.setProperty("--disc-x", o.discX.toFixed(4)); s.setProperty("--disc-y", o.discY.toFixed(4));
    s.setProperty("--sh-x", o.shX.toFixed(4)); s.setProperty("--sh-y", o.shY.toFixed(4));
    root.dataset.light = o.isDay ? "sun" : "moon";
    root.dataset.ink = o.ink === "#14202a" ? "dark" : "light";
    return o;
  }
  // ?shift=day|night pins the page to a stable hour.
  var PIN = { day: 13 * 60, night: 60 };
  var q = new URLSearchParams(location.search).get("shift");
  var pinned = q === "day" || q === "night" ? PIN[q] : null;
  var start = pinned != null ? pinned : nowMin();
  var root = document.documentElement;
  apply(start, root);
  root.dataset.shift = shiftOf(start);
  root.classList.add("js");
  // Motion preference: System / On / Off, persisted.
  var m = "system";
  try { m = localStorage.getItem("shifts-motion") || "system"; } catch (e) {}
  root.dataset.motion = m;
  window.Shifts = { at: at, apply: apply, shiftOf: shiftOf, nowMin: nowMin, mix: mix, PIN: PIN, pinned: pinned, DAY_START: DAY_START, DAY_END: DAY_END };
})();

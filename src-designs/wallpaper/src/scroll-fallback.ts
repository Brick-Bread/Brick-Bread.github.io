// Scroll-driven animations for browsers without CSS `animation-timeline`
// (Firefox today). The same keyframes as style.css, played with the Web
// Animations API and scrubbed by scroll position. Browsers that support the
// CSS version never load this.

type Edge = ["entry" | "cover", number]; // a point on a view timeline, 0..1
type Spec = {
  sel: string;
  frames: Keyframe[];
  range: (el: Element, i: number) => [Edge, Edge] | "root";
};

const SPECS: Spec[] = [
  {
    sel: ".card, .timeline > li, .about-copy > p, .colophon",
    frames: [
      { translate: "0 28px", scale: "0.97" },
      { translate: "0 0", scale: "1" },
    ],
    range: () => [["entry", 0], ["entry", 0.5]],
  },
  {
    sel: "h2 .dot",
    frames: [
      { translate: "0 -1.2em", scale: "1.8", offset: 0 },
      { translate: "0 0.08em", scale: "1", offset: 0.7 },
      { translate: "0 0", scale: "1", offset: 1 },
    ],
    range: () => [["entry", 0.4], ["cover", 0.35]],
  },
  {
    sel: ".tools .chip",
    frames: [{ scale: "0.5" }, { scale: "1" }],
    range: (el) => {
      const i = Number((el as HTMLElement).style.getPropertyValue("--i")) || 0;
      return [["entry", i * 0.06], ["entry", 0.45 + i * 0.06]];
    },
  },
  {
    sel: ".t-date",
    frames: [
      { scale: "0.6", rotate: "-8deg" },
      { scale: "1", rotate: "0deg" },
    ],
    range: () => [["entry", 0.3], ["cover", 0.3]],
  },
  {
    sel: ".feature .cover",
    frames: [{ objectPosition: "50% 25%" }, { objectPosition: "50% 75%" }],
    range: () => [["cover", 0], ["cover", 1]],
  },
  {
    sel: ".year",
    frames: [{ transform: "none" }, { transform: "rotate(50deg) scale(0.92)" }],
    range: () => [["cover", 0], ["cover", 1]],
  },
  {
    sel: ".plugins li",
    frames: [{ scale: "0.5" }, { scale: "1" }],
    range: (_el, i) => [["entry", i * 0.05], ["entry", 0.5 + i * 0.05]],
  },
  {
    sel: ".xp-plugins li",
    frames: [{ scale: "0.5" }, { scale: "1" }],
    range: (_el, i) => [["entry", i * 0.05], ["entry", 0.6 + i * 0.05]],
  },
  {
    sel: ".tool",
    frames: [{ scale: "0.5" }, { scale: "1" }],
    range: (_el, i) => [["entry", i * 0.02], ["entry", 0.4 + i * 0.02]],
  },
  {
    sel: "main h2",
    frames: [
      { fontVariationSettings: '"ROND" 100, "wght" 420' },
      { fontVariationSettings: '"ROND" 100, "wght" 780' },
    ],
    range: () => [["entry", 0], ["cover", 0.4]],
  },
  {
    sel: ".regions circle",
    frames: [{ scale: "0" }, { scale: "1" }],
    range: (_el, i) => [["entry", 0.05 + i * 0.008], ["cover", 0.2 + i * 0.006]],
  },
  {
    sel: ".bars rect",
    frames: [{ scale: "1 0.1" }, { scale: "1 1" }],
    range: (_el, i) => [["entry", 0.1 + i * 0.04], ["cover", 0.3 + i * 0.03]],
  },
  {
    sel: ".art",
    frames: [{ transform: "none" }, { transform: "rotate(50deg) scale(0.92)" }],
    range: () => "root",
  },
  {
    sel: ".art img",
    frames: [{ transform: "none" }, { transform: "rotate(-50deg)" }],
    range: () => "root",
  },
];

type Driven = {
  el: Element;
  frames: Keyframe[];
  range: [Edge, Edge] | "root";
  anim?: Animation;
  top: number; // layout position in the document, measured with no animation applied
  height: number;
};

export function startScrollFallback() {
  const driven: Driven[] = [];
  for (const spec of SPECS) {
    document.querySelectorAll(spec.sel).forEach((el, i) => {
      driven.push({ el, frames: spec.frames, range: spec.range(el, i), top: 0, height: 0 });
    });
  }

  // Measure every element un-animated (as the CSS timelines do), then re-attach.
  function measure() {
    for (const d of driven) d.anim?.cancel();
    for (const d of driven) {
      const r = d.el.getBoundingClientRect();
      d.top = r.top + scrollY;
      d.height = r.height;
    }
    for (const d of driven) {
      d.anim = d.el.animate(d.frames, { duration: 1000, fill: "both", easing: "linear" });
      d.anim.pause();
    }
    update();
  }

  // How far the element has travelled into view, in px, at an edge of its range.
  const at = ([kind, p]: Edge, h: number, vh: number) => (kind === "entry" ? p * h : p * (vh + h));

  let queued = false;
  function update() {
    queued = false;
    const vh = innerHeight;
    for (const d of driven) {
      let progress: number;
      if (d.range === "root") {
        progress = scrollY / (0.8 * vh);
      } else {
        const travelled = vh - (d.top - scrollY);
        const start = at(d.range[0], d.height, vh);
        const end = at(d.range[1], d.height, vh);
        progress = (travelled - start) / Math.max(1, end - start);
      }
      if (d.anim) d.anim.currentTime = Math.min(1, Math.max(0, progress)) * 1000;
    }
  }
  const queue = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  };
  addEventListener("scroll", queue, { passive: true });
  let resizeTimer = 0;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(measure, 150);
  });
  measure();
  document.fonts.ready.then(measure);
  addEventListener("load", measure);
}

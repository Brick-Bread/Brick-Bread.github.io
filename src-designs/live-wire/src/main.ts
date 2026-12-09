import "./style.css";

const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 760px)");
const TRAVEL = 600; // ms for the signal to reach the lamp

const branchEls = [...document.querySelectorAll<HTMLElement>(".branch")];
const branchesBox = document.querySelector<HTMLElement>(".branches")!;
let current = -1;
let timer = 0;

function setDrawing(i: number, animate: boolean) {
  document.querySelectorAll<SVGSVGElement>(".drawing").forEach((svg) => {
    svg.querySelectorAll<SVGPathElement>(".sig").forEach((p) => {
      const on = Number(p.dataset.i) === i;
      p.getAnimations().forEach((a) => a.cancel());
      p.classList.toggle("on", on);
      if (on && animate) {
        p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: TRAVEL, easing: "linear" });
      }
    });
    svg.querySelectorAll<SVGGElement>(".sw").forEach((g) => g.classList.toggle("on", Number(g.dataset.i) === i));
    svg.querySelectorAll<SVGGElement>(".lamp").forEach((g) => g.classList.remove("lit"));
  });
}

function light(i: number) {
  document.querySelectorAll<SVGGElement>(".lamp").forEach((g) => g.classList.toggle("lit", Number(g.dataset.i) === i));
  branchEls.forEach((b, k) => b.classList.toggle("on", k === i));
  branchesBox.classList.toggle("chosen", i >= 0);
}

function flip(i: number) {
  const next = current === i ? -1 : i; // flipping the closed switch opens it again
  current = next;
  clearTimeout(timer);
  document.querySelectorAll<HTMLButtonElement>(".swb").forEach((b) =>
    b.setAttribute("aria-pressed", String(Number(b.dataset.i) === next)),
  );
  light(-1);
  const animate = !reduce.matches;
  setDrawing(next, animate);
  if (next < 0) return;
  const done = () => {
    light(next);
    if (narrow.matches) {
      const r = branchEls[next].getBoundingClientRect();
      if (r.top > innerHeight * 0.7 || r.bottom < 0) branchEls[next].scrollIntoView({ behavior: animate ? "smooth" : "auto", block: "start" });
    }
  };
  if (animate) timer = window.setTimeout(done, TRAVEL);
  else done();
}

document.querySelectorAll<HTMLButtonElement>(".swb").forEach((b) => b.addEventListener("click", () => flip(Number(b.dataset.i))));

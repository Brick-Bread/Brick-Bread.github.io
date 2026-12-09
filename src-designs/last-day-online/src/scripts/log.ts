// The one moment: the restart countdown at the top counts 10 → 0, then the connection drops.
// Everything else on the page is already there. Reduced motion skips it.
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const log = document.getElementById("log")!;
const count = document.querySelector<HTMLElement>("#countdown .count")!;
const replay = document.getElementById("replay") as HTMLButtonElement;
const ts = document.getElementById("ts") as HTMLInputElement;
const STEP = 300; // ms per number: the whole countdown stays under five seconds

let timer = 0;
function run() {
  clearTimeout(timer);
  if (reduce.matches) { count.textContent = "10"; log.classList.remove("counting"); return; }
  let n = 10;
  count.textContent = String(n);
  log.classList.add("counting");
  const tick = () => {
    n -= 1;
    count.textContent = String(n);
    if (n > 0) timer = window.setTimeout(tick, STEP);
    else timer = window.setTimeout(() => log.classList.remove("counting"), STEP);
  };
  timer = window.setTimeout(tick, STEP * 2);
}

replay.hidden = reduce.matches;
reduce.addEventListener("change", () => { replay.hidden = reduce.matches; if (reduce.matches) run(); });
replay.addEventListener("click", () => {
  document.getElementById("countdown")!.scrollIntoView({ block: "center", behavior: reduce.matches ? "auto" : "smooth" });
  run();
});

// timestamps: off by default, remembered
const saved = localStorage.getItem("ldo-ts") === "1";
ts.checked = saved;
log.classList.toggle("show-ts", saved);
ts.addEventListener("change", () => {
  log.classList.toggle("show-ts", ts.checked);
  try { localStorage.setItem("ldo-ts", ts.checked ? "1" : "0"); } catch {}
});

// the recording plays only when motion is fine and it's on screen
const clip = document.querySelector<HTMLVideoElement>(".att--clip");
if (clip && !reduce.matches && "IntersectionObserver" in window) {
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) clip.play().catch(() => {}); else clip.pause();
  }, { threshold: 0.6 }).observe(clip);
}

run();

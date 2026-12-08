// Knitting off the main thread: each canvas is transferred here as an
// OffscreenCanvas, so a long knit never blocks scrolling.
import { Knitter, type Setup } from "./knit";

type Msg =
  | { type: "init"; id: string; canvas: OffscreenCanvas }
  | { type: "setup"; id: string; setup: Setup }
  | { type: "start"; id: string }
  | { type: "pointer"; id: string; x: number; y: number }
  | { type: "leave"; id: string };

const knitters = new Map<string, Knitter>();
const active = new Set<string>();
const raf: (cb: (t: number) => void) => void =
  (self as unknown as { requestAnimationFrame?: typeof requestAnimationFrame }).requestAnimationFrame?.bind(self) ??
  ((cb) => setTimeout(() => cb(performance.now()), 16));
let looping = false;

function loop() {
  if (looping) return;
  looping = true;
  raf(function tick(now) {
    for (const id of [...active]) if (!knitters.get(id)!.draw(now)) active.delete(id);
    if (active.size) raf(tick);
    else looping = false;
  });
}

self.onmessage = (e: MessageEvent<Msg>) => {
  const m = e.data;
  if (m.type === "init") {
    knitters.set(m.id, new Knitter(m.canvas, (w, h) => new OffscreenCanvas(w, h)));
    return;
  }
  const k = knitters.get(m.id);
  if (!k) return;
  if (m.type === "setup") k.setup(m.setup);
  else if (m.type === "start") k.start(performance.now());
  else if (m.type === "pointer") k.pointer(m.x, m.y);
  else if (m.type === "leave") k.leave();
  active.add(m.id);
  loop();
};

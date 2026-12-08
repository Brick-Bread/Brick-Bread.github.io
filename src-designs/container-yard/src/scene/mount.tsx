import { createRoot } from "react-dom/client";
import { Yard } from "./Yard";
import { STENCIL, SANS } from "./textures";

export function mount(el: HTMLElement) {
  const root = createRoot(el);
  let alive = true;
  // markings are painted into canvases, so the stencil face must be ready first
  Promise.race([
    Promise.all([document.fonts.load(`800 40px ${STENCIL}`), document.fonts.load(`600 40px ${SANS}`)]),
    new Promise((r) => setTimeout(r, 2500)),
  ]).then(() => { if (alive) root.render(<Yard />); });
  return () => { alive = false; root.unmount(); };
}

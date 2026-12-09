// Build-time HTML: the graph is real markup (nested lists of links, positioned
// by d3's partition layout), and every frame's pane is in the document.
import { hierarchy, partition, type HierarchyRectangularNode } from "d3-hierarchy";
import { tree, type Frame } from "./frames";
import data from "../../shared/portfolio.json";

// Heat ramp, cool to hot. Text colour per step keeps AA contrast.
export const RAMP = ["#FBE3A1", "#F7CB7E", "#F0AE62", "#E59152", "#D2703D", "#B3401A"];
const TEXT = ["#222222", "#222222", "#222222", "#222222", "#222222", "#FFFFFF"];

type N = HierarchyRectangularNode<Frame>;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function layout() {
  const h = hierarchy<Frame>(tree, (d) => d.children).sum((d) => (d.children?.length ? 0 : d.weight ?? 1));
  return partition<Frame>().size([1, h.height + 1])(h) as N;
}

function frameLi(n: N): string {
  const f = n.data;
  const heat = f.heat ?? 2;
  const style = `--x0:${n.x0.toFixed(5)};--x1:${n.x1.toFixed(5)};--d:${n.depth};--heat:${RAMP[heat]};--on:${TEXT[heat]}`;
  const kids = n.children?.length ? `<ul>${n.children.map(frameLi).join("")}</ul>` : "";
  return `<li><a class="f" id="f-${f.id}" href="#${f.id}" data-id="${f.id}" style="${style}"><span>${esc(f.label)}</span></a>${kids}</li>`;
}

function pane(n: N): string {
  const f = n.data;
  const path = n.ancestors().reverse().map((a) => a.data.label);
  const when = f.when ?? "";
  return `<article class="pane" id="${f.id}" aria-labelledby="t-${f.id}" tabindex="-1">
    <div class="pane-head">
      <p class="path">${path.map(esc).join(" / ")}</p>
      <h2 id="t-${f.id}">${esc(f.title ?? f.label)}</h2>
      ${when ? `<p class="when">${esc(when)}</p>` : ""}
    </div>
    <div class="pane-body">${f.text.map((t) => `<p>${t}</p>`).join("")}${f.media ?? ""}</div>
  </article>`;
}

export function renderContent() {
  const root = layout();
  const nodes = root.descendants();
  return `
  <h1 class="lead">I'm ${esc(data.name)}. These days that means UnstableMC, which I co-own and write plugins for, and a sales job at Sylant.</h1>
  <nav class="graph" style="--rows:${root.height + 1}" aria-label="What I've spent my time on" data-graph>
    <ul>${frameLi(root)}</ul>
  </nav>
  <div class="fine">
    <p>The plain version is at <a href="https://brick-bread.me/">brick-bread.me</a>.</p>
    <p>Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</p>
  </div>
  <div class="panes" data-panes>${[...nodes.filter((n) => n.data.id !== "now"), ...nodes.filter((n) => n.data.id === "now")].map(pane).join("")}</div>`;
}

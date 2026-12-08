// Build-time HTML: every word of content is in the initial document.
import { buildTree, DATA, type Frame } from "./tree";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function treeItem(f: Frame, depth: number): string {
  const kids = f.children?.length ? `<ol>${f.children.map((c) => treeItem(c, depth + 1)).join("")}</ol>` : "";
  const isLeafTag = f.kind === "tag" || f.kind === "skill";
  const head = isLeafTag
    ? `<a class="ct-name" href="#f-${f.id}" data-frame="${f.id}"><span class="ct-call">${esc(f.label)}</span></a>`
    : `<a class="ct-name" href="#f-${f.id}" data-frame="${f.id}"><span class="ct-call">${esc(f.label)}</span>${
        f.kind === "point" ? "" : f.title !== f.label ? ` <span class="ct-title">${esc(f.title)}</span>` : ""
      }</a>${f.when ? `<span class="ct-when">${esc(f.when)}</span>` : ""}${f.hot ? `<span class="ct-hot">present</span>` : ""}`;
  const copy = f.kind === "point" ? `<p class="ct-copy">${esc(f.title)}</p>` : f.kind === "place" && f.copy ? `<p class="ct-copy">${esc(f.copy[0])}</p>` : "";
  return `<li id="f-${f.id}" class="ct-${f.kind}" data-depth="${depth}"><div class="ct-row">${head}</div>${copy}${kids}</li>`;
}

export function renderContent() {
  const d = DATA;
  const tree = buildTree();
  const unstable = d.projects.find((p) => p.address) ?? d.projects[0];
  const discord = unstable.links?.find(([k]) => k === "discord")?.[1];
  const mail = d.contact.find(([, , h]) => h?.startsWith("mailto:"));

  const hero = `
  <section class="hero" aria-labelledby="name">
    <p class="hero-meta mono"><span>profile</span><span>${esc(tree.when ?? "")}</span><span>sampled at 20 tps</span></p>
    <h1 id="name" class="name">${esc(d.name)}</h1>
    <p class="lede">${esc(d.about[0])}</p>
  </section>`;

  const graph = `
  <section class="profile" id="profile" aria-labelledby="profile-h">
    <div class="profile-head">
      <h2 id="profile-h" class="sec-h">Profile</h2>
      <p class="hint js-only">Click a frame to zoom into it, like a profiler. <kbd>Esc</kbd> zooms back out.</p>
    </div>
    <nav class="crumbs mono js-only" aria-label="Zoom path" data-crumbs></nav>
    <div class="graph js-only" data-graph aria-hidden="true">
      <canvas data-canvas></canvas>
      <div class="tip mono" data-tip hidden></div>
    </div>
    <div class="axis mono js-only" aria-hidden="true"><span>width = samples</span><span data-axis-right>${esc(tree.when ?? "")}</span></div>
    <article class="panel" data-panel aria-live="polite">
      <p class="panel-path mono" data-panel-path>${esc(tree.label)}</p>
      <div class="panel-main">
        <h3 class="panel-title" data-panel-title>About</h3>
        <p class="panel-when mono" data-panel-when>${esc(tree.when ?? "")}</p>
      </div>
      <div class="panel-copy" data-panel-copy>${(tree.copy ?? []).map((p) => `<p>${esc(p)}</p>`).join("")}</div>
      <p class="panel-ticks mono" data-panel-ticks hidden></p>
    </article>
  </section>`;

  const calltree = `
  <section class="calltree" id="experience" aria-labelledby="ct-h">
    <div class="sec-row">
      <h2 id="ct-h" class="sec-h">Call tree</h2>
      <p class="sec-note">Experience and skills, the same frames as the graph, as a list.</p>
    </div>
    <ol class="ct" data-tree>${(tree.children ?? []).map((c) => treeItem(c, 1)).join("")}</ol>
  </section>`;

  const projects = `
  <section class="projects" id="projects" aria-labelledby="pr-h">
    <div class="sec-row">
      <h2 id="pr-h" class="sec-h">Projects</h2>
      <p class="sec-note">The two servers the frames above run on.</p>
    </div>
    ${d.projects
      .map((p, i) => {
        const isU = p === unstable;
        return `<article class="project${isU ? " is-main" : ""}">
        <div class="project-bar mono" style="--i:${i}"><span>${esc(p.name)}</span><span>${esc(p.when)}</span></div>
        <div class="project-body">
          <p class="project-desc">${esc(p.description)}</p>
          <ul class="tags mono">${p.tags.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
          ${
            isU && p.address
              ? `<div class="join">
            <button class="addr mono" type="button" data-copy="${esc(p.address)}"><span class="addr-k">join</span><span class="addr-v">${esc(p.address)}</span><span class="addr-act" data-copy-state>copy</span></button>
            ${discord ? `<a class="discord" href="${esc(discord)}" rel="noopener">${esc(p.name)} Discord <span aria-hidden="true">↗</span></a>` : ""}
            <p class="status mono" data-status hidden></p>
          </div>`
              : ""
          }
        </div>
      </article>`;
      })
      .join("")}
  </section>`;

  const contact = `
  <section class="contact" id="contact" aria-labelledby="contact-h">
    <h2 id="contact-h" class="sec-h">Contact</h2>
    ${mail ? `<a class="pitch" href="${esc(mail[2]!)}"><span>${esc(d.pitch)}</span><span class="pitch-arrow" aria-hidden="true">→</span></a>` : `<p class="pitch">${esc(d.pitch)}</p>`}
    <dl class="contacts mono">
      ${d.contact.map(([k, v, h]) => `<div><dt>${esc(k)}</dt><dd>${h ? `<a href="${esc(h)}"${h.startsWith("http") ? ' rel="noopener"' : ""}>${esc(v)}</a>` : esc(v)}</dd></div>`).join("")}
    </dl>
  </section>`;

  return hero + graph + calltree + projects + contact;
}

// Build-time HTML for every piece of content, so the page reads in full
// before (or without) any script.
import data from "../../shared/portfolio.json";
import charts from "./generated/charts.json";
import { Grid, chartSvg, PALETTE, PALETTE_NAMES } from "../scripts/chart.mjs";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const num = (n: number) => String(n).padStart(2, "0");

function motifSvg(name: keyof typeof charts.motifs, label: string) {
  const m = charts.motifs[name];
  const g = new Grid(m.cols, m.rows);
  [...m.cells].forEach((v, i) => (g.cells[i] = +v));
  return chartSvg(g, { sw: 6, sh: 5, title: label }).replace("<svg ", `<svg class="swatch" role="img" aria-label="${esc(label)}" `);
}

function band(tile: string, colour: number) {
  return `<div class="band" data-tile="${tile}" data-colour="${colour}" aria-hidden="true"><canvas></canvas></div>`;
}

export function renderContent() {
  const d = data;
  const unstable = d.projects.find((p) => p.address) ?? d.projects[0];
  const discord = unstable.links?.find(([k]) => k === "discord")?.[1];
  const mail = d.contact.find(([, , h]) => h?.startsWith("mailto:"));
  const W = charts.wide, N = charts.narrow;
  const alt = `Knitted chart: ${d.name} in slate yarn over a row of brick, loaf and server-rack motifs`;
  const swatchFor = (name: string) => (name === unstable.name ? motifSvg("rack", "Server rack motif") : motifSvg("brick", "Brick motif"));

  const hero = `
  <section class="hero" aria-labelledby="name">
    <h1 id="name" class="sr">${esc(d.name)}</h1>
    <figure class="panel" style="--cols:${W.cols};--rows:${W.rows};--ncols:${N.cols};--nrows:${N.rows}">
      <div class="panel-art" data-panel role="img" aria-label="${esc(alt)}">
        <picture class="panel-static">
          <source media="(max-width: 640px)" srcset="chart-narrow.svg" />
          <img src="chart-wide.svg" alt="" width="${W.cols * 10}" height="${W.rows * 8}" />
        </picture>
        <canvas class="panel-canvas" aria-hidden="true"></canvas>
      </div>
      <figcaption class="panel-cap">
        <span class="cap-no charted">01</span>
        <span class="cap-text">Chart for <b>${esc(d.name)}</b>, <span class="only-wide">${W.cols} × ${W.rows}</span><span class="only-narrow">${N.cols} × ${N.rows}</span> stitches, knitted from the bottom up.</span>
        <span class="key" aria-label="Chart key">
          ${[1, 2, 0].map((i) => `<span class="key-item"><span class="key-sw" style="--c:${PALETTE[i]}"></span>${PALETTE_NAMES[i]}</span>`).join("")}
        </span>
      </figcaption>
    </figure>
    <p class="lede">${esc(d.about[0])}</p>
  </section>`;

  const about = `
  ${band("diamond", 1)}
  <section class="sec" id="about" aria-labelledby="about-h">
    <header class="sec-head"><span class="sec-no charted">02</span><h2 id="about-h">About</h2><p class="sec-sub">pattern notes</p></header>
    <div class="sec-body prose">${d.about.slice(1).map((p) => `<p>${esc(p)}</p>`).join("")}</div>
  </section>`;

  const projects = `
  ${band("bricks", 1)}
  <section class="sec" id="projects" aria-labelledby="projects-h">
    <header class="sec-head"><span class="sec-no charted">03</span><h2 id="projects-h">Projects</h2><p class="sec-sub">finished objects</p></header>
    <div class="sec-body projects">
      ${d.projects
        .map(
          (p) => `<article class="project${p === unstable ? " is-main" : ""}">
        ${swatchFor(p.name)}
        <div class="project-text">
          <div class="project-top"><h3>${esc(p.name)}</h3><p class="when">${esc(p.when)}</p></div>
          <p>${esc(p.description)}</p>
          <ul class="tags">${p.tags.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
          ${
            p.address
              ? `<div class="join">
            <button type="button" class="addr" data-copy="${esc(p.address)}"><span class="addr-v">${esc(p.address)}</span><span class="addr-act" data-copy-state>Copy address</span></button>
            ${discord ? `<a class="discord" href="${esc(discord)}" rel="noopener">Join the ${esc(p.name)} Discord</a>` : ""}
            <p class="status" data-status hidden></p>
          </div>`
              : ""
          }
        </div>
      </article>`,
        )
        .join("")}
    </div>
  </section>`;

  const experience = `
  ${band("zigzag", 2)}
  <section class="sec" id="experience" aria-labelledby="exp-h">
    <header class="sec-head"><span class="sec-no charted">04</span><h2 id="exp-h">Experience</h2><p class="sec-sub">rows worked</p></header>
    <ol class="sec-body rows">
      ${d.experience
        .map(
          (j, i) => `<li class="row">
        <p class="row-no"><span class="charted">${num(d.experience.length - i)}</span></p>
        <div>
          <h3>${esc(j.title)}<span class="at">, ${esc(j.place)}</span></h3>
          <p class="when">${esc(j.when)}</p>
          <ul>${j.points.map((pt) => `<li>${esc(pt)}</li>`).join("")}</ul>
        </div>
      </li>`,
        )
        .join("")}
    </ol>
  </section>`;

  const skills = `
  ${band("ladder", 2)}
  <section class="sec" id="skills" aria-labelledby="skills-h">
    <header class="sec-head"><span class="sec-no charted">05</span><h2 id="skills-h">Skills</h2><p class="sec-sub">materials</p></header>
    <dl class="sec-body materials">
      ${d.skills.map(([g, items]) => `<div><dt>${esc(g as string)}</dt><dd>${(items as string[]).map((s) => `<span>${esc(s)}</span>`).join("")}</dd></div>`).join("")}
    </dl>
  </section>`;

  const contact = `
  ${band("checks", 1)}
  <section class="sec contact" id="contact" aria-labelledby="contact-h">
    <header class="sec-head"><span class="sec-no charted">06</span><h2 id="contact-h">Contact</h2><p class="sec-sub">cast off</p></header>
    <div class="sec-body">
      ${mail ? `<a class="pitch" href="${esc(mail[2]!)}">${esc(d.pitch)}</a>` : `<p class="pitch">${esc(d.pitch)}</p>`}
      <dl class="contacts">
        ${d.contact.map(([k, v, h]) => `<div><dt>${esc(k)}</dt><dd>${h ? `<a href="${esc(h)}"${h.startsWith("http") ? ' rel="noopener"' : ""}>${esc(v)}</a>` : esc(v)}</dd></div>`).join("")}
      </dl>
    </div>
  </section>`;

  return hero + about + projects + experience + skills + contact;
}

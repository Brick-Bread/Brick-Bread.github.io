// Build-time renderer: portfolio.json → semantic HTML in the initial document.
import data from "../../shared/portfolio.json" with { type: "json" };

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Contact = [string, string, string?];
const d = data;
const contact = d.contact as Contact[];
const info = d.info as [string, string][];
const [unstable, ...others] = d.projects;
const address = unstable.address ?? "";

// The chip: a real button. Hold fills it; click, Enter or Space copy at once.
// The label is duplicated in an inverted layer that the fill reveals.
const chip = (value: string, label: string, size: "xl" | "md" | "sm", display = esc(value)) =>
  `<button type="button" class="chip chip-${size}" data-copy="${esc(value)}" aria-label="${esc(label)}">
    <span class="chip-face" aria-hidden="true"><span class="chip-text">${display}</span></span>
    <span class="chip-fill" aria-hidden="true"><span class="chip-text">${display}</span></span>
  </button>`;

export function render() {
  const discord = unstable.links?.find((l) => l[0] === "discord");
  const dot = address.indexOf(".");
  const addrDisplay = `<span class="ln">${esc(address.slice(0, dot + 1))}</span><span class="ln">${esc(address.slice(dot + 1))}</span>`;

  const hero = `<section class="hero" aria-labelledby="h-name">
  <div class="hero-inner">
    <p class="kicker" id="hold-hint">Hold to copy the address</p>
    ${chip(address, `Copy server address ${address}`, "xl", addrDisplay)}
    <div class="under">
      <p class="status" aria-live="off"><span class="pill" hidden><i></i><span class="pill-text"></span></span><span class="conn" data-conn></span></p>
      <p class="keys">Click, <kbd>Enter</kbd> or <kbd>Space</kbd> copies too</p>
    </div>
    <div class="ticket" hidden>
      <div class="ticket-inner">
        <p class="ticket-k">Connected to ${esc(address)}</p>
        <div class="motd" hidden><p class="motd-k">The server says</p><pre></pre></div>
        <p class="ticket-links">${discord ? `<a href="${esc(discord[1])}" rel="noopener">Discord<span aria-hidden="true"> ↗</span></a>` : ""}<a href="#about">Who runs it<span aria-hidden="true"> ↓</span></a></p>
      </div>
    </div>
  </div>
  <div class="intro">
    <h1 id="h-name">${esc(d.name)}</h1>
    <p class="lede">${esc(d.about[0])}</p>
  </div>
</section>`;

  const about = `<section class="block" id="about" aria-labelledby="h-about">
  <h2 id="h-about">About</h2>
  <div class="block-body">
    ${d.about
      .slice(1)
      .map((p) => `<p>${esc(p)}</p>`)
      .join("")}
    <dl class="facts">${info.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
  </div>
</section>`;

  const projects = `<section class="block" id="projects" aria-labelledby="h-proj">
  <h2 id="h-proj">Projects</h2>
  <div class="block-body">
    <article class="proj">
      <header class="proj-head"><h3>${esc(unstable.name)}</h3><p class="when">${esc(unstable.when)}</p></header>
      <p>${esc(unstable.description)}</p>
      <p class="tags">${unstable.tags.map(esc).join(" · ")}</p>
      <div class="proj-join">
        ${chip(address, `Copy server address ${address}`, "md")}
        ${discord ? `<a class="link-btn" href="${esc(discord[1])}" rel="noopener">Discord<span aria-hidden="true"> ↗</span></a>` : ""}
      </div>
    </article>
    ${others
      .map(
        (p) => `<article class="proj">
      <header class="proj-head"><h3>${esc(p.name)}</h3><p class="when">${esc(p.when)}</p></header>
      <p>${esc(p.description)}</p>
      <p class="tags">${p.tags.map(esc).join(" · ")}</p>
    </article>`,
      )
      .join("")}
  </div>
</section>`;

  const exp = `<section class="block" id="experience" aria-labelledby="h-exp">
  <h2 id="h-exp">Experience</h2>
  <div class="block-body">
    <ol class="jobs">${d.experience
      .map(
        (e) => `<li>
        <p class="when">${esc(e.when)}</p>
        <h3>${esc(e.title)}, <span>${esc(e.place)}</span></h3>
        <ul>${e.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
      </li>`,
      )
      .join("")}</ol>
  </div>
</section>`;

  const skills = `<section class="block" id="skills" aria-labelledby="h-skills">
  <h2 id="h-skills">Skills</h2>
  <div class="block-body">
    <dl class="skills">${(d.skills as [string, string[]][])
      .map(([k, items]) => `<div><dt>${esc(k)}</dt><dd>${items.map(esc).join(", ")}</dd></div>`)
      .join("")}</dl>
  </div>
</section>`;

  const contactSec = `<section class="block contact" id="contact" aria-labelledby="h-contact">
  <h2 id="h-contact">Contact</h2>
  <div class="block-body">
    <p class="pitch">${esc(d.pitch)}</p>
    <ul class="contacts">${contact
      .map(([k, v, href]) => {
        const copyable = k === "email" || !href;
        return `<li>
          <span class="k">${esc(k)}</span>
          ${copyable ? chip(v, `Copy ${k} ${v}`, "sm") : ""}
          ${href ? `<a href="${esc(href)}"${href.startsWith("http") ? ' rel="noopener"' : ""}>${k === "email" ? "Write an email" : esc(v)}${href.startsWith("http") ? '<span aria-hidden="true"> ↗</span>' : ""}</a>` : ""}
        </li>`;
      })
      .join("")}</ul>
  </div>
</section>`;

  return [hero, about, projects, exp, skills, contactSec].join("\n");
}

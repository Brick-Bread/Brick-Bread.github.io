// Build-time renderer: portfolio.json → semantic HTML in the initial document.
import data from "../../shared/portfolio.json" with { type: "json" };

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Contact = [string, string, string?];
const d = data;
const contact = d.contact as Contact[];
const email = contact.find((c) => c[0] === "email");
const info = d.info as [string, string][];

// Repeater delays (in 0.1 s ticks) per section boundary.
const delays = [1, 2, 3, 1, 4, 2];

const lamp = (tag: "h1" | "h2", text: string, id: string, cls = "") =>
  `<div class="lamp ${cls}" data-lamp><${tag} id="${id}" class="lamp-text">${esc(text).replace("_", "_<wbr>")}</${tag}></div>`;

const linkOut = (href: string, label: string) =>
  `<a href="${esc(href)}"${href.startsWith("http") ? ' rel="noopener"' : ""}>${label}</a>`;

export function render(): string {
  const [unstable, ...others] = d.projects;
  const discord = unstable.links?.find((l) => l[0] === "discord");

  const hero = `<section class="sec hero" id="top" aria-labelledby="h-name" data-delay="${delays[0]}">
  ${lamp("h1", d.name, "h-name", "lamp-xl")}
  <div class="hero-body">
    <p class="lede">${esc(d.about[0])}</p>
    <dl class="info">${info.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
  </div>
</section>`;

  const about = `<section class="sec" id="about" aria-labelledby="h-about" data-delay="${delays[1]}">
  ${lamp("h2", "About", "h-about")}
  <div class="about-cols">${d.about
    .slice(1)
    .map((p) => `<p>${esc(p)}</p>`)
    .join("")}</div>
</section>`;

  const exp = `<section class="sec" id="experience" aria-labelledby="h-exp" data-delay="${delays[2]}">
  ${lamp("h2", "Experience", "h-exp")}
  <ol class="jobs">${d.experience
    .map(
      (e) => `<li class="job">
      <p class="when">${esc(e.when)}</p>
      <div class="job-main">
        <h3>${esc(e.title)} <span class="place">${esc(e.place)}</span></h3>
        <ul>${e.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
      </div>
    </li>`,
    )
    .join("")}</ol>
</section>`;

  const proj = `<section class="sec" id="projects" aria-labelledby="h-proj" data-delay="${delays[3]}">
  ${lamp("h2", "Projects", "h-proj")}
  <article class="project main-project">
    <p class="when">${esc(unstable.when)}</p>
    <h3 class="pname">${esc(unstable.name)}</h3>
    <p class="pdesc">${esc(unstable.description)}</p>
    <p class="tags">${unstable.tags.map((t) => `<span>${esc(t)}</span>`).join("")}</p>
    <div class="join">
      <p class="join-k">Server address</p>
      <p class="addr">${esc(unstable.address ?? "")}</p>
      <div class="join-actions">
        <button type="button" class="btn" data-copy="${esc(unstable.address ?? "")}">Copy address</button>
        ${discord ? `<a class="btn line" href="${esc(discord[1])}" rel="noopener">Discord<span aria-hidden="true"> ↗</span></a>` : ""}
      </div>
    </div>
  </article>
  ${others
    .map(
      (p) => `<article class="project">
    <p class="when">${esc(p.when)}</p>
    <h3 class="pname small">${esc(p.name)}</h3>
    <p class="pdesc">${esc(p.description)}</p>
    <p class="tags">${p.tags.map((t) => `<span>${esc(t)}</span>`).join("")}</p>
  </article>`,
    )
    .join("")}
</section>`;

  const skills = `<section class="sec" id="skills" aria-labelledby="h-skills" data-delay="${delays[4]}">
  ${lamp("h2", "Skills", "h-skills")}
  <div class="skills">${(d.skills as [string, string[]][])
    .map(
      ([k, items]) => `<div class="skill-group"><h3>${esc(k)}</h3><ul>${items.map((s) => `<li>${esc(s)}</li>`).join("")}</ul></div>`,
    )
    .join("")}</div>
</section>`;

  const contactSec = `<section class="sec contact" id="contact" aria-labelledby="h-contact" data-delay="${delays[5]}">
  ${lamp("h2", "Contact", "h-contact")}
  <div class="contact-body">
    ${
      email
        ? `<a class="lamp lamp-cta" data-lamp data-end href="${esc(email[2] ?? "")}"><span class="lamp-text">${esc(d.pitch)}</span><span class="cta-sub">Email ${esc(email[1])}</span></a>`
        : `<p class="lamp lamp-cta" data-lamp data-end><span class="lamp-text">${esc(d.pitch)}</span></p>`
    }
    <ul class="contacts">${contact
      .map(
        ([k, v, href]) =>
          `<li><span class="k">${esc(k)}</span>${href ? linkOut(href, esc(v)) : `<span>${esc(v)}</span> <button type="button" class="mini" data-copy="${esc(v)}" aria-label="Copy ${esc(k)} username ${esc(v)}">copy</button>`}</li>`,
      )
      .join("")}</ul>
  </div>
</section>`;

  return [hero, about, exp, proj, skills, contactSec].join("\n");
}

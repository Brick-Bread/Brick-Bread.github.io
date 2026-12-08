// Build-time renderer: portfolio.json → static HTML for index.html.
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function render(d, { seed }) {
  const [lead, ...about] = d.about;
  const email = d.contact.find((c) => c[0] === "email");
  const project = (p, i) => {
    const discord = (p.links || []).find((l) => l[0] === "discord");
    return `
    <article class="peak peak--${i % 2 ? "r" : "l"}">
      <h3 class="peak__name halo" data-pin="${i % 2 ? "left" : "right"}">${esc(p.name)}</h3>
      <p class="peak__when mono">${esc(p.when)}</p>
      <div class="inset" data-block>
        <p>${esc(p.description)}</p>
        ${p.address ? `<div class="addr">
          <span class="addr__k mono">Server address</span>
          <code class="addr__v">${esc(p.address)}</code>
          <button type="button" class="btn" data-copy="${esc(p.address)}">Copy</button>
        </div>` : ""}
        ${discord ? `<p class="peak__link"><a href="${esc(discord[1])}" rel="noopener">Join the ${esc(p.name)} Discord</a></p>` : ""}
        <ul class="tags mono">${p.tags.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
      </div>
    </article>`;
  };

  return `
  <a class="skip" href="#main">Skip to content</a>
  <div class="map" id="map" aria-hidden="true"></div>
  <svg class="leaders" id="leaders" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"></svg>
  <div class="neat" aria-hidden="true"></div>

  <header class="strip">
    <a class="strip__name" href="#main">${esc(d.name)}</a>
    <nav class="strip__nav" aria-label="Sections">
      <a href="#about">About</a><a href="#summits">Summits</a><a href="#log">Log</a><a href="#biomes">Biomes</a><a href="#contact">Contact</a>
    </nav>
    <div class="motion" role="group" aria-label="Motion">
      <span class="motion__k mono" aria-hidden="true">Motion</span>
      <button type="button" data-m="system" aria-pressed="true">System</button>
      <button type="button" data-m="on" aria-pressed="false">On</button>
      <button type="button" data-m="off" aria-pressed="false">Off</button>
    </div>
  </header>

  <main id="main" tabindex="-1">
    <section class="hero" aria-labelledby="name">
      <p class="sheet mono halo">Sheet 01 · a world generated from a seed</p>
      <h1 id="name" class="name halo" data-pin="right">${esc(d.name)}</h1>
      <p class="lead halo">${esc(lead)}</p>
      <dl class="legend inset" data-block>
        <div class="legend__h mono" aria-hidden="true">Legend</div>
        ${d.info.map(([k, v]) => `<div class="legend__row"><dt class="mono">${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}
      </dl>
    </section>

    <section id="about" class="about" aria-labelledby="about-h">
      <h2 id="about-h" class="sec halo">About</h2>
      <div class="inset prose" data-block>${about.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
    </section>

    <section id="summits" class="summits" aria-labelledby="summits-h">
      <h2 id="summits-h" class="sec halo">Summits</h2>
      <p class="note halo">Projects, each pinned to a peak of today's map.</p>
      ${d.projects.map(project).join("")}
    </section>

    <section id="log" class="log" aria-labelledby="log-h">
      <h2 id="log-h" class="sec halo">Survey log</h2>
      <ol class="inset entries" data-block>
        ${d.experience.map((e) => `
        <li class="entry">
          <p class="entry__when mono">${esc(e.when)}</p>
          <div>
            <h3 class="entry__title">${esc(e.title)}<span> · ${esc(e.place)}</span></h3>
            <ul class="entry__points">${e.points.map((pt) => `<li>${esc(pt)}</li>`).join("")}</ul>
          </div>
        </li>`).join("")}
      </ol>
    </section>

    <section id="biomes" class="biomes" aria-labelledby="biomes-h">
      <h2 id="biomes-h" class="sec halo">Biomes</h2>
      <p class="note halo">Skills, mapped as regions.</p>
      <div class="regions">
        ${d.skills.map(([k, items], i) => `
        <div class="region region--${i}">
          <h3 class="region__name halo">${esc(cap(k))}</h3>
          <ul class="region__items mono halo">${items.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
        </div>`).join("")}
      </div>
    </section>

    <section id="contact" class="contact" aria-labelledby="contact-h">
      <h2 id="contact-h" class="sec halo">Contact</h2>
      <p class="pitch halo" data-pin="right">${email ? `<a href="${esc(email[2])}">${esc(d.pitch)}</a>` : esc(d.pitch)}</p>
      <ul class="inset contacts" data-block>
        ${d.contact.map(([k, v, href]) => `<li><span class="mono">${esc(cap(k))}</span>${href ? `<a href="${esc(href)}"${href.startsWith("http") ? ' rel="noopener"' : ""}>${esc(v)}</a>` : `<b>${esc(v)}</b>`}</li>`).join("")}
      </ul>
    </section>
  </main>

  <footer class="foot halo">
    <p>Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</p>
  </footer>

  <aside class="seedbox" aria-label="Map seed">
    <p class="seedbox__row"><span class="mono seedbox__k">Seed</span> <output class="mono" id="seed">${esc(seed)}</output></p>
    <p class="seedbox__sub mono" id="seed-sub">brick_bread · default map</p>
    <p class="seedbox__coords mono" id="coords" aria-hidden="true"></p>
    <div class="seedbox__btns">
      <button type="button" class="btn" id="reroll">Reroll</button>
      <button type="button" class="btn btn--ghost" id="today" hidden>Today's seed</button>
    </div>
  </aside>
  <div class="toast mono" id="toast" role="status" aria-live="polite"></div>`;
}

// Build-time renderer: turns ../shared/portfolio.json into the page's static HTML.
// Every word on the page is here before any script runs; the 3D yard is a layer on top.

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ISO 6346 check digit, so the container codes are well-formed.
const ISO = (() => {
  const m = {}; let v = 10;
  for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") { if (v % 11 === 0) v++; m[ch] = v++; }
  return m;
})();
function code(owner, serial) {
  const s = owner + String(serial).padStart(6, "0");
  let sum = 0;
  [...s].forEach((c, i) => { sum += (ISO[c] ?? Number(c)) * 2 ** i; });
  const check = (sum % 11) % 10;
  return { owner, serial: String(serial).padStart(6, "0"), check };
}

export function containers(d) {
  const list = [];
  const add = (o) => list.push({ ...o, n: list.length + 1 });
  const unstable = d.projects.find((p) => p.address);
  add({ id: "about", label: "About", kind: "about", color: "navy", marks: [`OWNER ${d.name}`] });
  for (const p of d.projects) {
    add({
      id: `p-${p.name.toLowerCase()}`, label: p.name, kind: "project", project: p,
      color: p.address ? "orange" : "rust",
      marks: p.address ? [":25565 JAVA", ":19132 BEDROCK", "IMG paper / velocity"] : [p.when],
      live: !!p.address,
    });
  }
  for (const e of d.experience) {
    add({ id: `x-${e.place.toLowerCase()}`, label: e.place, sub: e.title, kind: "job", job: e, color: "navy", marks: [e.title, e.when] });
  }
  for (const [k, items] of d.skills) {
    add({ id: `s-${k}`, label: cap(k), sub: "Skills", kind: "skill", items, color: k === "minecraft" ? "orange" : k === "infra" ? "rust" : "navy", marks: items.slice(0, 3) });
  }
  const owner = "BRKU";
  return list.map((c) => ({ ...c, code: code(owner, c.n) }));
}

function body(c, d) {
  if (c.kind === "about") return d.about.slice(1).map((p) => `<p>${esc(p)}</p>`).join("");
  if (c.kind === "project") {
    const p = c.project;
    const discord = (p.links || []).find((l) => l[0] === "discord");
    return `
      <p class="when">${esc(p.when)}</p>
      <p>${esc(p.description)}</p>
      ${p.address ? `<div class="gate">
        <span class="gate__k">Address</span>
        <code class="gate__addr">${esc(p.address)}</code>
        <button type="button" class="gate__copy" data-copy="${esc(p.address)}">Copy</button>
        ${discord ? `<a class="gate__link" href="${esc(discord[1])}" rel="noopener">Join the ${esc(p.name)} Discord</a>` : ""}
        <span class="gate__live" data-live hidden></span>
      </div>` : ""}
      <ul class="tags">${p.tags.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
  }
  if (c.kind === "job") {
    const e = c.job;
    return `
      <p class="when">${esc(e.when)}</p>
      <h3 class="role">${esc(e.title)} <span>at ${esc(e.place)}</span></h3>
      <ul class="points">${e.points.map((pt) => `<li>${esc(pt)}</li>`).join("")}</ul>`;
  }
  if (c.kind === "skill") return `<ul class="cargo">${c.items.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>`;
  return "";
}

const gib = (n) => (n >= 1000 ? `${+(n / 1000).toFixed(1)} TB` : `${n} GiB`);

export function render(d) {
  const list = containers(d);
  const lead = d.about[0];
  const unstable = d.projects.find((p) => p.address);
  const email = d.contact.find((c) => c[0] === "email");

  const manifest = list.map((c) => `
    <details class="box" id="${c.id}" name="yard" data-color="${c.color}" data-code="${c.code.owner} ${c.code.serial} ${c.code.check}"
      data-label="${esc(c.label)}" data-sub="${esc(c.sub || "")}" data-marks="${esc(JSON.stringify(c.marks))}"${c.live ? " data-live-box" : ""}>
      <summary>
        <span class="box__code" aria-hidden="true">${c.code.owner} <b>${c.code.serial}</b> <i>${c.code.check}</i></span>
        <span class="box__label">${esc(c.label)}${c.sub ? ` <small>${esc(c.sub)}</small>` : ""}</span>
        <span class="box__type" aria-hidden="true">22G1</span>
      </summary>
      <div class="box__body">${body(c, d)}</div>
    </details>`).join("");

  const ends = list.map((c) => `
    <button type="button" tabindex="-1" class="end" data-for="${c.id}" data-color="${c.color}" aria-controls="${c.id}" aria-expanded="false">
      <span class="end__in" aria-hidden="true"><span>${esc(c.label)}</span></span>
      <span class="end__door end__door--l" aria-hidden="true"><span class="end__label">${esc(c.label)}</span></span>
      <span class="end__door end__door--r" aria-hidden="true"><span class="end__code">${c.code.owner}<br>${c.code.serial} ${c.code.check}</span></span>
      <span class="sr-only">Open container: ${esc(c.label)}${c.sub ? `, ${esc(c.sub)}` : ""}</span>
    </button>`).join("");

  const machines = d.servers.map((s) => `
    <tr><th scope="row">${esc(s.name)}</th><td>${s.cpu ? `${esc(s.cpu)}<br><span>${s.cores} cores</span>` : "—"}</td><td>${s.memGiB ? `${s.memGiB} GiB` : "—"}</td><td>${gib(s.diskUsedGiB)} <span>of ${gib(s.diskGiB)}</span></td></tr>`).join("");

  return `
  <a class="skip" href="#main">Skip to content</a>
  <header class="top">
    <a class="top__mark" href="#main">${esc(d.name)}</a>
    <nav class="top__nav" aria-label="Sections">
      <a href="#manifest">Manifest</a><a href="#office">Office</a><a href="#contact">Contact</a>
    </nav>
    <div class="top__ctl">
      <div class="seg" role="group" aria-label="3D yard" data-ctl="three">
        <span class="seg__k" aria-hidden="true">3D</span>
        <button type="button" data-v="on" aria-pressed="false">On</button>
        <button type="button" data-v="off" aria-pressed="false">Off</button>
      </div>
      <div class="seg" role="group" aria-label="Motion" data-ctl="motion">
        <span class="seg__k" aria-hidden="true">Motion</span>
        <button type="button" data-v="system" aria-pressed="true">System</button>
        <button type="button" data-v="on" aria-pressed="false">On</button>
        <button type="button" data-v="off" aria-pressed="false">Off</button>
      </div>
    </div>
  </header>

  <div class="layout">
    <div class="yard" id="yard" aria-hidden="true">
      <div class="yard__stage" id="stage"></div>
      <div class="ends" id="ends">${ends}</div>
      <p class="yard__hint" id="hint">Pick a container to open its doors.</p>
    </div>

    <main id="main" tabindex="-1" class="sheet">
      <section class="intro" aria-labelledby="name">
        <p class="kicker">Yard ${esc(unstable ? unstable.address : "")}</p>
        <h1 id="name" class="name" aria-label="${esc(d.name)}">${[...d.name].map((ch, i) => `<span class="l" aria-hidden="true" style="--i:${i}">${esc(ch)}</span>`).join("")}</h1>
        <p class="lead">${esc(lead)}</p>
        <dl class="facts">${d.info.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      </section>

      <section id="manifest" class="manifest" aria-labelledby="manifest-h">
        <header class="sec-h">
          <h2 id="manifest-h">Manifest</h2>
          <p>Every server on UnstableMC runs in its own container. So does this page: one thing per box.</p>
        </header>
        <div class="boxes">${manifest}</div>
      </section>

      <section id="office" class="office" aria-labelledby="office-h">
        <header class="sec-h"><h2 id="office-h">Yard office</h2><p>The hardware under the yard.</p></header>
        <table class="machines">
          <thead><tr><th scope="col">Box</th><th scope="col">CPU</th><th scope="col">Memory</th><th scope="col">Disk</th></tr></thead>
          <tbody>${machines}</tbody>
        </table>
      </section>

      <section id="contact" class="contact" aria-labelledby="contact-h">
        <h2 id="contact-h" class="sr-only">Contact</h2>
        <p class="pitch">${email ? `<a href="${esc(email[2])}">${esc(d.pitch)}</a>` : esc(d.pitch)}</p>
        <ul class="contacts">${d.contact.map(([k, v, href]) => `<li><span>${esc(cap(k))}</span>${href ? `<a href="${esc(href)}"${href.startsWith("http") ? ' rel="noopener"' : ""}>${esc(v)}</a>` : `<b>${esc(v)}</b>`}</li>`).join("")}</ul>
      </section>

      <footer class="foot">
        <p>Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</p>
      </footer>
    </main>
  </div>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>`;
}

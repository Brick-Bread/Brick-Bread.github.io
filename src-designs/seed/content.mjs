// Build-time renderer for Seed: a map plate and its gazetteer.
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function render(d, { PLACES, PLATE, gridRef, seed }) {
  const unstable = d.projects.find((p) => p.address);
  const bricksmp = d.projects.find((p) => !p.address);
  const sylant = d.experience.find((e) => e.place === "Sylant");
  const discord = unstable.links.find((l) => l[0] === "discord")[1];
  const email = d.contact.find((c) => c[0] === "email");
  const github = d.contact.find((c) => c[0] === "github");
  const dname = d.contact.find((c) => c[0] === "discord");
  const gh = (r) => `${github[2]}/${r}`;
  const pct = (v, of) => `${((v / of) * 100).toFixed(2)}%`;

  // what each place says in the gazetteer
  const text = {
    brickhill: `<p>brickSMP, my first server, ${esc(bricksmp.when.replace(" – ", " to "))}. I started it because a server I used to play on shut down, and it's where I learned to write plugins.</p>`,
    keep: `<p><a href="${gh("Brick-MapProtect")}" rel="noopener">Brick-MapProtect</a>, a Paper and Spigot plugin from July 2026. It stops players who aren't opped from breaking a map's original blocks.</p>`,
    folia: `<p>On 11 Nov 2026 I ran Folia with 200 bots, one per region. Median TPS held at 20 and the worst region took 0.97 ms a tick.</p><p>Bots, not people.</p>`,
    lively: `<p><a href="${gh("lively-npcs")}" rel="noopener">lively-npcs</a>, NPCs for Paper that look at you, wave, beckon and talk. It comes with a web editor for their animations.</p>`,
    notch: `<p><a href="${gh("WNotch")}" rel="noopener">WNotch</a>, a dynamic notch for Windows 11, in C#. The one place on this map that has nothing to do with Minecraft, apart from a plugin that shows store purchases.</p>`,
    post: `<p>Send email to <a href="${esc(email[2])}">${esc(email[1])}</a>. On Discord I'm ${esc(dname[1])}, and my code is on <a href="${esc(github[2])}" rel="noopener">${esc(github[1])}</a>.</p>`,
    sylant: `<p>Since ${esc(sylant.when.split(" – ")[0].replace("Dec", "December"))} I've done sales at Sylant, a Minecraft and VPS host. Owners tell me what they're running and I help them pick a plan.</p>`,
    unstable: `<p>UnstableMC. I'm co-owner and lead developer: I write the custom plugins and run the machine it lives on, with every game server in its own Docker container.</p>
      <p>Join at <b>${esc(unstable.address)}</b>, or on console add PlayUnstableMC as a friend. There were 1,065 people in the <a href="${esc(discord)}" rel="noopener">Discord</a> when I checked on 9 Nov 2026.</p>
      <figure><img src="img/great-sea.webp" alt="A long sand coast running into blue water, the terrain stepped in even layers" width="720" height="405" loading="lazy" decoding="async"><figcaption>The great sea on UnstableMC. Footage by ezals.</figcaption></figure>`,
  };

  const labels = PLACES.map((p) => {
    const water = p.kind === "water";
    const ridge = p.kind === "ridge";
    const angle = ridge ? (Math.atan2(p.to[1] - p.y, p.to[0] - p.x) * 180) / Math.PI : 0;
    const cx = ridge ? (p.x + p.to[0]) / 2 : p.x, cy = ridge ? (p.y + p.to[1]) / 2 : p.y;
    return `<a class="lbl lbl--${p.kind}" href="#g-${p.id}" style="left:${pct(cx, PLATE.w)};top:${pct(cy, PLATE.h)};${ridge ? `--rot:${angle.toFixed(1)}deg` : ""}">${esc(p.name)}</a>`;
  }).join("");

  const sym = PLACES.map((p) => {
    const { x, y } = p;
    switch (p.kind) {
      case "hill": return `<path d="M${x} ${y - 7}l6 10h-12z" class="s-hill"/>`;
      case "town": return `<rect x="${x - 5}" y="${y - 5}" width="10" height="10" class="s-town"/><rect x="${x + 7}" y="${y - 2}" width="6" height="6" class="s-town"/>`;
      case "post": return `<path d="M${x} ${y + 6}V${y - 8}h9l-3 3 3 3h-9" class="s-post"/>`;
      case "wood": return [[-10, -4], [-2, -9], [6, -3], [-5, 4], [3, 5], [11, 6]].map(([a, b]) => `<circle cx="${x + a}" cy="${y + b}" r="3.2" class="s-wood"/>`).join("");
      case "fort": return `<path d="M${x - 7} ${y + 6}V${y - 6}h3v3h3v-3h2v3h3v-3h3v12z" class="s-fort"/>`;
      case "field": return [[-12, -6], [-4, -6], [4, -6], [12, -6], [-8, 0], [0, 0], [8, 0], [-12, 6], [-4, 6], [4, 6], [12, 6]].map(([a, b]) => `<circle cx="${x + a}" cy="${y + b}" r="1.3" class="s-field"/>`).join("");
      default: return "";
    }
  }).join("");

  const cw = PLATE.w / PLATE.cols, rh = PLATE.h / PLATE.rows;
  const gridLines = [...Array(PLATE.cols - 1)].map((_, i) => `<path d="M${(i + 1) * cw} 0V${PLATE.h}"/>`).join("") + [...Array(PLATE.rows - 1)].map((_, i) => `<path d="M0 ${(i + 1) * rh}H${PLATE.w}"/>`).join("");
  const colsTop = [..."ABCDEFGH"].map((l) => `<span>${l}</span>`).join("");
  const rowsSide = [...Array(PLATE.rows)].map((_, i) => `<span>${i + 1}</span>`).join("");

  const entries = PLACES.map((p) => `
    <article class="entry${p.kind === "water" ? " entry--water" : ""}" id="g-${p.id}" aria-labelledby="gh-${p.id}">
      <h3 id="gh-${p.id}"><span class="entry__name">${esc(p.name)}</span> <span class="entry__ref">(${gridRef(p)})</span></h3>
      ${text[p.id]}
    </article>`).join("");

  return `
  <a class="skip" href="#gazetteer">Skip to the index</a>
  <main>
    <div class="top">
      <figure class="plate" aria-labelledby="plate-cap">
        <div class="plate__frame">
          <div class="plate__cols" aria-hidden="true">${colsTop}</div>
          <div class="plate__rows" aria-hidden="true">${rowsSide}</div>
          <div class="plate__map">
            <img class="plate__img" id="plate-img" src="plate.svg" alt="" width="${PLATE.w}" height="${PLATE.h}">
            <canvas class="plate__canvas" id="plate-canvas" aria-hidden="true"></canvas>
            <svg class="plate__over" viewBox="0 0 ${PLATE.w} ${PLATE.h}" aria-hidden="true"><g class="grid">${gridLines}</g>${sym}</svg>
            <nav class="plate__labels" aria-label="Places on the map">${labels}</nav>
          </div>
        </div>
        <figcaption id="plate-cap" class="plate__cap">
          <span>Seed <b id="seed">${esc(seed)}</b>, <span id="seed-from">from the name brick_bread.</span></span>
          <span class="plate__btns"><button type="button" id="reroll" hidden>Reroll</button><button type="button" id="back" hidden>Back to brick_bread's seed</button></span>
        </figcaption>
      </figure>
      <header class="intro">
        <h1>${esc(d.name)}</h1>
        <p>I write Minecraft plugins and look after the machines they run on, mostly for UnstableMC.</p>
        <p class="imprint">Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</p>
        <p class="imprint">The same things without a map: <a href="https://brick-bread.me">brick-bread.me</a></p>
      </header>
    </div>
    <section class="gaz" id="gazetteer" tabindex="-1" aria-labelledby="gaz-h">
      <h2 id="gaz-h">Index of places</h2>
      <div class="gaz__list">${entries}</div>
    </section>
  </main>`;
}

// Build-time renderer: turns portfolio.json into the wall's semantic HTML,
// injected into index.html by a Vite transform so the content is in the
// initial document (no blank page before JS).
import data from "../../shared/portfolio.json" with { type: "json" };

type Contact = [string, string, string?];

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Deterministic clay variation per brick, so every build lays the same wall.
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
type Tone = "red" | "buff" | "clinker" | "stone";
const clay = (tone: Tone) => {
  const r = rnd();
  const r2 = rnd();
  if (tone === "red") return `--h:${(9 + r * 7).toFixed(1)};--s:${(48 + r2 * 10).toFixed(0)}%;--l:${(33 + r * 7).toFixed(1)}%`;
  if (tone === "buff") return `--h:${(30 + r * 6).toFixed(1)};--s:${(46 + r2 * 12).toFixed(0)}%;--l:${(60 + r * 6).toFixed(1)}%`;
  if (tone === "clinker") return `--h:${(6 + r * 10).toFixed(1)};--s:${(18 + r2 * 10).toFixed(0)}%;--l:${(19 + r * 5).toFixed(1)}%`;
  return `--h:${(38 + r * 4).toFixed(1)};--s:${(22 + r2 * 8).toFixed(0)}%;--l:${(86 + r * 3).toFixed(1)}%`;
};

const brick = (tone: Tone, span: number, inner: string, cls = "", tag = "article", extra = "") =>
  `<${tag} class="brick ${tone} ${cls}" style="--span:${span};${clay(tone)}"${extra}>${inner}</${tag}>`;

// A header brick: laid end-on, carrying the course's heading.
const header = (id: string, label: string) =>
  `<div class="slot slot-header" style="--span:1"><div class="brick clinker header loose" style="${clay("clinker")}"><h2 id="${id}">${esc(label)}</h2></div></div>`;

// A soldier course: bricks stood on end, purely decorative and loose.
const soldiers = (n: number, cls: string) =>
  `<div class="course soldiers ${cls}" aria-hidden="true">${Array.from({ length: n }, () => {
    const t: Tone = rnd() < 0.14 ? "clinker" : "red";
    return `<span class="slot"><span class="brick ${t} soldier loose" style="${clay(t)}"></span></span>`;
  }).join("")}</div>`;

const d = data;
const about = d.about;
const info = d.info as [string, string][];
const contact = d.contact as Contact[];
const email = contact.find((c) => c[0] === "email");
const [unstable, ...otherProjects] = d.projects;

const tagLine = (tags: string[]) => `<p class="tags">${tags.map(esc).join("<i> / </i>")}</p>`;

const name = d.name;
const h1Letters = [...name].map((ch) => `<span class="ltr">${esc(ch)}</span>`).join("");

const fmtGiB = (g: number) => (g >= 1000 ? `${(g / 1000).toFixed(0)} TB` : `${g} GiB`);

export function render(): string {
  seed = 7;
  const c1 = `<section class="course" data-n="01" aria-label="Introduction">
  ${brick(
    "red",
    8,
    `<div class="frog"><h1 aria-label="${esc(name)}">${h1Letters}</h1></div>
     <p class="lede">${esc(about[0])}</p>`,
    "name-brick",
    "div",
  )}
  ${brick(
    "buff",
    4,
    `<dl class="spec">${info.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`,
    "info-brick",
    "div",
  )}
</section>`;

  const s1 = soldiers(36, "string-course");

  const aboutSpans = [4, 3, 4];
  const c3 = `<section class="course hl" data-n="02" id="about" aria-labelledby="h-about">
  ${header("h-about", "About")}
  ${about
    .slice(1)
    .map((p, i) => brick(i === 1 ? "clinker" : "red", aboutSpans[i] ?? 3, `<p>${esc(p)}</p>`, "text-brick", "div"))
    .join("")}
</section>`;

  const expSpans = [4, 3, 4];
  const c4 = `<section class="course hr" data-n="03" id="experience" aria-labelledby="h-exp">
  ${d.experience
    .map((e, i) =>
      brick(
        i === 0 ? "buff" : "red",
        expSpans[i] ?? 3,
        `<p class="when">${esc(e.when)}</p>
         <h3>${esc(e.title)}<span class="at"> at ${esc(e.place)}</span></h3>
         <ul>${e.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>`,
        "exp-brick",
      ),
    )
    .join("")}
  ${header("h-exp", "Experience")}
</section>`;

  const skillSpans = [2, 3, 3, 3];
  const c5 = `<section class="course hl" data-n="04" id="skills" aria-labelledby="h-skills">
  ${header("h-skills", "Skills")}
  ${(d.skills as [string, string[]][])
    .map(([k, items], i) =>
      brick(
        i === 2 ? "clinker" : "red",
        skillSpans[i] ?? 3,
        `<h3 class="chalk">${esc(k)}</h3><ul class="skill-list">${items.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>`,
        "skill-brick",
        "div",
      ),
    )
    .join("")}
</section>`;

  const discord = unstable.links?.find((l) => l[0] === "discord");
  const c6 = `<section id="projects" aria-labelledby="h-proj" class="multi"><div class="course hr thick" data-n="05">
  ${brick(
    "red",
    7,
    `<p class="when">${esc(unstable.when)}</p>
     <h3 class="big">${esc(unstable.name)}</h3>
     <p>${esc(unstable.description)}</p>
     ${tagLine(unstable.tags)}`,
    "project-brick",
  )}
  ${brick(
    "buff",
    4,
    `<p class="chalk">Server address</p>
     <p class="addr"><span class="addr-text">${esc(unstable.address ?? "").replace(/\./, ".<wbr>")}</span></p>
     <div class="actions">
       <button type="button" class="btn copy" data-copy="${esc(unstable.address ?? "")}">Copy address</button>
       ${discord ? `<a class="btn ghost" href="${esc(discord[1])}" rel="noopener">Join the Discord<span aria-hidden="true"> ↗</span></a>` : ""}
     </div>
     `,
    "addr-brick",
    "div",
  )}
  ${header("h-proj", "Projects")}
</div>`;

  const servers = d.servers as { name: string; cpu?: string; cores?: number; memGiB?: number; diskGiB: number; diskUsedGiB: number }[];
  const c7 = `<div class="course thick" data-n="06">
  ${otherProjects
    .map((p) =>
      brick(
        "clinker",
        5,
        `<p class="when">${esc(p.when)}</p><h3 class="big">${esc(p.name)}</h3><p>${esc(p.description)}</p>${tagLine(p.tags)}`,
        "project-brick",
      ),
    )
    .join("")}
  ${brick(
    "red",
    7,
    `<h3 class="chalk">Underneath ${esc(unstable.name)}</h3>
     <table class="pallet">
       <thead><tr><th scope="col">Box</th><th scope="col">CPU</th><th scope="col">Cores</th><th scope="col">RAM</th><th scope="col">Disk used</th></tr></thead>
       <tbody>${servers
         .map(
           (s) => `<tr><th scope="row">${esc(s.name)}</th><td data-k="CPU"${s.cpu ? "" : ' class="na"'}>${esc(s.cpu ?? "—")}</td><td data-k="Cores"${s.cores ? "" : ' class="na"'}>${s.cores ?? "—"}</td><td data-k="RAM"${s.memGiB ? "" : ' class="na"'}>${s.memGiB ? `${s.memGiB} GiB` : "—"}</td><td data-k="Disk"><span class="fill" style="--f:${((s.diskUsedGiB / s.diskGiB) * 100).toFixed(0)}%"></span>${fmtGiB(s.diskUsedGiB)} / ${fmtGiB(s.diskGiB)}</td></tr>`,
         )
         .join("")}</tbody>
     </table>`,
    "servers-brick",
    "div",
  )}
</div></section>`;

  const s2 = soldiers(36, "plinth");

  const c9 = `<section class="course hl foundation" data-n="07" id="contact" aria-labelledby="h-contact">
  ${header("h-contact", "Contact")}
  ${brick(
    "stone",
    6,
    `<p class="pitch">${esc(d.pitch)}</p>
     ${email ? `<a class="btn solid" href="${esc(email[2] ?? "")}">Email ${esc(email[1])}</a>` : ""}`,
    "cornerstone",
    "div",
  )}
  ${brick(
    "red",
    5,
    `<ul class="contact-list">${contact
      .map(
        ([k, v, href]) =>
          `<li><span class="k">${esc(k)}</span>${href ? `<a href="${esc(href)}"${href.startsWith("http") ? ' rel="noopener"' : ""}>${esc(v)}</a>` : `<span class="v">${esc(v)}</span><button type="button" class="mini copy" data-copy="${esc(v)}" aria-label="Copy ${esc(k)} username ${esc(v)}">copy</button>`}</li>`,
      )
      .join("")}</ul>`,
    "contact-brick",
    "div",
  )}
</section>`;

  return [c1, s1, c3, c4, c5, c6, c7, s2, c9].join("\n");
}

export const siteName = name;

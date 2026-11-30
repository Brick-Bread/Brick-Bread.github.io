(() => {
  "use strict";

  const D = window.PORTFOLIO;

  // The page ships a bright theme-color for link previews; browsers get the dark one.
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.content = "#11111b";
  const $ = (s) => document.querySelector(s);

  const screen = $("#screen");
  const out = $("#output");
  const form = $("#input-line");
  const input = $("#cmd");
  const before = $("#before");
  const cursor = $("#cursor");
  const after = $("#after");
  const tabs = document.querySelectorAll(".tabs a");

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;

  const hist = [];
  let histIndex = 0;
  let busy = false;

  /* ---------- helpers ---------- */

  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === "class") el.className = v;
      else el.setAttribute(k, v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid !== null && kid !== undefined && kid !== false) el.append(kid);
    }
    return el;
  }

  function link(href, text) {
    const props = { href };
    if (!href.startsWith("mailto:")) {
      props.target = "_blank";
      props.rel = "noopener noreferrer";
    }
    return h("a", props, text || href.replace(/^https?:\/\//, ""));
  }

  // A link that types and runs a command when clicked.
  const cmdLink = (cmd, text, cls) =>
    h("a", { href: "#" + cmd.split(" ")[0], class: cls || "cmd", "data-cmd": cmd }, text || cmd);

  const promptNode = () =>
    h("span", { class: "prompt" },
      h("span", { class: "p-user" }, "guest@brick"), ":",
      h("span", { class: "p-path" }, "~"), "$ ");

  // Sleep that can be cut short (used to skip the boot sequence).
  let skip = false;
  let wake = null;
  function sleep(ms) {
    if (skip || reduced) return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => { clearTimeout(timer); wake = null; resolve(); };
      const timer = setTimeout(done, ms);
      wake = done;
    });
  }

  const toBottom = () => { screen.scrollTop = screen.scrollHeight; };

  /* ---------- content renderers ---------- */

  // Figlet-style letters, plain ASCII so they line up in any monospace font.
  const LETTERS = [
    [" ____  ", "| __ ) ", "|  _ \\ ", "| |_) |", "|____/ "],        // B
    [" ____  ", "|  _ \\ ", "| |_) |", "|  _ < ", "|_| \\_\\"],     // R
    [" ___ ", "|_ _|", " | | ", " | | ", "|___|"],                    // I
    ["  ____ ", " / ___|", "| |    ", "| |___ ", " \\____|"],         // C
    [" _  __", "| |/ /", "| ' / ", "| . \\ ", "|_|\\_\\"],          // K
  ];
  const ART = LETTERS[0].map((_, row) => LETTERS.map((l) => l[row]).join(""));
  const ART_COLORS = ["#cba6f7", "#b4befe", "#89b4fa", "#74c7ec", "#94e2d5"];

  const SWATCHES = ["red", "peach", "yellow", "green", "teal", "blue", "mauve", "pink"];

  function banner() {
    const who = "guest@brick";
    return [
      h("div", { class: "banner" },
        h("pre", { class: "ascii", "aria-label": D.name },
          ART.map((row, i) => h("span", { style: `color:${ART_COLORS[i]}` }, row + "\n"))),
        h("div", { class: "info" },
          h("div", { class: "who" }, h("span", { class: "green" }, "guest"), "@", h("span", { class: "green" }, "brick")),
          h("div", { class: "rule" }, "-".repeat(who.length)),
          D.info.map(([k, v]) => h("div", null, h("span", { class: "k" }, k), ": " + v)),
          h("div", { class: "swatches", "aria-hidden": "true" },
            SWATCHES.map((c) => h("i", { style: `background:var(--${c})` }))))),
      h("p", null, "Welcome to my portfolio. Type ", cmdLink("help"),
        " to see what you can run, or click a tab above."),
    ];
  }

  function about() {
    return D.about.map((p) => h("p", null, p));
  }

  function projects() {
    return D.projects.map((p) =>
      h("div", { class: "project" },
        h("div", null, h("span", { class: "perm" }, "drwxr-xr-x  "), h("span", { class: "name" }, p.name + "/"),
          p.when && h("span", { class: "muted" }, "  " + p.when)),
        h("div", { class: "body" },
          h("div", { class: "desc" }, p.description),
          h("div", null, p.tags.map((t) => h("span", { class: "tag" }, t))),
          p.address && h("div", null, h("span", { class: "muted" }, "address: "), h("span", { class: "green" }, p.address)),
          h("div", { class: "links" }, (p.links || []).map(([label, url]) => link(url, label))))));
  }

  function skills() {
    return h("div", { class: "kv" },
      D.skills.map(([k, items]) => [
        h("div", { class: "k" }, k),
        h("div", { class: "v" }, items.map((s) => h("span", { class: "tag" }, s))),
      ]));
  }

  const timeline = (items) =>
    h("div", null, items.map((e) =>
      h("div", { class: "entry" },
        h("div", { class: "when" }, e.when),
        h("div", null, h("span", { class: "role" }, e.title), h("span", { class: "muted" }, " @ "), h("span", { class: "place" }, e.place)),
        h("ul", null, e.points.map((pt) => h("li", null, pt))))));

  function experience() {
    if (!D.education.length) return timeline(D.experience);
    return [
      h("div", { class: "heading" }, "experience"), timeline(D.experience),
      h("div", { class: "heading" }, "education"), timeline(D.education),
    ];
  }

  function contact() {
    return h("div", { class: "kv" },
      D.contact.map(([k, text, href]) => [
        h("div", { class: "k" }, k),
        h("div", { class: "v" }, link(href, text)),
      ]));
  }

  /* ---------- commands ---------- */

  // Files shown by `ls` and readable with `cat`.
  const FILES = {
    "about.txt": about,
    "projects/": projects,
    "skills.json": skills,
    "experience.log": experience,
    "contact.md": contact,
  };

  const CLEAR = Symbol("clear");

  const commands = {
    help: {
      desc: "list available commands",
      run: () => [
        h("div", { class: "kv" },
          Object.entries(commands)
            .filter(([, c]) => !c.hidden)
            .map(([name, c]) => [
              h("div", { class: "k" }, cmdLink(name)),
              h("div", { class: "v dim" }, c.desc),
            ])),
        h("p", { class: "muted", style: "margin-top:10px" },
          "Tab autocompletes · ↑/↓ browse history · Ctrl+L clears"),
      ],
    },
    about: { desc: "who I am", run: about },
    projects: { desc: "things I've built", run: projects },
    skills: { desc: "languages and tools I use", run: skills },
    experience: { desc: "what I've run and when", run: experience },
    contact: { desc: "how to reach me", run: contact },
    banner: { desc: "show the welcome banner", run: banner },
    ls: {
      desc: "list files",
      run: () =>
        h("div", { class: "ls" },
          Object.keys(FILES).map((f) => cmdLink("cat " + f, f, f.endsWith("/") ? "dir" : "file"))),
    },
    cat: {
      desc: "print a file, e.g. cat about.txt",
      run: (args) => {
        if (!args.length) return h("div", { class: "err" }, "cat: missing file operand");
        return args.map((arg) => {
          const key = Object.keys(FILES).find((f) => f === arg || f.replace(/\/$/, "") === arg || f.split(".")[0] === arg);
          return key ? FILES[key]() : h("div", { class: "err" }, `cat: ${arg}: No such file or directory`);
        });
      },
    },
    clear: { desc: "clear the screen", run: () => CLEAR },
    whoami: { desc: "print the current user", run: () => h("div", null, "guest") },
    history: {
      desc: "show commands you've run",
      run: () => hist.map((c, i) => h("div", null, h("span", { class: "muted" }, String(i + 1).padStart(4) + "  "), c)),
    },

    // Not listed in help.
    education: {
      hidden: true,
      run: () => D.education.length
        ? [h("div", { class: "heading" }, "education"), timeline(D.education)]
        : h("div", { class: "muted" }, "Nothing to show here."),
    },
    neofetch: { hidden: true, run: banner },
    pwd: { hidden: true, run: () => h("div", null, "/home/guest") },
    date: { hidden: true, run: () => h("div", null, new Date().toString()) },
    echo: { hidden: true, run: (args) => h("div", { class: "line" }, args.join(" ")) },
    sudo: { hidden: true, run: () => h("div", { class: "err" }, "guest is not in the sudoers file. This incident will be reported.") },
    exit: { hidden: true, run: () => h("div", { class: "muted" }, "There is no escape. Try closing the tab.") },
  };

  /* ---------- running commands ---------- */

  function execute(raw) {
    const text = raw.trim();
    const block = h("div", { class: "block" },
      h("div", { class: "line" }, promptNode(), raw));

    if (!text) {
      out.append(block);
      toBottom();
      return;
    }

    hist.push(text);
    histIndex = hist.length;

    const [name, ...args] = text.split(/\s+/);
    const cmd = commands[name.toLowerCase()];
    const result = cmd
      ? cmd.run(args)
      : [h("div", { class: "err" }, `bash: ${name}: command not found`),
         h("div", { class: "muted" }, "Type ", cmdLink("help"), " to see available commands.")];

    if (result === CLEAR) {
      out.replaceChildren();
      setActiveTab(null);
      return;
    }

    const body = h("div", { class: "out" }, result);
    [...body.children].forEach((el, i) => el.style.setProperty("--i", Math.min(i, 12)));
    block.append(body);
    out.append(block);
    setActiveTab(name.toLowerCase());

    // Long output: keep its start in view instead of jumping past it.
    if (block.offsetHeight > screen.clientHeight) screen.scrollTop = block.offsetTop - 12;
    else toBottom();
  }

  function setActiveTab(name) {
    tabs.forEach((t) => t.classList.toggle("active", t.dataset.cmd === name));
  }

  // Types a command into the prompt, then runs it.
  async function typeAndRun(cmd) {
    if (busy) return;
    busy = true;
    form.classList.add("typing");
    input.value = "";
    render();
    toBottom();
    for (const ch of cmd) {
      input.value += ch;
      render();
      await sleep(28 + Math.random() * 45);
    }
    await sleep(160);
    input.value = "";
    render();
    execute(cmd);
    form.classList.remove("typing");
    busy = false;
  }

  /* ---------- input line ---------- */

  function render() {
    const v = input.value;
    const focused = document.activeElement === input;
    const pos = focused && input.selectionStart !== null ? input.selectionStart : v.length;
    before.textContent = v.slice(0, pos);
    cursor.textContent = v[pos] || " ";
    after.textContent = v.slice(pos + 1);
    form.classList.toggle("focused", focused || busy);
  }

  function complete() {
    const v = input.value;
    const parts = v.split(/\s+/);
    const last = parts[parts.length - 1];
    const pool = parts.length === 1
      ? Object.keys(commands).filter((c) => !commands[c].hidden)
      : parts[0] === "cat" ? Object.keys(FILES) : [];
    const hits = pool.filter((c) => c.startsWith(last));
    if (!hits.length) return;

    if (hits.length === 1) {
      parts[parts.length - 1] = hits[0];
      input.value = parts.join(" ") + (parts.length === 1 && hits[0] === "cat" ? " " : "");
    } else {
      // Complete as far as the matches agree, and list them.
      let common = hits[0];
      for (const hit of hits) while (!hit.startsWith(common)) common = common.slice(0, -1);
      parts[parts.length - 1] = common;
      input.value = parts.join(" ");
      out.append(h("div", { class: "block" },
        h("div", { class: "line" }, promptNode(), v),
        h("div", { class: "ls dim" }, hits.map((x) => h("span", null, x)))));
      toBottom();
    }
    render();
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (busy) return;
    const v = input.value;
    input.value = "";
    render();
    execute(v);
  });

  input.addEventListener("keydown", (e) => {
    if (busy) { e.preventDefault(); return; }

    if (e.key === "Tab") {
      e.preventDefault();
      complete();
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      histIndex = Math.max(0, Math.min(hist.length, histIndex + (e.key === "ArrowUp" ? -1 : 1)));
      input.value = hist[histIndex] || "";
      input.setSelectionRange(input.value.length, input.value.length);
    } else if (e.ctrlKey && e.key.toLowerCase() === "l") {
      e.preventDefault();
      out.replaceChildren();
    } else if (e.ctrlKey && e.key.toLowerCase() === "c" && input.selectionStart === input.selectionEnd) {
      e.preventDefault();
      out.append(h("div", { class: "block" }, h("div", { class: "line" }, promptNode(), input.value + "^C")));
      input.value = "";
      toBottom();
    }
    requestAnimationFrame(render);
  });

  ["input", "keyup", "focus", "blur", "click"].forEach((ev) => input.addEventListener(ev, render));
  document.addEventListener("selectionchange", render);

  // Clicking anywhere in the terminal focuses the prompt, unless text is being selected.
  screen.addEventListener("click", (e) => {
    if (e.target.closest("a")) return;
    if (String(getSelection())) return;
    input.focus({ preventScroll: true });
  });

  // Tabs and in-output command links type the command for you.
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-cmd]");
    if (!a) return;
    e.preventDefault();
    if (form.hidden) return;
    history.replaceState(null, "", "#" + a.dataset.cmd.split(" ")[0]);
    if (finePointer) input.focus({ preventScroll: true });
    typeAndRun(a.dataset.cmd);
  });

  /* ---------- boot ---------- */

  async function boot() {
    const steps = [
      "Started Portfolio Kernel.",
      "Mounted /home/brick.",
      "Reached target Local File Systems.",
      "Loaded module: about.",
      "Loaded module: projects.",
      "Loaded module: skills.",
      "Loaded module: experience.",
      "Loaded module: contact.",
      "Started Network Manager.",
      "Reached target Graphical Interface.",
      "Started Guest Session.",
    ];
    const skipNow = () => { skip = true; if (wake) wake(); };
    addEventListener("keydown", skipNow);
    addEventListener("pointerdown", skipNow);

    const log = h("div", { class: "boot" });
    out.append(log);
    for (const step of steps) {
      log.append(h("div", null, "[", h("span", { class: "ok" }, "  OK  "), "] " + step));
      toBottom();
      await sleep(50 + Math.random() * 130);
    }
    log.append(h("div", null, " "), h("div", null, "brick login: guest (automatic login)"));
    await sleep(550);

    removeEventListener("keydown", skipNow);
    removeEventListener("pointerdown", skipNow);
    skip = false;
    out.replaceChildren();
  }

  async function start() {
    let seen = false;
    try { seen = sessionStorage.getItem("booted") === "1"; } catch {}
    if (!seen && !reduced) {
      await boot();
      try { sessionStorage.setItem("booted", "1"); } catch {}
    }

    out.append(h("div", { class: "block muted" },
      "Last login: " + new Date().toString().split(" ").slice(0, 5).join(" ") + " on tty1"));
    form.hidden = false;
    render();
    if (finePointer) input.focus({ preventScroll: true });

    await typeAndRun("banner");

    // Deep link: example.com/#projects opens straight to that section.
    const wanted = decodeURIComponent(location.hash.slice(1)).toLowerCase();
    if (wanted && wanted !== "banner" && commands[wanted] && wanted !== "clear") {
      await sleep(300);
      await typeAndRun(wanted);
    }
  }

  start();
})();

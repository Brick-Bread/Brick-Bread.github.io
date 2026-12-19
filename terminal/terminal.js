// The terminal is drawn by ghostty-web (Ghostty's terminal engine compiled to
// WebAssembly). There is no server behind it: this file plays the part of the
// shell, reading keystrokes and writing text and colour codes back.
import { init, Terminal, FitAddon } from "./vendor/ghostty-web.js";

const D = window.PORTFOLIO;
const $ = (s) => document.querySelector(s);

const root = document.documentElement;
const host = $("#terminal");
const tabs = document.querySelectorAll(".tabs a");
const overlay = $("#size-overlay");
const bellFlash = $("#bell");
const srLog = $("#sr-log");
const touchForm = $("#touch-input");
const themeMeta = document.querySelector('meta[name="theme-color"]');

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarse = matchMedia("(pointer: coarse)").matches;
const FONT = '"JetBrains Mono", "Fira Code", "Cascadia Code", "SF Mono", ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", "Liberation Mono", monospace';

/* ---------- colour and text helpers ---------- */

const ESC = "\x1b[";
const style = (on, off) => (s) => `${ESC}${on}m${s}${ESC}${off}m`;
const c = {
  red: style(31, 39), green: style(32, 39), yellow: style(33, 39), blue: style(34, 39),
  mauve: style(35, 39), teal: style(36, 39), sub: style(37, 39), muted: style(90, 39),
  peach: style(91, 39), lavender: style(94, 39), pink: style(95, 39), sky: style(96, 39),
  bold: style(1, 22), dim: style(2, 22), italic: style(3, 23), underline: style(4, 24),
  strike: style(9, 29), inverse: style(7, 27),
};
const strip = (s) => s.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");
const err = (s) => c.red(s);

let term;
let fit;

// Width to wrap prose to: the window, but never wider than is comfortable to read.
const textWidth = () => Math.max(20, Math.min(term.cols - 2, 76));

function wrap(text, width = textWidth(), indent = "") {
  const lines = [];
  let cur = "";
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    if (cur && cur.length + 1 + word.length > width - indent.length) { lines.push(indent + cur); cur = word; }
    else cur = cur ? cur + " " + word : word;
  }
  if (cur) lines.push(indent + cur);
  return lines;
}

/* ---------- clickable text ---------- */

// Anything printed through cmd() or url() can be clicked. The canvas has no
// links of its own, so clicks are matched against this list by their text.
const clickables = new Map();
function cmd(command, label) {
  clickables.set(label || command, { cmd: command });
  return c.green(c.underline(label || command));
}
function url(href, label) {
  const text = label || href.replace(/^(https?:\/\/|mailto:)/, "");
  clickables.set(text, { url: href });
  return c.blue(c.underline(text));
}

/* ---------- writing to the terminal ---------- */

// Everything printed is kept, so the screen can be redrawn after a theme change.
let log = [];
function out(s) {
  log.push(s);
  if (log.length > 1500) log = log.slice(-1000);
  term.write(s);
}

let skip = false;
let wake = null;
function sleep(ms) {
  if (skip || reduced || ms <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => { clearTimeout(timer); wake = null; resolve(); };
    const timer = setTimeout(done, ms);
    wake = done;
  });
}

const flat = (x) => [x].flat(Infinity).filter((l) => l !== null && l !== undefined && l !== false);

// Prints lines one after another, with a short stagger so output streams in.
async function print(lines) {
  const delay = lines.length > 40 ? 0 : 9;
  for (const line of lines) {
    out(line + "\r\n");
    await sleep(delay);
  }
  srLog.append(strip(lines.join("\n")) + "\n");
  while (srLog.childNodes.length > 40) srLog.firstChild.remove();
}

function bell() {
  bellFlash.classList.remove("ring");
  void bellFlash.offsetWidth;
  bellFlash.classList.add("ring");
}

/* ---------- content ---------- */

// Figlet-style letters, plain ASCII so they line up in any monospace font.
const LETTERS = [
  [" ____  ", "| __ ) ", "|  _ \\ ", "| |_) |", "|____/ "],        // B
  [" ____  ", "|  _ \\ ", "| |_) |", "|  _ < ", "|_| \\_\\"],     // R
  [" ___ ", "|_ _|", " | | ", " | | ", "|___|"],                    // I
  ["  ____ ", " / ___|", "| |    ", "| |___ ", " \\____|"],         // C
  [" _  __", "| |/ /", "| ' / ", "| . \\ ", "|_|\\_\\"],          // K
];
const ART = LETTERS[0].map((_, row) => LETTERS.map((l) => l[row]).join(""));
const ART_STYLES = [c.mauve, c.lavender, c.blue, c.sky, c.teal];

function banner() {
  const art = ART.map((row, i) => c.bold(ART_STYLES[i](row)));
  const info = [
    c.bold(c.green("guest")) + "@" + c.bold(c.green("brick")),
    c.muted("-----------"),
    ...D.info.map(([k, v]) => c.bold(c.mauve(k)) + ": " + v),
    "",
    [41, 101, 43, 42, 46, 44, 45, 105].map((code) => `${ESC}${code}m   ${ESC}49m`).join(""),
  ];
  const widest = Math.max(...info.map((l) => strip(l).length));
  const lines = [];
  if (term.cols >= ART[0].length + 4 + widest) {
    // Side by side, neofetch style.
    const top = Math.max(0, Math.floor((info.length - art.length) / 2));
    for (let i = 0; i < Math.max(info.length, art.length + top); i++) {
      const left = art[i - top] || " ".repeat(ART[0].length);
      lines.push(left + "    " + (info[i] || ""));
    }
  } else {
    lines.push(...art, "", ...info.filter((l) => strip(l).length <= term.cols || !l.includes("  ")).map((l) =>
      (strip(l).length > term.cols ? wrap(strip(l)).join("\r\n") : l)));
  }
  const hint = wrap("Welcome to my portfolio. Type help to see what you can run, or click a tab above.")
    .map((l) => l.replace(/\bhelp\b/, cmd("help")));
  const pitch = D.pitch
    ? wrap(D.pitch + " Type contact to reach me.").map((l) => l.replace(/\bcontact\b/, cmd("contact")))
    : [];
  return [...lines, "", ...hint, ...pitch];
}

const about = () => D.about.flatMap((p, i) => (i ? [""] : []).concat(wrap(p)));

const projectCard = (p) => [
  c.muted("drwxr-xr-x  ") + c.bold(c.blue(p.name + "/")) + (p.when ? c.muted("  " + p.when) : ""),
  wrap(p.description, textWidth(), "  "),
  wrap(p.tags.join(" \u00b7 "), textWidth(), "  ").map(c.sub),
  p.address && "  " + c.muted("address: ") + c.green(p.address),
  (p.links || []).map(([label, href]) => "  " + c.muted(label + ": ") + url(href)),
];
const projects = () => D.projects.flatMap((p, i) => (i ? [""] : []).concat(flat(projectCard(p))));

function table(rows, pad) {
  const width = pad || Math.max(...rows.map(([key]) => key.length)) + 2;
  return rows.flatMap(([key, styled, text]) => {
    const body = wrap(text, Math.max(16, textWidth() - width));
    return body.map((l, i) => (i ? " ".repeat(width) : styled + " ".repeat(width - key.length)) + l);
  });
}

const skills = () => table(D.skills.map(([k, items]) => [k, c.mauve(k), items.join(", ")]));

const timeline = (items) => items.flatMap((e, i) => [
  i ? c.muted("\u2502") : null,
  c.mauve("\u25cf ") + c.yellow(e.when),
  c.muted("\u2502 ") + c.bold(e.title) + c.muted(" @ ") + c.teal(e.place),
  ...e.points.flatMap((pt) => wrap(pt, textWidth() - 6).map((l, j) => c.muted("\u2502   " + (j ? "  " : "- ")) + c.sub(l))),
]);

function experience() {
  if (!D.education.length) return timeline(D.experience);
  return [c.bold(c.mauve("# experience")), timeline(D.experience), "", c.bold(c.mauve("# education")), timeline(D.education)];
}

const contact = () => {
  const width = Math.max(...D.contact.map(([k]) => k.length)) + 2;
  const list = D.contact.map(([k, text, href]) => c.mauve(k) + " ".repeat(width - k.length) + (href ? url(href, text) : text));
  return D.pitch ? [c.bold(c.green(D.pitch)), "", ...list] : list;
};

/* ---------- settings (theme, cursor, font size) ---------- */

const SETTINGS = {
  "theme": ["catppuccin-mocha", "catppuccin-latte", "tokyo-night", "gruvbox-dark", "dracula", "nord"],
  "cursor-style": ["block", "bar", "underline"],
  "cursor-style-blink": ["true", "false"],
  "font-size": ["11", "12", "13", "14", "15", "16", "17", "18", "20"],
};

let config = {};
try { config = JSON.parse(localStorage.getItem("term-config") || "{}"); } catch {}

const defaultFontSize = () => (innerWidth <= 640 ? "13" : "15");
const setting = (key) => config[key] || (key === "font-size" ? defaultFontSize() : SETTINGS[key][0]);
const cssVar = (name) => getComputedStyle(root).getPropertyValue("--" + name).trim();

// The terminal's 16 colours, taken from the page's theme variables.
function termTheme() {
  return {
    background: cssVar("base"), foreground: cssVar("text"),
    cursor: cssVar("text"), cursorAccent: cssVar("base"),
    selectionBackground: cssVar("surface2"), selectionForeground: cssVar("text"),
    black: cssVar("surface1"), red: cssVar("red"), green: cssVar("green"), yellow: cssVar("yellow"),
    blue: cssVar("blue"), magenta: cssVar("mauve"), cyan: cssVar("teal"), white: cssVar("subtext"),
    brightBlack: cssVar("overlay0"), brightRed: cssVar("peach"), brightGreen: cssVar("green"), brightYellow: cssVar("yellow"),
    brightBlue: cssVar("lavender"), brightMagenta: cssVar("pink"), brightCyan: cssVar("sky"), brightWhite: cssVar("text"),
  };
}

function saveConfig() {
  try { localStorage.setItem("term-config", JSON.stringify(config)); } catch {}
}

function applyPageTheme() {
  if (config.theme) root.dataset.theme = config.theme;
  else delete root.dataset.theme;
  // The page ships a bright theme-color for link previews; browsers get the window colour.
  if (themeMeta) themeMeta.content = cssVar("crust");
}

// Creates the terminal. ghostty-web can't change colours once open, so a theme
// switch builds a fresh terminal and replays what was on screen.
function mount() {
  if (term) { term.dispose(); host.replaceChildren(); }
  term = new Terminal({
    theme: termTheme(),
    fontFamily: FONT,
    fontSize: Number(setting("font-size")),
    cursorStyle: setting("cursor-style"),
    cursorBlink: setting("cursor-style-blink") === "true",
    scrollback: 5000,
  });
  fit = new FitAddon();
  term.loadAddon(fit);
  term.open(host);
  fit.fit();
  fit.observeResize();
  term.onData(onData);
  term.onBell(bell);
  term.onResize(({ cols, rows }) => { showSize(cols, rows); if (tui) tui.redraw(); });
  if (coarse) {
    // Touch screens type in the bar below instead; keep the on-screen keyboard away from the canvas.
    host.setAttribute("inputmode", "none");
    if (term.textarea) term.textarea.setAttribute("inputmode", "none");
  }
}

function setSetting(key, value) {
  if (!SETTINGS[key]) return err(`set: unknown option: ${key}`);
  if (!SETTINGS[key].includes(value)) {
    return [err(`set: invalid value for ${key}: ${value || "(none)"}`), c.muted("valid: " + SETTINGS[key].join(", "))];
  }
  config[key] = value;
  saveConfig();
  if (key === "theme") return RETHEME;
  if (key === "cursor-style") term.options.cursorStyle = value;
  if (key === "cursor-style-blink") term.options.cursorBlink = value === "true";
  if (key === "font-size") { term.options.fontSize = Number(value); fit.fit(); }
  return c.blue(key) + " = " + c.green(value);
}

function themes() {
  const now = setting("theme");
  return [
    SETTINGS.theme.map((t) => (t === now ? c.yellow("* ") : "  ") + cmd("theme " + t, t)),
    "",
    c.muted("Click one, or type theme <name>."),
  ];
}

function showConfig() {
  return [
    c.muted("# ~/.config/portfolio/config"),
    Object.keys(SETTINGS).map((k) => c.blue(k) + " = " + c.green(setting(k))),
    "",
    wrap("Change with set <option> <value>, for example set cursor-style bar. Saved in this browser; config reset restores the defaults.")
      .map((l) => c.muted(l).replace("set cursor-style bar", `${ESC}39m${cmd("set cursor-style bar")}${ESC}90m`)
        .replace("config reset", `${ESC}39m${cmd("config reset")}${ESC}90m`)),
  ];
}

// Colour and text-style test, like the one terminal emulators ship.
function colors() {
  const hex = (name) => { const v = cssVar(name).replace("#", ""); return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)); };
  const cell = ([r, g, b]) => `${ESC}48;2;${r};${g};${b}m `;
  const steps = Math.min(48, term.cols - 2);
  const ramp = (fn) => Array.from({ length: steps }, (_, i) => cell(fn(i / (steps - 1)))).join("") + `${ESC}49m`;
  const mix = (a, b) => (t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const hue = (t) => {
    const h = t * 330, f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (0.65 - 0.26 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    return [f(0), f(8), f(4)];
  };
  const row = (from) => Array.from({ length: 8 }, (_, i) => `${ESC}${from + i}m   `).join("") + `${ESC}49m`;
  return [
    c.bold(c.mauve("# ANSI colors")), row(40), row(100), "",
    c.bold(c.mauve("# true color")), ramp(hue), ramp(mix(hex("mauve"), hex("teal"))), ramp(mix(hex("base"), hex("text"))), "",
    c.bold(c.mauve("# text styles")),
    [c.bold("bold"), c.dim("dim"), c.italic("italic"), c.underline("underline"), c.strike("strike"), c.inverse(" inverse ")].join("  "),
  ];
}

/* ---------- virtual filesystem ---------- */

// A small read-only home directory, so ls, cd, cat, grep and friends behave.
// Paths are relative to ~ ("" is the home directory itself).
const hist = [];
let histIndex = 0;

const VFS = {
  "about.txt": { render: about, lines: () => D.about },
  "skills.json": { render: skills, lines: () => D.skills.map(([k, v]) => `${k}: ${v.join(", ")}`) },
  "experience.log": {
    render: experience,
    lines: () => [...D.experience, ...D.education].flatMap((e) => [`${e.when}  ${e.title} @ ${e.place}`, ...e.points]),
  },
  "contact.md": { render: contact, lines: () => D.contact.map(([k, text]) => `${k}: ${text}`) },
  ".bashrc": {
    lines: () => ["# ~/.bashrc", "export EDITOR=nvim", "alias ll='ls -la'", "alias please='sudo'", "PS1='\\u@\\h:\\w\\$ '"],
  },
  ".bash_history": { lines: () => hist.slice() },
};
D.projects.forEach((p) => {
  VFS[`projects/${p.name}.md`] = {
    render: () => flat(projectCard(p)),
    lines: () => [`# ${p.name}`, p.when, p.description, "tags: " + p.tags.join(", "), p.address && "address: " + p.address].filter(Boolean),
  };
});
const DIRS = ["", "projects"];

// Files outside the home directory that people like to peek at.
const SYSTEM_FILES = {
  "/etc/os-release": ['PRETTY_NAME="Debian GNU/Linux 13 (trixie)"', 'NAME="Debian GNU/Linux"', 'VERSION_ID="13"', "ID=debian"],
  "/etc/hostname": ["brick"],
  "/etc/passwd": ["root:x:0:0:root:/root:/bin/bash", "guest:x:1000:1000:guest:/home/guest:/bin/bash"],
  "/etc/motd": ["Welcome to brick. Type help to look around."],
};

let cwd = "";
const cwdLabel = () => (cwd ? "~/" + cwd : "~");
const fullPath = (p) => "/home/guest" + (p ? "/" + p : "");

function setCwd(path) {
  cwd = path;
  $(".title").textContent = "guest@brick: " + cwdLabel();
  document.title = "guest@brick: " + cwdLabel();
}

// Turns what was typed into a path relative to ~, or null if it leaves the home directory.
function resolvePath(arg) {
  const a = arg.replace(/^\/home\/guest(?=\/|$)/, "~");
  let parts;
  if (a === "~" || a.startsWith("~/")) parts = a.slice(2).split("/");
  else if (a.startsWith("/")) return null;
  else parts = (cwd ? cwd.split("/") : []).concat(a.split("/"));
  const stack = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") { if (!stack.length) return null; stack.pop(); }
    else stack.push(part);
  }
  return stack.join("/");
}

const parentOf = (p) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
const baseOf = (p) => p.slice(p.lastIndexOf("/") + 1);

// Finds a file or directory; forgiving about case and a missing extension.
function lookup(path) {
  const lower = path.toLowerCase();
  const dir = DIRS.find((d) => d.toLowerCase() === lower);
  if (dir !== undefined) return { dir: true, path: dir };
  const files = Object.keys(VFS);
  const file = files.find((f) => f.toLowerCase() === lower)
    || files.find((f) => !baseOf(f).startsWith(".") && f.toLowerCase().replace(/\.[^./]+$/, "") === lower);
  return file ? { dir: false, path: file } : null;
}

function listDir(path, all) {
  const dirs = DIRS.filter((d) => d && parentOf(d) === path).map((d) => ({ name: baseOf(d), path: d, dir: true }));
  const files = Object.keys(VFS).filter((f) => parentOf(f) === path).map((f) => ({ name: baseOf(f), path: f, dir: false }));
  return dirs.concat(files)
    .filter((e) => all || !e.name.startsWith("."))
    .sort((a, b) => a.name.replace(/^\./, "").localeCompare(b.name.replace(/^\./, "")));
}

const fileLines = (path) => VFS[path].lines().map(String);
const fileSize = (path) => fileLines(path).join("\n").length + 1;
const flagsOf = (args) => args.filter((a) => /^-[a-zA-Z]/.test(a)).join("").replace(/-/g, "");
const operands = (args) => args.filter((a) => !a.startsWith("-"));

// Runs fn on each named file, with the usual error messages.
function eachFile(name, args, fn) {
  const targets = operands(args);
  if (!targets.length) return err(`${name}: missing file operand`);
  return targets.map((arg) => {
    if (SYSTEM_FILES[arg]) return fn(arg, SYSTEM_FILES[arg], null);
    const path = resolvePath(arg);
    if (path === null) return err(`${name}: ${arg}: Permission denied`);
    const node = lookup(path);
    if (!node) return err(`${name}: ${arg}: No such file or directory`);
    if (node.dir) return err(`${name}: ${arg}: Is a directory`);
    return fn(arg, fileLines(node.path), node.path);
  });
}

function sliceFile(name, args, pick) {
  const at = args.indexOf("-n");
  const n = at >= 0 ? parseInt(args[at + 1], 10) || 10 : 10;
  const rest = at >= 0 ? args.filter((a, i) => i !== at && i !== at + 1) : args;
  return eachFile(name, rest, (arg, lines) => pick(lines, n));
}

const ENV = () => ({
  USER: "guest", HOME: "/home/guest", PWD: fullPath(cwd), SHELL: "/bin/bash", HOSTNAME: "brick",
  TERM: "xterm-ghostty", EDITOR: "nvim", LANG: "C.UTF-8", PATH: "/usr/local/bin:/usr/bin:/bin",
});

const clock = () => new Date().toTimeString().slice(0, 8);
function upFor() {
  const mins = Math.floor(performance.now() / 60000);
  return mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, "0")}`;
}

/* ---------- commands ---------- */

const CLEAR = Symbol("clear");
const REBOOT = Symbol("reboot");
const RETHEME = Symbol("retheme");

// Listed in help. Each returns the lines to print.
const commands = {
  help: {
    desc: "list available commands",
    run: () => [
      table(Object.entries(commands).filter(([, x]) => !x.hidden).map(([name, x]) => [name, cmd(name), x.desc]), 12),
      "",
      wrap("Tab autocompletes \u00b7 \u2191/\u2193 browse history \u00b7 Ctrl+L clears").map(c.muted),
      wrap("Everyday Linux commands answer too. Try ls -la, tree, uname -a, btop, cal, cowsay hi")
        .map((l) => ["ls -la", "tree", "uname -a", "btop", "cal", "cowsay hi"]
          .reduce((acc, x) => acc.replace(x, `${ESC}39m${cmd(x)}${ESC}90m`), c.muted(l))),
    ],
  },
  about: { desc: "who I am", run: about },
  projects: { desc: "things I've built", run: projects },
  skills: { desc: "languages and tools I use", run: skills },
  experience: { desc: "what I've run and when", run: experience },
  contact: { desc: "how to reach me", run: contact },
  banner: { desc: "show the welcome banner", run: banner },
  theme: {
    desc: "list or switch colour themes",
    run: (args) => (args.length ? setSetting("theme", args[0].toLowerCase()) : themes()),
  },
  config: {
    desc: "show terminal settings",
    run: (args) => {
      if (args[0] !== "reset") return showConfig();
      config = {};
      saveConfig();
      return RETHEME;
    },
  },
  colors: { desc: "colour and text-style test", run: colors },
  ls: { desc: "list files (-l, -a)" },
  cd: { desc: "change directory, e.g. cd projects" },
  cat: { desc: "print a file, e.g. cat about.txt" },
  clear: { desc: "clear the screen", run: () => CLEAR },
  history: {
    desc: "show commands you've run",
    run: (args) => (args[0] === "-c" ? (hist.length = 0, null) : hist.map((x, i) => c.muted(String(i + 1).padStart(4) + "  ") + x)),
  },
};

// Everyday Linux commands. Not listed in help, but they answer when typed.
const linux = {
  ls: (args) => {
    const flags = flagsOf(args);
    const all = /a/i.test(flags);
    const targets = operands(args);
    return (targets.length ? targets : ["."]).map((arg) => {
      const path = resolvePath(arg);
      if (path === null) return err(`ls: cannot open directory '${arg}': Permission denied`);
      const node = lookup(path);
      if (!node) return err(`ls: cannot access '${arg}': No such file or directory`);
      const entries = node.dir ? listDir(node.path, all) : [{ name: baseOf(node.path), path: node.path, dir: false }];
      const show = (e) => {
        clickables.set(e.dir ? e.name + "/" : e.name, { cmd: (e.dir ? "cd ~/" : "cat ~/") + e.path });
        return e.dir ? c.bold(c.blue(e.name + "/")) : e.name;
      };
      if (!flags.includes("l")) return wrap(entries.map((e) => e.name + (e.dir ? "/" : "")).join("   "), term.cols - 1)
        .map((l) => entries.reduce((acc, e) => (e.dir ? acc.replace(e.name + "/", show(e)) : (show(e), acc)), l));

      const stamp = new Date().toDateString().slice(4, 10) + " " + clock().slice(0, 5);
      // Narrow screens drop the owner and date columns so rows don't wrap.
      const row = (perm, size, label) => c.muted(term.cols < 64
        ? `${perm} ${String(size).padStart(5)} `
        : `${perm} 1 guest guest ${String(size).padStart(5)} ${stamp} `) + label;
      return [
        c.muted("total " + entries.length),
        all && node.dir && [row("drwxr-xr-x", 4096, "."), row("drwxr-xr-x", 4096, "..")],
        entries.map((e) => row(e.dir ? "drwxr-xr-x" : "-rw-r--r--", e.dir ? 4096 : fileSize(e.path), show(e))),
      ];
    });
  },

  cd: (args) => {
    const arg = operands(args)[0];
    if (!arg || arg === "~" || arg === "-") { setCwd(""); return null; }
    const path = resolvePath(arg);
    if (path === null) return err(`cd: ${arg}: Permission denied`);
    const node = lookup(path);
    if (!node) return err(`cd: ${arg}: No such file or directory`);
    if (!node.dir) return err(`cd: ${arg}: Not a directory`);
    setCwd(node.path);
    return null;
  },

  pwd: () => fullPath(cwd),
  cat: (args) => eachFile("cat", args, (arg, lines, path) => (path && VFS[path].render ? VFS[path].render() : lines)),
  head: (args) => sliceFile("head", args, (lines, n) => lines.slice(0, n)),
  tail: (args) => sliceFile("tail", args, (lines, n) => lines.slice(-n)),

  wc: (args) => eachFile("wc", args, (arg, lines) => {
    const text = lines.join("\n");
    return `${String(lines.length).padStart(4)} ${String(text.split(/\s+/).filter(Boolean).length).padStart(5)} ${String(text.length + 1).padStart(6)} ${arg}`;
  }),

  file: (args) => {
    const targets = operands(args);
    if (!targets.length) return err("file: missing file operand");
    return targets.map((arg) => {
      const path = resolvePath(arg);
      const node = path === null ? null : lookup(path);
      if (!node) return `${arg}: cannot open (No such file or directory)`;
      if (node.dir) return `${arg}: directory`;
      return `${arg}: ${node.path.endsWith(".json") ? "JSON text data" : "ASCII text"}`;
    });
  },

  grep: (args) => {
    const flags = flagsOf(args);
    const [pattern, ...files] = operands(args);
    if (!pattern) return err("usage: grep [-i] PATTERN [FILE...]");
    const paths = files.length
      ? files.map((f) => { const p = resolvePath(f); const n = p === null ? null : lookup(p); return n && !n.dir ? n.path : null; }).filter(Boolean)
      : Object.keys(VFS).filter((f) => !baseOf(f).startsWith("."));
    const fold = (s) => (flags.includes("i") ? s.toLowerCase() : s);
    const hits = [];
    for (const path of paths) {
      for (const text of fileLines(path)) {
        const at = fold(text).indexOf(fold(pattern));
        if (at < 0) continue;
        hits.push((paths.length > 1 ? c.mauve(path) + c.muted(":") : "")
          + text.slice(0, at) + c.bold(c.red(text.slice(at, at + pattern.length))) + text.slice(at + pattern.length));
      }
    }
    return hits;
  },

  find: (args) => {
    const nameAt = args.indexOf("-name");
    const glob = nameAt >= 0 ? args[nameAt + 1] || "*" : null;
    const test = glob && new RegExp("^" + glob.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$");
    const all = DIRS.filter(Boolean).concat(Object.keys(VFS)).sort();
    return [!glob && ".", all.filter((p) => !test || test.test(baseOf(p))).map((p) => "./" + p)];
  },

  tree: () => {
    const rows = [c.bold(c.blue("."))];
    let files = 0, dirs = 0;
    const walk = (path, indent) => {
      const entries = listDir(path, false);
      entries.forEach((e, i) => {
        const last = i === entries.length - 1;
        rows.push(c.muted(indent + (last ? "\u2514\u2500\u2500 " : "\u251c\u2500\u2500 ")) + (e.dir ? c.bold(c.blue(e.name)) : e.name));
        if (e.dir) { dirs++; walk(e.path, indent + (last ? "    " : "\u2502   ")); } else files++;
      });
    };
    walk(cwd, "");
    return [rows, "", c.muted(`${dirs} directories, ${files} files`)];
  },

  du: () => [listDir(cwd, false).map((e) => `${e.dir ? "8.0K" : "4.0K"}    ./${e.name}`), "28K     ."],

  echo: (args) => {
    const env = ENV();
    return args.join(" ").replace(/\$\{?(\w+)\}?/g, (m, key) => (key in env ? env[key] : ""));
  },
  env: () => Object.entries(ENV()).map(([k, v]) => `${k}=${v}`),
  which: (args) => operands(args).map((x) => (commands[x] ? "/usr/bin/" + x : err(`which: no ${x} in (/usr/local/bin:/usr/bin:/bin)`))),
  man: (args) => {
    const topic = operands(args)[0];
    if (!topic) return "What manual page do you want?";
    const entry = commands[topic];
    if (!entry || !entry.desc) return err(`No manual entry for ${topic}`);
    return [c.bold("NAME"), `       ${topic} - ${entry.desc}`, "", c.bold("SEE ALSO"), "       help"];
  },
  whoami: () => "guest",
  date: () => new Date().toString(),

  uname: (args) => {
    const flags = flagsOf(args);
    if (flags.includes("a")) return "Linux brick 6.12.0-portfolio #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux";
    if (flags.includes("r")) return "6.12.0-portfolio";
    if (flags.includes("n")) return "brick";
    if (flags.includes("m")) return "x86_64";
    return "Linux";
  },
  lsb_release: () => ["Distributor ID: Debian", "Description:    Debian GNU/Linux 13 (trixie)", "Release:        13", "Codename:       trixie"],
  uptime: () => ` ${clock()} up ${upFor()},  1 user,  load average: 0.08, 0.03, 0.01`,
  who: () => `guest    tty1         ${new Date().toISOString().slice(0, 10)} ${clock().slice(0, 5)}`,
  last: () => [`guest    tty1         ${new Date().toDateString().slice(0, 10)} ${clock().slice(0, 5)}   still logged in`, "", c.muted("wtmp begins today")],
  ps: () => ["    PID TTY          TIME CMD", "     42 tty1     00:00:00 bash", "   1337 tty1     00:00:00 ps"],
  top: () => [
    `top - ${clock()} up ${upFor()},  1 user,  load average: 0.08, 0.03, 0.01`,
    "Tasks:   4 total,   1 running,   3 sleeping,   0 stopped,   0 zombie",
    "%Cpu(s):  1.2 us,  0.4 sy,  0.0 ni, 98.4 id",
    "",
    c.inverse("    PID USER      PR  NI  %CPU  %MEM COMMAND           "),
    "   1337 guest     20   0   1.3   0.1 top",
    "     42 guest     20   0   0.3   0.1 bash",
    "      7 root      20   0   0.0   0.0 portfolio.service",
    "      1 root      20   0   0.0   0.0 init",
    "",
    c.muted("A still snapshot: nothing is really running here."),
  ],
  free: () => [
    "               total        used        free      shared  buff/cache   available",
    "Mem:            62Gi       0.1Gi        61Gi       0.0Gi       0.2Gi        61Gi",
    "Swap:             0B          0B          0B",
  ],
  df: () => [
    "Filesystem      Size  Used Avail Use% Mounted on",
    "browserfs        28K   28K     0 100% /home/guest",
    "tmpfs           1.0M     0  1.0M   0% /tmp",
  ],
  lscpu: () => {
    const best = [...(D.servers || [])].filter((x) => x.cpu).sort((a, b) => b.cores - a.cores)[0];
    return ["Architecture:   x86_64", `CPU(s):         ${best ? best.cores : 16}`, best && `Model name:     ${best.cpu}`, "Byte Order:     Little Endian"];
  },
  ip: () => ["1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN", "    inet 127.0.0.1/8 scope host lo"],
  ping: (args) => {
    const target = operands(args)[0];
    if (!target) return err("ping: usage error: Destination address required");
    if (!["localhost", "127.0.0.1", "brick"].includes(target)) return err(`ping: ${target}: Temporary failure in name resolution`);
    return [
      `PING ${target} (127.0.0.1) 56(84) bytes of data.`,
      [1, 2, 3, 4].map((i) => `64 bytes from ${target} (127.0.0.1): icmp_seq=${i} ttl=64 time=0.0${1 + Math.floor(Math.random() * 8)} ms`),
      "",
      `--- ${target} ping statistics ---`,
      "4 packets transmitted, 4 received, 0% packet loss",
    ];
  },
  systemctl: (args) => (args[0] === "status" || !args.length
    ? [c.green("\u25cf") + " portfolio.service - Terminal portfolio",
       "     Loaded: loaded (/etc/systemd/system/portfolio.service; enabled)",
       "     Active: " + c.bold(c.green("active (running)")) + " since page load; " + upFor() + " ago"]
    : err("systemctl: Permission denied (are you root?)")),

  cal: () => {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const title = now.toLocaleString("en", { month: "long" }) + " " + now.getFullYear();
    const cells = Array(first.getDay()).fill("  ").concat(Array.from({ length: days }, (_, i) => String(i + 1).padStart(2)));
    const rows = [];
    for (let i = 0; i < cells.length; i += 7) {
      rows.push(cells.slice(i, i + 7).map((x) => (Number(x) === now.getDate() ? c.inverse(x) : x)).join(" "));
    }
    return [" ".repeat(Math.max(0, Math.floor((20 - title.length) / 2))) + c.bold(title), c.muted("Su Mo Tu We Th Fr Sa"), rows];
  },
  seq: (args) => {
    const nums = operands(args).map(Number);
    if (!nums.length || nums.some(isNaN)) return err("seq: missing or invalid operand");
    const [from, to] = nums.length > 1 ? nums : [1, nums[0]];
    return Array.from({ length: Math.min(200, Math.max(0, Math.floor(to - from) + 1)) }, (_, i) => String(from + i));
  },
  yes: (args) => Array(8).fill(args.join(" ") || "y").concat("^C"),

  open: (args) => {
    const targets = {};
    D.contact.forEach(([k, , href]) => { if (href) targets[k] = href; });
    D.projects.forEach((p) => (p.links || []).forEach(([label, href]) => { targets[label] = href; }));
    const want = (operands(args)[0] || "").toLowerCase();
    if (!targets[want]) return "usage: open <" + Object.keys(targets).join("|") + ">";
    window.open(targets[want], "_blank", "noopener");
    return c.muted(`Opening ${want}...`);
  },

  btop: () => BTOP,
  reboot: () => REBOOT,
  reset: () => CLEAR,
  exit: () => c.muted("There is no escape. Try closing the tab."),
  education: () => (D.education.length ? [c.bold(c.mauve("# education")), timeline(D.education)] : c.muted("Nothing to show here.")),
  set: (args) => (args.length ? setSetting(args[0].toLowerCase(), (args[1] || "").toLowerCase()) : showConfig()),
  neofetch: () => banner(),

  // A few for fun.
  cowsay: (args) => {
    const text = (args.join(" ") || "moo").slice(0, Math.max(4, term.cols - 6));
    return [
      " " + "_".repeat(text.length + 2), `< ${text} >`, " " + "-".repeat(text.length + 2),
      "        \\   ^__^", "         \\  (oo)\\_______", "            (__)\\       )\\/\\", "                ||----w |", "                ||     ||",
    ];
  },
  fortune: () => {
    const sayings = [
      "The server is not down. It is resting.",
      "It works on my machine. So we shipped my machine.",
      "rm -rf is not a backup strategy.",
      "There is no cloud, only someone else's computer.",
      "A plugin a day keeps the players at play.",
    ];
    return sayings[Math.floor(Math.random() * sayings.length)];
  },
  sl: () => "You meant ls. No train today.",
  minecraft: () => {
    const p = D.projects.find((x) => x.address);
    return p ? `${p.name}: join at ${c.green(p.address)}` : err("minecraft: no server configured");
  },
  hello: () => "Hello! Type " + cmd("help") + " to look around.",
};

// Short descriptions, used by man.
const LINUX_DESC = {
  pwd: "print working directory", head: "first lines of a file", tail: "last lines of a file",
  wc: "count lines, words and bytes", file: "determine file type", grep: "search for text in files (-i)",
  find: "list files (-name PATTERN)", tree: "show files as a tree", du: "disk usage", echo: "print text and $VARIABLES",
  env: "show environment variables", which: "locate a command", man: "show a command's manual", whoami: "print the current user",
  date: "print the date and time", uname: "system information (-a)", lsb_release: "distribution information",
  uptime: "how long the page has been open", who: "who is logged in", last: "recent logins", ps: "list processes",
  top: "process monitor", free: "memory usage", df: "disk space", lscpu: "CPU information", ip: "network interfaces",
  ping: "ping a host", systemctl: "service status", cal: "show a calendar", seq: "print a sequence of numbers",
  yes: "repeat a string", btop: "live system monitor: real hardware, simulated load", open: "open one of my links", reboot: "replay the boot sequence", cowsay: "a cow says things",
  fortune: "a random saying", set: "change a terminal setting",
};

Object.entries(linux).forEach(([name, run]) => {
  if (commands[name]) commands[name].run = run;
  else commands[name] = { hidden: true, desc: LINUX_DESC[name], run };
});

// The same command under other names.
const ALIASES = {
  ll: "ls -la", la: "ls -a", dir: "ls", less: "cat", more: "cat", bat: "cat", printenv: "env", export: "env",
  whereis: "which", type: "which", htop: "btop", bpytop: "btop", ifconfig: "ip", hostnamectl: "uname -a",
  fastfetch: "banner", screenfetch: "banner", cls: "clear", w: "who", "xdg-open": "open", mc: "minecraft",
  hi: "hello", hey: "hello", info: "man", logout: "exit", quit: "exit",
};

// One-line answers.
const FIXED = {
  hostname: "brick", arch: "x86_64", nproc: "16", tty: "/dev/tty1", groups: "guest", users: "guest", logname: "guest",
  id: "uid=1000(guest) gid=1000(guest) groups=1000(guest)",
  bash: "You're already in a shell.", sh: "You're already in a shell.", zsh: "bash is all you get here.", fish: "bash is all you get here.",
  vim: "You'd never find the way out. (It's :q!)", vi: "You'd never find the way out. (It's :q!)",
  nvim: "You'd never find the way out. (It's :q!)", nano: "Nothing to edit: this filesystem is read-only.",
  emacs: "A fine operating system. This isn't the machine for it.", code: "No display found. This is a terminal, after all.",
  poweroff: "poweroff: Permission denied. reboot works, though.", shutdown: "shutdown: Permission denied. reboot works, though.",
  halt: "halt: Permission denied. reboot works, though.", su: "su: Authentication failure",
  passwd: "passwd: Authentication token manipulation error", alias: "alias ll='ls -la'\nalias please='sudo'",
  cmatrix: "Wake up, guest... no rain here. Try colors.",
  true: "", false: "", sleep: "", source: "", unset: "", wait: "",
};

// Whole groups that fail the same way.
const GROUPS = [
  [["touch", "mkdir", "rmdir", "rm", "cp", "mv", "ln", "chmod", "chown", "dd", "tee", "truncate", "tar", "zip", "unzip"],
    (name, args) => `${name}: cannot modify '${operands(args)[0] || "."}': Read-only file system`],
  [["apt", "apt-get", "dpkg", "pacman", "dnf", "yum", "zypper", "apk", "snap", "flatpak", "brew", "journalctl", "dmesg",
    "mount", "umount", "useradd", "userdel", "usermod", "visudo", "iptables", "ufw", "crontab", "kill", "killall", "pkill", "service", "chroot", "fdisk", "lsblk"],
    (name) => `${name}: Permission denied (are you root?)`],
  [["curl", "wget", "ssh", "scp", "sftp", "ftp", "telnet", "nc", "netcat", "nmap", "dig", "nslookup", "host", "traceroute", "whois", "rsync"],
    (name) => `${name}: Network is unreachable (this shell runs entirely in your browser)`],
  [["git", "docker", "kubectl", "python", "python3", "pip", "pip3", "node", "npm", "npx", "yarn", "pnpm", "bun", "deno", "java", "javac",
    "gradle", "mvn", "gcc", "g++", "clang", "make", "cmake", "cargo", "rustc", "go", "ruby", "php", "perl", "lua", "tmux", "screen", "awk", "sed", "jq", "xargs"],
    (name) => `bash: ${name}: not installed in this sandbox`],
];

Object.entries(ALIASES).forEach(([name, target]) => {
  const [real, ...preset] = target.split(" ");
  commands[name] = { hidden: true, desc: commands[real].desc, run: (args) => commands[real].run(preset.concat(args)) };
});
Object.entries(FIXED).forEach(([name, text]) => {
  commands[name] = { hidden: true, run: () => (text ? text.split("\n") : null) };
});
GROUPS.forEach(([names, message]) => names.forEach((name) => {
  commands[name] = { hidden: true, run: (args) => err(message(name, args)) };
}));

commands.rm.run = (args) => {
  const target = operands(args)[0] || "";
  if (/^\/\*?$/.test(target) && /r/i.test(flagsOf(args))) {
    return args.includes("--no-preserve-root")
      ? err("rm: cannot remove '/': Read-only file system. Nice try.")
      : [err("rm: it is dangerous to operate recursively on '/'"), err("rm: use --no-preserve-root to override this failsafe")];
  }
  return err(`rm: cannot remove '${target || "."}': Read-only file system`);
};
commands.git.run = () => "git isn't installed in this sandbox. My code is at " + url("https://github.com/Brick-Bread") + ".";

const hasCommand = (name) => Object.prototype.hasOwnProperty.call(commands, name);

/* ---------- running commands ---------- */

const tokenize = (text) => {
  const tokens = [];
  text.replace(/"([^"]*)"|'([^']*)'|(\S+)/g, (m, a, b, x) => { tokens.push(a !== undefined ? a : b !== undefined ? b : x); });
  return tokens;
};

// Edit distance, for "did you mean" on typos.
function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length];
}

function notFound(name) {
  bell();
  const guess = name.length > 2 && Object.keys(commands)
    .map((x) => [distance(name.toLowerCase(), x), x])
    .filter(([d]) => d <= (name.length > 4 ? 2 : 1))
    .sort((a, b) => a[0] - b[0])[0];
  return [
    err(`bash: ${name}: command not found`),
    guess ? c.muted("Did you mean ") + cmd(guess[1]) + c.muted("?") : c.muted("Type ") + cmd("help") + c.muted(" to see available commands."),
  ];
}

// Runs a single command and returns what it printed.
function runOne(text) {
  if (/^:\s*\(\s*\)\s*\{/.test(text)) return { name: "", result: err("bash: fork: retry: Resource temporarily unavailable. Nice try.") };
  if (text.includes("|")) return { name: "", result: err("bash: pipes aren't supported in this sandbox") };
  const redirect = text.match(/\s>>?\s*(\S+)/);
  if (redirect) return { name: "", result: err(`bash: ${redirect[1]}: Read-only file system`) };

  let [name, ...args] = tokenize(text);
  if (["sudo", "please", "doas"].includes(name)) {
    return { name, result: err("guest is not in the sudoers file. This incident will be reported.") };
  }
  // The tabs read "./about", so let that work when typed too.
  if (name.startsWith("./") && hasCommand(name.slice(2).toLowerCase())) name = name.slice(2);
  const entry = hasCommand(name) ? commands[name] : hasCommand(name.toLowerCase()) ? commands[name.toLowerCase()] : null;
  return { name: name.toLowerCase(), result: entry ? entry.run(args) : notFound(name) };
}

/* ---------- the prompt and line editor ---------- */

let buf = "";
let pos = 0;
let busy = true;

const promptText = () => `guest@brick:${cwdLabel()}$ `;
const prompt = () => c.bold(c.green("guest@brick")) + ":" + c.bold(c.blue(cwdLabel())) + "$ ";
const maxInput = () => Math.max(8, term.cols - promptText().length - 1);

// Redraws the input line in place.
function redraw() {
  const back = buf.length - pos;
  term.write(`\r${prompt()}${buf}${ESC}K` + (back ? `${ESC}${back}D` : ""));
}

function setActiveTab(name) {
  tabs.forEach((t) => t.classList.toggle("active", t.dataset.cmd === name));
}

function clearScreen() {
  log = [];
  term.write(`${ESC}2J${ESC}3J${ESC}H`);
  term.clear();
  term.write(`${ESC}2J${ESC}H`);
}

// Rebuilds the terminal in the current theme and puts the screen back.
function retheme() {
  applyPageTheme();
  mount();
  term.write(log.join(""));
}

async function execute(raw) {
  busy = true;
  const text = raw.trim();
  log.push(prompt() + raw);
  out("\r\n");

  if (text) {
    hist.push(text);
    histIndex = hist.length;

    // "a && b" and "a; b" run one after the other (the fork bomb is left whole).
    const parts = /^:\s*\(/.test(text) ? [text] : text.split(/\s*(?:&&|;)\s*/).filter(Boolean);
    const lines = [];
    let last = "";
    for (const part of parts) {
      const { name, result } = runOne(part);
      if (result === CLEAR) { clearScreen(); setActiveTab(null); lines.length = 0; last = ""; continue; }
      if (result === REBOOT) { reboot(); return; }
      if (result === BTOP) { startBtop(); return; }
      if (result === RETHEME) {
        retheme();
        if (lines.length) lines.push("");
        lines.push(...flat(name === "config" ? showConfig() : c.blue("theme") + " = " + c.green(setting("theme"))));
        continue;
      }
      const printed = flat(result).flatMap((l) => String(l).split("\n"));
      if (printed.length && lines.length) lines.push("");
      lines.push(...printed);
      last = name;
    }
    if (lines.length) {
      term.write(`${ESC}?25l`);
      await print(lines);
      out("\r\n");
      term.write(`${ESC}?25h`);
    }
    if (last) setActiveTab(last);
  }

  buf = "";
  pos = 0;
  busy = false;
  redraw();
}

// Types a command into the prompt, then runs it.
async function typeAndRun(command) {
  if (tui) tui.stop();
  if (busy) return;
  busy = true;
  buf = "";
  pos = 0;
  redraw();
  term.scrollToBottom();
  for (const ch of command) {
    buf += ch;
    pos = buf.length;
    redraw();
    await sleep(26 + Math.random() * 40);
  }
  await sleep(140);
  await execute(command);
}

function complete() {
  const parts = buf.slice(0, pos).split(/\s+/);
  const last = parts[parts.length - 1];
  let pool = [];
  if (parts.length === 1) {
    // With nothing typed, only suggest the main commands.
    pool = Object.keys(commands).filter((x) => (last ? true : !commands[x].hidden));
  } else if (parts[0] === "theme" && parts.length === 2) pool = SETTINGS.theme;
  else if (parts[0] === "config" && parts.length === 2) pool = ["reset"];
  else if (parts[0] === "set" && parts.length === 2) pool = Object.keys(SETTINGS);
  else if (parts[0] === "set" && parts.length === 3) pool = SETTINGS[parts[1]] || [];
  else if (["man", "which"].includes(parts[0])) pool = Object.keys(commands);
  else {
    // File names, relative to whatever directory has been typed so far.
    const cut = last.lastIndexOf("/") + 1;
    const base = resolvePath(last.slice(0, cut) || ".");
    const node = base === null ? null : lookup(base);
    if (node && node.dir) {
      pool = listDir(node.path, last.slice(cut).startsWith("."))
        .filter((e) => parts[0] !== "cd" || e.dir)
        .map((e) => last.slice(0, cut) + e.name + (e.dir ? "/" : ""));
    }
  }
  const hits = pool.filter((x) => x.startsWith(last));
  if (!hits.length) { bell(); return; }

  let common = hits[0];
  for (const hit of hits) while (!hit.startsWith(common)) common = common.slice(0, -1);
  const done = hits.length === 1 && !common.endsWith("/") ? common + " " : common;
  const rest = buf.slice(pos);
  buf = (buf.slice(0, pos - last.length) + done + rest).slice(0, maxInput());
  pos = Math.min(buf.length, pos - last.length + done.length);

  if (hits.length > 1 && common === last) {
    // Nothing more to fill in: list the choices, as bash does on a second Tab.
    log.push(prompt() + buf);
    out("\r\n" + wrap(hits.join("   "), term.cols - 1).join("\r\n") + "\r\n");
  }
  redraw();
}

function insert(text) {
  const clean = text.replace(/[\x00-\x1f\x7f]/g, "");
  const room = maxInput() - buf.length;
  if (!clean || room <= 0) { if (clean) bell(); return; }
  buf = buf.slice(0, pos) + clean.slice(0, room) + buf.slice(pos);
  pos += Math.min(clean.length, room);
  redraw();
}

// Every keystroke arrives here as the bytes a real terminal would send.
function onData(data) {
  if (tui) { if (["q", "Q", "\x1b", "\x03"].includes(data)) tui.stop(); return; }
  if (busy) { if (skippable) { skip = true; if (wake) wake(); } return; }
  term.scrollToBottom();

  switch (data) {
    case "\r": case "\n": { const line = buf; execute(line); return; }
    case "\x7f": case "\b": if (pos) { buf = buf.slice(0, pos - 1) + buf.slice(pos); pos--; } break;
    case `${ESC}3~`: buf = buf.slice(0, pos) + buf.slice(pos + 1); break;
    case "\t": complete(); return;
    case "\x03": log.push(prompt() + buf + "^C"); term.write("^C"); out("\r\n"); buf = ""; pos = 0; break;
    case "\x0c": clearScreen(); break;
    case "\x01": case `${ESC}H`: case "\x1bOH": case `${ESC}1~`: pos = 0; break;
    case "\x05": case `${ESC}F`: case "\x1bOF": case `${ESC}4~`: pos = buf.length; break;
    case "\x15": buf = buf.slice(pos); pos = 0; break;
    case "\x0b": buf = buf.slice(0, pos); break;
    case "\x17": { const left = buf.slice(0, pos).replace(/\S+\s*$/, ""); buf = left + buf.slice(pos); pos = left.length; break; }
    case `${ESC}D`: case "\x1bOD": if (pos) pos--; break;
    case `${ESC}C`: case "\x1bOC": if (pos < buf.length) pos++; break;
    case `${ESC}A`: case "\x1bOA": case `${ESC}B`: case "\x1bOB": {
      const up = data.endsWith("A");
      histIndex = Math.max(0, Math.min(hist.length, histIndex + (up ? -1 : 1)));
      buf = (hist[histIndex] || "").slice(0, maxInput());
      pos = buf.length;
      break;
    }
    default:
      if (data.startsWith("\x1b")) return;
      // Typed characters, or pasted text (first line only, never run automatically).
      insert(data.split(/[\r\n]/)[0]);
      return;
  }
  redraw();
}

/* ---------- btop ---------- */

// A full-screen system monitor in the style of btop. The hardware (cores, memory,
// disks) is real: every server in data.js added together. A browser can't read
// live load, so the activity on top of it is simulated.
const BTOP = Symbol("btop");
let tui = null;

function startBtop() {
  const hex = (name) => { const v = cssVar(name).replace("#", ""); return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)); };
  const stops = [hex("green"), hex("yellow"), hex("red")];
  const fg = ([r, g, b]) => `${ESC}38;2;${r};${g};${b}m`;
  const OFF = `${ESC}0m`;
  const frame = fg(hex("surface2"));
  const faint = fg(hex("surface1"));
  const label = fg(hex("subtext"));
  const title = `${ESC}1m` + fg(hex("text"));
  const accent = fg(hex("mauve"));
  const at = (x, y) => `${ESC}${y + 1};${x + 1}H`;
  // Green to yellow to red, as load rises.
  const heat = (t) => {
    const p = Math.max(0, Math.min(1, t));
    const [a, b, u] = p < 0.5 ? [stops[0], stops[1], p * 2] : [stops[1], stops[2], (p - 0.5) * 2];
    return fg(a.map((v, i) => Math.round(v + (b[i] - v) * u)));
  };

  const servers = D.servers && D.servers.length ? D.servers : [{ name: "server", cores: 16, memGiB: 62, diskGiB: 400, diskUsedGiB: 200 }];
  const hostColors = ["mauve", "sky", "peach", "pink", "teal", "lavender"].map((name) => fg(hex(name)));
  const cores = servers.flatMap((server, host) => Array.from({ length: server.cores || 0 }, () =>
    ({ host, v: 3 + Math.random() * 10, base: 3 + Math.random() * 12, target: 5 })));
  const memTotal = servers.reduce((sum, x) => sum + (x.memGiB || 0), 0);
  // Disk sizes: gigabytes up to 1000, then terabytes.
  const size = (gb) => (gb >= 1000 ? (gb / 1000).toFixed(1).replace(/\.0$/, "") + "T" : Math.round(gb) + "G");
  const diskTotal = servers.reduce((sum, x) => sum + (x.diskGiB || 0), 0);
  const diskUsed = servers.reduce((sum, x) => sum + (x.diskUsedGiB || 0), 0);
  const history = [];
  const mem = { total: memTotal, used: memTotal * 0.3, cached: memTotal * 0.48 };
  const procs = [
    [2044, "java (paper)", "pterodactyl", 14, 8200], [2101, "java (paper)", "pterodactyl", 6, 6400],
    [2001, "java (velocity)", "pterodactyl", 1.5, 1100], [2188, "java (lobby)", "pterodactyl", 2, 512],
    [911, "mariadbd", "mysql", 0.8, 412], [412, "dockerd", "root", 0.4, 96], [655, "wings", "root", 0.6, 48],
    [803, "nginx", "www-data", 0.1, 22], [1203, "tailscaled", "root", 0.1, 38], [4242, "btop", "guest", 1.2, 6],
    [7, "portfolio.service", "root", 0.2, 18], [42, "bash", "guest", 0, 4], [1, "systemd", "root", 0, 12],
  ].map(([pid, name, user, base, mb]) => ({ pid, name, user, base, mb, cpu: base }));

  function tick() {
    for (const core of cores) {
      if (Math.random() < 0.15) core.target = Math.random() < 0.08 ? 55 + Math.random() * 45 : core.base * (0.3 + Math.random() * 1.8);
      core.v = Math.max(0, Math.min(100, core.v + (core.target - core.v) * 0.45 + (Math.random() - 0.5) * 4));
    }
    history.push(cores.reduce((sum, x) => sum + x.v, 0) / cores.length);
    if (history.length > 400) history.shift();
    mem.used = Math.max(mem.total * 0.26, Math.min(mem.total * 0.38, mem.used + (Math.random() - 0.5) * 0.4));
    for (const p of procs) p.cpu = Math.max(0, p.base * (0.5 + Math.random()) + (Math.random() < 0.05 ? p.base * 2 : 0));
  }

  const meter = (pct, width) => {
    const filled = Math.round((pct / 100) * width);
    let s = "";
    for (let i = 0; i < width; i++) s += (i < filled ? heat(i / Math.max(1, width - 1)) : faint) + "\u25a0";
    return s + OFF;
  };

  function box(x, y, w, h, name, right) {
    let s = at(x, y) + frame + "\u256d\u2500" + OFF + title + " " + name + " " + OFF + frame;
    const used = name.length + 4 + (right ? right.length + 3 : 0);
    s += "\u2500".repeat(Math.max(0, w - used - 1)) + (right ? OFF + label + " " + right + " " + OFF + frame + "\u2500" : "") + "\u256e";
    for (let i = 1; i < h - 1; i++) s += at(x, y + i) + "\u2502" + at(x + w - 1, y + i) + "\u2502";
    return s + at(x, y + h - 1) + "\u2570" + "\u2500".repeat(w - 2) + "\u256f" + OFF;
  }

  function draw() {
    const W = term.cols, H = term.rows;
    let s = `${ESC}H${ESC}2J`;
    const quitHint = coarse ? "tap to quit" : "q or esc to quit";
    if (W < 38 || H < 14) {
      term.write(s + at(0, 0) + "btop needs a bigger window." + at(0, 1) + label + quitHint + OFF);
      return;
    }

    const wide = W >= 84;
    const total = history[history.length - 1] || 0;

    // CPU: a history graph, with one meter per core beside it when there is room.
    const cpuH = Math.max(7, Math.min(Math.floor(H * 0.42), 14));
    s += box(0, 0, W, cpuH, "cpu", (wide ? `${servers.length} servers  ${cores.length} cores  ` : "") + `${String(Math.round(total)).padStart(2)}%  ${clock()}`);
    // The CPU model, as btop prints it: the strongest one when there are several servers.
    const best = [...servers].filter((x) => x.cpu).sort((a, b) => b.cores - a.cores)[0];
    if (best && W >= 44) s += at(7, 0) + accent + " " + best.cpu + " " + OFF;
    const innerH = cpuH - 2;
    const perCol = 21;
    const coreCols = wide ? Math.max(1, Math.min(Math.ceil(cores.length / innerH), Math.floor((W * 0.6) / perCol))) : 0;
    const panelW = coreCols * perCol;
    const graphW = W - 2 - panelW - (panelW ? 1 : 0);
    const graphH = wide ? innerH : innerH - 1;
    const values = history.slice(-graphW);
    for (let row = 0; row < graphH; row++) {
      const fromBottom = graphH - 1 - row;
      let line = heat(fromBottom / Math.max(1, graphH - 1));
      for (let i = 0; i < graphW; i++) {
        const v = values[i - (graphW - values.length)];
        const eighths = v === undefined ? 0 : Math.round((Math.min(100, v * 1.6) / 100) * graphH * 8) - fromBottom * 8;
        line += eighths >= 8 ? "\u2588" : eighths > 0 ? " \u2581\u2582\u2583\u2584\u2585\u2586\u2587"[eighths] : " ";
      }
      s += at(1, 1 + row) + line + OFF;
    }
    if (wide) {
      cores.slice(0, coreCols * innerH).forEach((core, i) => {
        const x = 2 + graphW + Math.floor(i / innerH) * perCol;
        s += at(x, 1 + (i % innerH)) + hostColors[core.host % hostColors.length] + "C" + String(i).padStart(2, "0") + " " + OFF + meter(core.v, 10)
          + heat(core.v / 100) + String(Math.round(core.v)).padStart(4) + "%" + OFF;
      });
    } else {
      const m = Math.max(6, W - 16);
      s += at(1, cpuH - 2) + label + "CPU " + OFF + meter(total, m) + heat(total / 100) + String(Math.round(total)).padStart(4) + "%" + OFF;
    }

    // Memory and processes: side by side when wide, stacked when narrow.
    const top = cpuH;
    const lowerH = H - cpuH - 1;
    const memW = wide ? Math.max(34, Math.floor(W * 0.36)) : W;
    const memH = wide ? lowerH : Math.min(7, lowerH);
    s += box(0, top, memW, memH, "mem", `${mem.total.toFixed(1)} GiB`);
    const free = mem.total - mem.used - mem.cached;
    const memRows = [["Used", mem.used], ["Available", mem.total - mem.used], ["Cached", mem.cached], ["Free", free]];
    const bar = Math.max(4, memW - 21);
    memRows.slice(0, memH - 2).forEach(([name, gib], i) => {
      s += at(2, top + 1 + i) + label + name.padEnd(10) + OFF + (gib.toFixed(1) + "G").padStart(6) + " " + meter((gib / mem.total) * 100, bar);
    });
    // One disk row per server, in the colour its cores are labelled with.
    if (memH - 2 >= 6 + servers.length) {
      s += at(2, top + 6) + accent + "disks" + OFF + label + `  ${size(diskUsed)} used of ${size(diskTotal)}` + OFF;
      servers.forEach((server, i) => {
        s += at(2, top + 7 + i) + hostColors[i % hostColors.length] + server.name.slice(0, 9).padEnd(10) + OFF
          + size(server.diskUsedGiB).padStart(6) + " " + meter((server.diskUsedGiB / server.diskGiB) * 100, bar);
      });
    }
    if (memH - 2 >= 9 + servers.length * 2) {
      const y = top + 8 + servers.length;
      s += at(2, y) + accent + "servers" + OFF;
      servers.forEach((server, i) => {
        s += at(2, y + 1 + i) + hostColors[i % hostColors.length] + server.name.slice(0, 9).padEnd(10) + OFF
          + label + (server.cores
            ? `${server.cores}c ${Math.round(server.memGiB)}G ${(server.cpu || "").replace(/^(AMD|Intel) /, "").slice(0, Math.max(0, memW - 22))}`
            : `${size(server.diskGiB)} disk`) + OFF;
      });
    }

    const px = wide ? memW : 0;
    const py = wide ? top : top + memH;
    const pw = W - px;
    const ph = wide ? lowerH : lowerH - memH;
    if (ph >= 4) {
      s += box(px, py, pw, ph, "proc", "cpu \u25bc");
      const showUser = pw >= 56;
      const nameW = pw - 4 - 7 - (showUser ? 13 : 0) - 7 - 7;
      s += at(px + 2, py + 1) + accent + "Pid".padStart(6) + " " + "Program".padEnd(nameW) + (showUser ? "User".padEnd(13) : "")
        + "Mem".padStart(7) + "Cpu%".padStart(7) + OFF;
      [...procs].sort((a, b) => b.cpu - a.cpu).slice(0, ph - 3).forEach((p, i) => {
        const memText = p.mb >= 1000 ? (p.mb / 1024).toFixed(1) + "G" : p.mb + "M";
        s += at(px + 2, py + 2 + i) + label + String(p.pid).padStart(6) + OFF + " " + p.name.slice(0, nameW - 1).padEnd(nameW)
          + (showUser ? label + p.user.padEnd(13) + OFF : "") + memText.padStart(7) + heat(p.cpu / 25) + p.cpu.toFixed(1).padStart(7) + OFF;
      });
    }

    s += at(1, H - 1) + label + (quitHint + "  \u00b7  real hardware, simulated load").slice(0, W - 2) + OFF;
    term.write(s);
  }

  for (let i = 0; i < 300; i++) tick();
  term.write(`${ESC}?1049h${ESC}?25l`);
  $(".title").textContent = "btop";
  setActiveTab(null);
  draw();
  const timer = setInterval(() => { tick(); draw(); }, 1000);

  tui = {
    redraw: draw,
    stop() {
      clearInterval(timer);
      tui = null;
      term.write(`${ESC}?1049l${ESC}?25h`);
      $(".title").textContent = "guest@brick: " + cwdLabel();
      buf = "";
      pos = 0;
      busy = false;
      redraw();
    },
  };
}

/* ---------- mouse and touch ---------- */

// Works out which clickable text, if any, sits under a mouse position.
function clickableAt(event) {
  const canvas = host.querySelector("canvas");
  if (!canvas || !term.renderer) return null;
  const metrics = term.renderer.getMetrics();
  const rect = canvas.getBoundingClientRect();
  const col = Math.floor((event.clientX - rect.left) / metrics.width);
  const row = Math.floor((event.clientY - rect.top) / metrics.height);
  if (col < 0 || row < 0 || row >= term.rows) return null;
  const line = term.buffer.active.getLine(term.getScrollbackLength() - Math.floor(term.getViewportY()) + row);
  if (!line) return null;
  const text = line.translateToString(true);

  let best = null;
  for (const [label, action] of clickables) {
    let at = text.indexOf(label);
    while (at >= 0) {
      const edge = (ch) => !ch || !/[\w.\/~-]/.test(ch);
      if (col >= at && col < at + label.length && edge(text[at - 1]) && edge(text[at + label.length])
          && (!best || label.length > best.label.length)) best = { label, action };
      at = text.indexOf(label, at + 1);
    }
  }
  return best && best.action;
}

host.addEventListener("click", (event) => {
  if (tui) { if (coarse) tui.stop(); return; }
  if (term.hasSelection() || event.ctrlKey || event.metaKey) return;
  const action = clickableAt(event);
  if (!action) return;
  if (action.url) window.open(action.url, action.url.startsWith("mailto:") ? "_self" : "_blank", "noopener");
  else typeAndRun(action.cmd);
});

let hoverFrame = 0;
host.addEventListener("mousemove", (event) => {
  cancelAnimationFrame(hoverFrame);
  hoverFrame = requestAnimationFrame(() => { host.style.cursor = clickableAt(event) ? "pointer" : "text"; });
});

// ghostty-web scrolls with the wheel only, so drags on touch screens are turned into scrolling here.
let touchY = null;
let touchCarry = 0;
host.addEventListener("touchstart", (e) => { touchY = e.touches[0].clientY; touchCarry = 0; }, { passive: true });
host.addEventListener("touchmove", (e) => {
  if (touchY === null || !term.renderer) return;
  const height = term.renderer.getMetrics().height || 18;
  touchCarry += touchY - e.touches[0].clientY;
  touchY = e.touches[0].clientY;
  const lines = Math.trunc(touchCarry / height);
  if (lines) { term.scrollLines(lines); touchCarry -= lines * height; }
}, { passive: true });

// Tabs type the command for you.
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-cmd]");
  if (!a) return;
  e.preventDefault();
  history.replaceState(null, "", "#" + a.dataset.cmd);
  if (!coarse) term.focus();
  typeAndRun(a.dataset.cmd);
});

touchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const field = touchForm.querySelector("input");
  const value = field.value.trim();
  if (tui && (!value || value === "q")) { field.value = ""; tui.stop(); return; }
  if (!value || (busy && !tui)) return;
  field.value = "";
  typeAndRun(value);
});

// Shows the grid size (columns x rows) while the window is resized, as Ghostty does.
let overlayTimer;
let sizeReady = false;
function showSize(cols, rows) {
  if (!sizeReady) return;
  overlay.textContent = `${cols} \u2A2F ${rows}`;
  overlay.classList.add("show");
  clearTimeout(overlayTimer);
  overlayTimer = setTimeout(() => overlay.classList.remove("show"), 700);
}

/* ---------- boot ---------- */

let skippable = false;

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
  // Any key or tap skips ahead.
  const skipNow = () => { skip = true; if (wake) wake(); };
  skippable = true;
  addEventListener("pointerdown", skipNow);

  term.write(`${ESC}?25l`);
  for (const step of steps) {
    term.write("[" + c.green("  OK  ") + "] " + step + "\r\n");
    await sleep(50 + Math.random() * 130);
  }
  term.write("\r\nbrick login: guest (automatic login)\r\n");
  await sleep(550);

  removeEventListener("pointerdown", skipNow);
  skippable = false;
  skip = false;
  clearScreen();
  term.write(`${ESC}?25h`);
}

async function session() {
  out(c.muted("Last login: " + new Date().toString().split(" ").slice(0, 5).join(" ") + " on tty1") + "\r\n\r\n");
  busy = false;
  redraw();
  await typeAndRun("banner");
}

async function reboot() {
  busy = true;
  setCwd("");
  setActiveTab(null);
  clearScreen();
  await boot();
  await session();
}

async function start() {
  applyPageTheme();
  try {
    await init();
    mount();
  } catch (error) {
    host.textContent = "This terminal could not start in your browser (WebAssembly is required).";
    throw error;
  }
  if (!coarse) term.focus();
  setTimeout(() => { sizeReady = true; }, 800);

  let seen = false;
  try { seen = sessionStorage.getItem("booted") === "1"; } catch {}
  if (!seen && !reduced) {
    await boot();
    try { sessionStorage.setItem("booted", "1"); } catch {}
  }
  await session();

  // Deep link: example.com/#projects opens straight to that section.
  const wanted = decodeURIComponent(location.hash.slice(1)).toLowerCase();
  if (wanted && hasCommand(wanted) && !["banner", "clear", "reset", "reboot"].includes(wanted)) {
    await sleep(300);
    await typeAndRun(wanted);
  }
}

start();

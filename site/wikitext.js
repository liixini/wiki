export const CHOICES = ["desktop", "linux"];
export const REQUIRED = ["title", "section", "short"];
export const RESERVED_IDS = [
  "q", "results", "content", "source", "preview", "problems", "note", "send", "reset", "name", "name-field", "editor-title", "site-data",
  "drafts", "question", "question-text", "question-name", "similar", "compose", "field-title", "field-short", "field-section", "field-door",
  "ask-field", "field-ask", "field-words", "name-check", "block-bar", "block-name", "give-own", "give-menu", "add-sibling", "link-list",
  "send-help", "manual-copy", "stale", "stale-list", "stale-merge", "stale-send", "suggestions", "tab-page", "tab-side", "tab-search",
  "panel-page", "panel-side", "panel-search", "side-look", "after", "search-look",
];
export const RESERVED_PAGES = ["pagefind", "fonts", "vendor", "source", "edit", "404"];
const LIST = ";";
const RULE = "---";
const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const CLOSER = /^ {0,3}(:{3,}) *$/;
const OPENER = new RegExp(`^( {0,3})(:{3,})(\\s*(?:${CHOICES.join("|")}))(?:[ \\t]+(.*?))?\\s*$`);
const COLON = ":";
const NEAR = 2;
const NEAR_SHARE = 3;
const MAX_SENTENCES = 2;
const COMMAND = /^(?:(?:sudo|yay|paru|pacman|dnf|rpm-ostree|nix|flatpak|systemctl|git|curl)\b|skwd-)|\s--/;
const MENU_ROOT = "Settings";
const MENU_START = new RegExp(`(?<![\\p{L}\\p{N}*])${MENU_ROOT}(?=\\s*[>›])`, "gu");
const MENU_SEP = /^\s*[>›]\s*/u;
const MENU_WORD = /^[\p{L}\p{N}][\p{L}\p{N}'’-]*/u;
const MENU_MORE = /^ ([\p{L}\p{N}][\p{L}\p{N}'’-]*)/u;
const MENU_STOP = ["and", "or", "then", "to", "for", "in", "on", "with", "while", "if", "so", "but", "from", "at", "by", "is", "are"];
const MENU_GLUE = " › ";
const KEY_MODS = { super: "Super", ctrl: "Ctrl", control: "Ctrl", shift: "Shift", alt: "Alt", mod: "Mod", meta: "Meta", win: "Super", cmd: "Cmd" };
const KEY_NAMES = ["enter", "return", "space", "tab", "esc", "escape", "delete", "backspace", "home", "end", "up", "down", "left", "right", "slash", "comma", "period", "print", "f\\d{1,2}", "[a-z0-9]"];
const KEYS = new RegExp(`(?<![\\w*\`+])((?:(?:${Object.keys(KEY_MODS).join("|")})\\s*\\+\\s*)+)(${KEY_NAMES.join("|")})(?![\\w*\`])`, "gi");
const KEY_GLUE = " + ";
const LINK = /(?<!!)\[([^\]\n]*)\]\(([^)\s]+)\)/g;
const DESTINATION = /\]\([^)]*\)/g;
const BARE_URL = /https?:\/\/\S+/g;
const PAGE_TARGET = /^(\.\.\/)?([\p{L}\p{N}-]+)(\/?)(#[^\s]*)?$/u;

export const escape = text => String(text).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const slugify = text => text.toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
export const list = value => (value ?? "").split(LIST).map(item => item.trim()).filter(Boolean);
export const lf = text => text.replace(/\r\n?/g, "\n");
export const lines = text => lf(text.replace(/^﻿/, "")).split("\n").map(line => line.replace(/\s+$/, ""));
export const same = text => text.replace(/\.\.\./g, "…").replace(/'/g, "’").toLowerCase();

export function fields(rows, first, fail) {
  const found = {};
  rows.forEach((row, i) => {
    if (!row.trim()) return;
    const colon = row.indexOf(":");
    if (colon < 0) return fail(first + i, `"${row.trim()}" needs a name and a colon, like title: My page`);
    found[row.slice(0, colon).trim().toLowerCase()] = { value: row.slice(colon + 1).trim(), line: first + i };
  });
  return found;
}

export function split(text, fail) {
  const rows = lines(text);
  if (rows[0] !== "---") return fail(1, "the page must start with a --- line"), null;
  const end = rows.indexOf("---", 1);
  if (end < 0) return fail(1, "the header has no closing --- line"), null;
  return { fields: fields(rows.slice(1, end), 2, fail), body: rows.slice(end + 1).join("\n") };
}

function pick(options, field, name, fail) {
  const match = options.find(option => same(option) === same(field.value));
  if (!match) fail(field.line, `${name} "${field.value}" is not one of: ${options.join(", ")}`);
  return match ?? field.value;
}

export function markdown(MarkdownIt, container, { lines: marked = false } = {}) {
  const md = new MarkdownIt({ html: false, linkify: true, typographer: true });
  for (const kind of CHOICES) {
    md.use(container, kind, {
      render: (tokens, i, options, env, self) => {
        const name = tokens[i].info.trim().slice(kind.length).trim();
        return tokens[i].nesting === 1
          ? `<section class="option" data-kind="${kind}" data-label="${escape(name)}"${self.renderAttrs(tokens[i])}><h3 class="option-name">${escape(name)}</h3>\n`
          : "</section>\n";
      },
    });
  }
  md.renderer.rules.heading_open = (tokens, i, options, env, self) => {
    const base = slugify(tokens[i + 1].content) || "section";
    let id = base;
    for (let n = 2; env.ids.has(id); n++) id = `${base}-${n}`;
    env.ids.add(id);
    return `<${tokens[i].tag} id="${id}"${self.renderAttrs(tokens[i])}>`;
  };
  if (marked) {
    md.core.ruler.push("source_lines", state => {
      for (const token of state.tokens) {
        if (token.map && (token.nesting === 1 || (token.nesting === 0 && token.type !== "inline"))) token.attrSet("data-line", String(token.map[0]));
      }
    });
  }
  return md;
}

export function read(text, site, md, fail) {
  const parsed = split(text, fail);
  if (!parsed) return null;
  const { fields: found, body } = parsed;
  const value = key => found[key]?.value ?? "";
  for (const key of REQUIRED) if (!value(key)) fail(1, `the header needs a ${key}: line`, key);
  const html = md.render(body, { ids: new Set(RESERVED_IDS) });
  if (/<p>:{3,}/.test(html)) fail(1, "a ::: block is not closed properly. A block inside another block needs fewer colons than the outer one");
  return {
    title: value("title"), short: value("short"), words: value("words"), ask: value("ask") || value("title"),
    section: found.section ? pick(site.sections, found.section, "section", fail) : "",
    door: found.door ? pick(site.doors, found.door, "door", fail) : "",
    order: Number(value("order")) || 0, html,
  };
}

export function article(page) {
  return `<article data-pagefind-body>
      <p class="crumbs">Home › <span data-pagefind-meta="section">${escape(page.section)}</span></p>
      <h1>${escape(page.title)}</h1>
      <div class="short"><small>In short</small><p data-pagefind-meta="short" data-pagefind-weight="5">${escape(page.short)}</p></div>
      <span class="words" data-pagefind-weight="3" aria-hidden="true">${escape(page.words)}</span>
      ${page.html}
    </article>`;
}

const rowsOf = text => text.split(/(?<=\n)/);
const bare = row => row.replace(/^﻿/, "").replace(/\s+$/, "");
const keyOf = row => row.includes(COLON) ? row.slice(0, row.indexOf(COLON)).trim().toLowerCase() : "";
const closing = rows => rows.findIndex((row, i) => i > 0 && bare(row) === RULE);

export const broken = text => {
  const rows = rowsOf(text);
  return bare(rows[0] ?? "") === RULE && closing(rows) < 0;
};

export function header(text) {
  const rows = rowsOf(text);
  if (bare(rows[0] ?? "") !== RULE) return { head: "", body: text };
  let end = closing(rows);
  if (end < 0) return { head: "", body: text };
  while (end + 1 < rows.length && rows[end + 1].endsWith("\n") && !rows[end + 1].trim()) end++;
  const head = rows.slice(0, end + 1).join("");
  return { head, body: text.slice(head.length) };
}

export const lineCount = text => text.split("\n").length - 1;

export function gap(head) {
  const rows = rowsOf(head);
  return rows.length - 1 - rows.findLastIndex(row => bare(row) === RULE);
}

export function values(head) {
  const rows = lines(head);
  const end = rows.indexOf(RULE, 1);
  const found = end < 0 ? {} : fields(rows.slice(1, end), 2, () => {});
  return Object.fromEntries(Object.entries(found).map(([key, field]) => [key, field.value]));
}

export function setField(head, key, value) {
  const rows = rowsOf(head || `${RULE}\n${RULE}\n\n`);
  const eol = rows[0].endsWith("\r\n") ? "\r\n" : "\n";
  const end = closing(rows);
  if (end < 0) return head;
  const at = rows.findLastIndex((row, i) => i > 0 && i < end && keyOf(row) === key);
  const text = value.replace(/\s+/g, " ").trim();
  if (at < 0) {
    if (text) rows.splice(end, 0, `${key}: ${text}${eol}`);
  } else if (!text && !REQUIRED.includes(key)) {
    rows.splice(at, 1);
  } else {
    const [, name, space, , ending = ""] = rows[at].match(/^([^:]*:)([ \t]*)(.*?)(\r?\n)?$/s);
    rows[at] = name + (text ? (space || " ") + text : "") + ending;
  }
  return rows.join("");
}

export function orderAfter(orders, index) {
  const before = orders[index];
  const after = orders[index + 1];
  if (before === undefined && after === undefined) return 1;
  if (before === undefined) return after - 1;
  if (after === undefined) return before + 1;
  return (before + after) / 2;
}

const sentences = text => (text.match(/[.!?…](?=\s|$)/g) ?? []).length;
export const tooLong = short => sentences(short) > MAX_SENTENCES;

export function nameProblem(name, ids) {
  if (!name) return "empty";
  if (slugify(name) !== name) return "format";
  if (RESERVED_PAGES.includes(name)) return "reserved";
  if (ids.includes(name)) return "clash";
  return "";
}

export function findPages(pages, query) {
  const words = query.toLowerCase().trim();
  return pages.filter(page => `${page.title} ${page.id}`.toLowerCase().includes(words));
}

function fenced(rows) {
  const inside = new Set();
  let open = null;
  rows.forEach((row, i) => {
    const tick = row.match(FENCE);
    if (open) {
      inside.add(i);
      if (tick && tick[1][0] === open[0] && tick[1].length >= open.length && !tick[2].trim()) open = null;
    } else if (tick) {
      inside.add(i);
      open = tick[1];
    }
  });
  return inside;
}

export function lineStart(text, line) {
  let offset = 0;
  for (let i = 0; i < line; i++) {
    const next = text.indexOf("\n", offset);
    if (next < 0) return text.length;
    offset = next + 1;
  }
  return offset;
}

const lineAt = (text, offset) => lineCount(text.slice(0, offset));

export function blocks(text) {
  const rows = text.split("\n");
  const code = fenced(rows);
  const found = [];
  const scan = (from, to, parent) => {
    for (let i = from; i < to; i++) {
      const open = !code.has(i) && rows[i].match(OPENER);
      if (!open) continue;
      const colons = open[2].length;
      let close = null;
      for (let j = i + 1; j < to && close === null; j++) {
        const end = rows[j].match(CLOSER);
        if (end && end[1].length >= colons) close = j;
      }
      const info = open[4] ?? "";
      const block = { kind: open[3].trim(), colons, info, names: list(info.replaceAll(",", LIST)), open: i, close, parent };
      found.push(block);
      scan(i + 1, close ?? to, block);
      i = close ?? to;
    }
  };
  scan(0, rows.length, null);
  return found;
}

export function blockAt(text, offset) {
  const line = lineAt(text, offset);
  return blocks(text).findLast(block => block.open <= line && (block.close === null || line <= block.close)) ?? null;
}

export function inFence(text, offset) {
  return fenced(text.split("\n")).has(lineAt(text, offset));
}

function afterBlock(text, block, insert) {
  const rows = text.split("\n");
  const at = block.close ?? rows.length - 1;
  rows.splice(at + 1, 0, "", ...insert);
  return { rows, start: at + 2 };
}

const fenceOf = block => COLON.repeat(block.colons);
const offsetIn = (rows, line, column) => rows.slice(0, line).reduce((sum, row) => sum + row.length + 1, 0) + column;

export function separate(text, block, name, step) {
  const rows = text.split("\n");
  const row = rows[block.open];
  const infoAt = row.length - row.trimStart().length + row.trim().length - block.info.length;
  rows[block.open] = row.slice(0, infoAt) + block.names.filter(other => other !== name).join(", ");
  const { rows: next, start } = afterBlock(rows.join("\n"), block, [`${fenceOf(block)}${block.kind} ${name}`, step, fenceOf(block)]);
  const from = offsetIn(next, start + 1, 0);
  return { text: next.join("\n"), select: [from, from + step.length] };
}

export function sibling(text, block, prompt, step) {
  const { rows, start } = afterBlock(text, block, [`${fenceOf(block)}${block.kind} ${prompt}`, step, fenceOf(block)]);
  const from = offsetIn(rows, start, fenceOf(block).length + block.kind.length + 1);
  return { text: rows.join("\n"), select: [from, from + prompt.length] };
}

export function nest(text, from, to, insert) {
  const inner = Math.max(0, ...blocks(insert).map(block => block.colons));
  const line = lineAt(text, from);
  let block = blockAt(text, from);
  while (block && (line === block.open || line === block.close)) block = block.parent;
  const rows = text.split("\n");
  const raised = [];
  let shift = 0;
  let need = inner + 1;
  for (let outer = block; inner && outer; outer = outer.parent) {
    const colons = Math.max(need, outer.colons);
    if (colons > outer.colons) {
      raised.push({ names: outer.info, colons });
      shift += colons - outer.colons;
      for (const at of [outer.open, outer.close].filter(at => at !== null)) rows[at] = rows[at].replace(/:{3,}/, COLON.repeat(colons));
    }
    need = colons + 1;
  }
  const upgraded = rows.join("\n");
  const end = from + shift + insert.length;
  return { text: upgraded.slice(0, from + shift) + insert + upgraded.slice(to + shift), select: [end, end], raised };
}

const spansOf = (row, pattern) => [...row.matchAll(pattern)].map(match => [match.index, match.index + match[0].length]);
const codeSpans = row => spansOf(row, /(`+)[^`]*?\1/g);
const linkSpans = row => [...spansOf(row, DESTINATION), ...spansOf(row, BARE_URL)];
const hits = (spans, start, end) => spans.some(([from, to]) => start < to && end > from);

function eachLine(text, visit) {
  const rows = text.split("\n");
  const code = fenced(rows);
  let offset = 0;
  rows.forEach((row, i) => {
    if (!code.has(i)) {
      const code = codeSpans(row);
      const links = linkSpans(row);
      visit(row, i, offset, (start, end) => !hits(code, start, end), (start, end) => !hits(code, start, end) && !hits(links, start, end));
    }
    offset += row.length + 1;
  });
}

function menuPath(row, start) {
  let end = start + MENU_ROOT.length;
  for (;;) {
    const sep = row.slice(end).match(MENU_SEP);
    const first = sep && row.slice(end + sep[0].length).match(MENU_WORD);
    if (!first) return end;
    end += sep[0].length + first[0].length;
    for (let more = row.slice(end).match(MENU_MORE); more && !MENU_STOP.includes(more[1].toLowerCase()); more = row.slice(end).match(MENU_MORE)) end += more[0].length;
  }
}

const keyName = name => KEY_MODS[name.toLowerCase()] ?? (name.length === 1 ? name.toUpperCase() : name[0].toUpperCase() + name.slice(1).toLowerCase());

export const isCommand = line => !line.includes("\n") && !line.trim().startsWith("`") && COMMAND.test(line.trim());

export function tidy(text, pasted = "") {
  const found = [];
  eachLine(text, (row, line, offset, plain, prose) => {
    for (const match of row.matchAll(MENU_START)) {
      const end = menuPath(row, match.index);
      const before = row.slice(match.index, end);
      if (end === match.index + MENU_ROOT.length || row.startsWith("**", end) || !prose(match.index, end)) continue;
      const after = `**${before.split(/\s*[>›]\s*/u).join(MENU_GLUE)}**`;
      found.push({ kind: "menu", line: line + 1, from: offset + match.index, to: offset + end, before, after });
    }
    for (const match of row.matchAll(KEYS)) {
      const end = match.index + match[0].length;
      if (!prose(match.index, end)) continue;
      const keys = [...match[1].split("+").map(part => part.trim()).filter(Boolean), match[2]];
      found.push({ kind: "keys", line: line + 1, from: offset + match.index, to: offset + end, before: match[0], after: keys.map(key => `**${keyName(key)}**`).join(KEY_GLUE) });
    }
    if (pasted && row.trim() === pasted.trim() && isCommand(pasted)) {
      const indent = row.slice(0, row.length - row.trimStart().length);
      found.push({ kind: "command", line: line + 1, from: offset, to: offset + row.length, before: row, after: `${indent}\`\`\`\n${row}\n${indent}\`\`\`` });
    }
  });
  return found.sort((a, b) => a.from - b.from);
}

function distance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    previous = row;
  }
  return previous[b.length];
}

export function closest(id, label, pages) {
  const wanted = [id, slugify(label)];
  const exact = pages.find(page => wanted.includes(slugify(page.title)) || wanted.includes(page.id));
  if (exact) return exact;
  const near = pages.map(page => ({ page, steps: distance(id, page.id) }))
    .filter(({ page, steps }) => steps <= Math.max(NEAR, Math.floor(page.id.length / NEAR_SHARE)))
    .sort((a, b) => a.steps - b.steps);
  return near[0]?.page ?? null;
}

export function brokenLinks(text, pages) {
  const ids = pages.map(page => page.id);
  const found = [];
  eachLine(text, (row, line, offset, plain) => {
    for (const match of row.matchAll(LINK)) {
      const target = match[2].match(PAGE_TARGET);
      if (!target || !plain(match.index, match.index + match[0].length)) continue;
      const [, up, id, , hash = ""] = target;
      const known = ids.includes(id);
      if ((known && up) || RESERVED_PAGES.includes(id)) continue;
      const page = known ? pages.find(each => each.id === id) : closest(id, match[1], pages);
      const from = offset + match.index + match[0].length - match[2].length - 1;
      found.push({ line: line + 1, from, to: from + match[2].length, target: match[2], known, fix: page && `../${page.id}/${hash}` });
    }
  });
  return found;
}

export function changes(before, after) {
  const a = before.split("\n");
  const b = after.split("\n");
  const longest = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) longest[i][j] = a[i] === b[j] ? longest[i + 1][j + 1] + 1 : Math.max(longest[i + 1][j], longest[i][j + 1]);
  }
  const found = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { i++; j++; }
    else if (j < b.length && (i === a.length || longest[i][j + 1] >= longest[i + 1][j])) found.push({ added: true, text: b[j++] });
    else found.push({ added: false, text: a[i++] });
  }
  return found;
}

export function difference(before, after) {
  let from = 0;
  while (from < before.length && from < after.length && before[from] === after[from]) from++;
  let tail = 0;
  while (tail < before.length - from && tail < after.length - from && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail++;
  return { from, to: before.length - tail, text: after.slice(from, after.length - tail) };
}

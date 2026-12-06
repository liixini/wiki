export const TAB = "tab";
export const CHOICES = ["desktop", "linux", TAB];
export const REQUIRED = ["title", "section", "short"];
export const RESERVED_IDS = [
  "q", "results", "content", "source", "preview", "problems", "note", "send", "reset", "name", "name-field", "editor-title", "site-data",
  "drafts", "question", "question-text", "question-name", "similar", "compose", "field-title", "field-short", "field-section", "field-door",
  "ask-field", "field-ask", "field-words", "name-check", "block-bar", "block-name", "give-own", "give-menu", "add-sibling", "link-list",
  "send-help", "manual-copy", "copy-again", "stale", "stale-list", "stale-merge", "stale-send", "suggestions", "tab-page", "tab-side", "tab-search",
  "panel-page", "panel-side", "panel-search", "side-look", "after", "search-look", "ask-bar", "ask-label", "ask-input", "ask-cancel",
  "picture-file", "split-tabs", "credit-field", "credit-name", "credit-check", "outbox", "outbox-pr", "via-github",
  "account", "sign-in", "sign-in-why", "signed-in", "signed-login", "sign-out", "outbox-sign-in",
];
export const RESERVED_PAGES = ["pagefind", "fonts", "vendor", "source", "edit", "media", "404"];
export const MEDIA = "media";
export const MEDIA_LINK = `../${MEDIA}/`;
export const PICTURE_TYPES = ["gif", "png", "jpeg", "webp"];
const KIB = 1024;
const MEGAPIXEL = 1_000_000;
export const PICTURE_LIMITS = { bytes: 200 * KIB, count: 8, total: 384 * KIB, side: 4096, pixels: 16 * MEGAPIXEL, framePixels: 64 * MEGAPIXEL };
export const PICTURE_SAY = {
  type: ({ type }) => `Pictures must be PNG, JPEG, GIF or WebP, not ${type}.`,
  fake: ({ type }) => `This picture says it is ${type}, but its data is not a ${type} picture.`,
  big: ({ bytes }) => `This picture is ${kib(bytes)}. Each picture can be at most ${kib(PICTURE_LIMITS.bytes)}.`,
  count: ({ count }) => `This page has ${count} pictures. A page can have at most ${PICTURE_LIMITS.count}.`,
  total: ({ total }) => `The pictures on this page add up to ${kib(total)}. A page can carry at most ${kib(PICTURE_LIMITS.total)}.`,
  lost: ({ token }) => `${token} has no picture. Add the picture again, or delete the line.`,
  form: () => "This looks like picture data, but it is not a valid PNG, JPEG, GIF or WebP picture. Delete it, or add the picture again with the Picture button.",
  left: () => "A data: address is still in this page after the pictures were read. Delete it, or add the picture again with the Picture button.",
  huge: ({ width, height }) => `This picture is ${width} by ${height} pixels. Pictures can be at most ${PICTURE_LIMITS.side} pixels on a side and ${PICTURE_LIMITS.pixels / MEGAPIXEL} megapixels.`,
  frames: ({ frames }) => `This moving picture has ${frames} frames, too many for its size. Make it shorter or smaller.`,
  unsized: () => "The size of this picture cannot be read. Add the picture again with the Picture button.",
  missing: ({ name }) => `${MEDIA_LINK}${name}: This picture is waiting for approval in the postbox, or the file is missing from pages/${MEDIA}.`,
};
const VIDEO_SAY = { caption: "Video on YouTube", play: "Play video" };
const LIST = ";";
const RULE = "---";
const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const CLOSER = /^ {0,3}(:{3,}) *$/;
const OPENER = new RegExp(`^( {0,3})(:{3,})(\\s*(?:${CHOICES.join("|")}))(?:[ \\t]+(.*?))?\\s*$`);
const COLON = ":";
const COLONS = 3;
const TAB_KEY = "tab:";
const TAB_GLUE = "|";
const TAB_SAY = {
  few: () => "a group of tabs needs at least two tabs. Add another :::tab, or remove the tab",
  empty: () => "this tab has no name. Write the name after :::tab",
  twice: label => `two tabs in this group are both named "${label}". Give each tab its own name`,
};
export const BLOCK_LIMITS = { count: 200, depth: 8 };
const BLOCK_SAY = {
  flood: () => `this page has more than ${BLOCK_LIMITS.count} ::: lines. A page can have at most ${BLOCK_LIMITS.count} blocks`,
  deep: () => `this block is nested more than ${BLOCK_LIMITS.depth} deep. Take some blocks out of the ones around them`,
  open: ({ kind, colons }) => `this ${kind} block is never closed. End it with a line of ${colons} colons. If it sits inside another block, that block needs more colons than this one`,
  stray: ({ colons }) => `this line of ${colons} colons does not close any block. Remove it, or give the block around it more colons than the blocks inside`,
  broken: () => "a ::: block is not closed properly. A block inside another block needs fewer colons than the outer one",
};
const MODIFIERS = ["altKey", "ctrlKey", "metaKey"];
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
const SPELL_WORD = /(?<![\p{L}\p{N}_/\\.@#$%&=+~-])(?<!\p{L}['’])\p{L}+(?![\p{L}\p{N}_/\\@#=+~]|[.-][\p{L}\p{N}])/gu;
const SPELL_CASE = /^(?:\p{Lu}?\p{Ll}+|\p{Lu}{2,})$/u;
const SPELL_ROW = ",";
const LINK = /(?<!!)\[([^\]\n]*)\]\(([^)\s]+)\)/g;
const DESTINATION = /\]\([^)]*\)/g;
const BARE_URL = /https?:\/\/\S+/g;
const PAGE_TARGET = /^(\.\.\/)?([\p{L}\p{N}-]+)(\/?)(#[^\s]*)?$/u;
const DATA_ANY = /(?<![\p{L}\p{N}_/.:=?&#%-])data:[^)\s]+/giu;
const DATA_HEAD = /^data:image\/([\w.+-]+);base64,/;
const STRICT_BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const IMAGE_DATA = /(!\[[^\]\n]*\]\()(data:[^)\s]+)(?=[)\s])/g;
const IMAGE_TOKEN = /(!\[[^\]\n]*\]\()picture:(\d+)(?!\d)/g;
const TOKEN_WORD = /picture:/gi;
const TOKEN = "picture:";
const TOKEN_AT = /picture:(\d+)(?!\d)/g;
const TOKEN_IMAGE = /!\[[^\]\n]*\]\((picture:(\d+))\)/g;
const ALT_UNSAFE = /[[\]\\\s]+/g;
const BASE64 = { group: 4, bytes: 3, pad: /=+$/ };
const MEDIA_EXT = { gif: "gif", png: "png", jpeg: "jpg", webp: "webp" };
const MEDIA_TYPES = new Map([["gif", "gif"], ["png", "png"], ["jpg", "jpeg"], ["jpeg", "jpeg"], ["webp", "webp"]]);
const EXTENSION = /\.([a-z]+)$/;
const HASH_HEX = 16;
const SIGNATURES = { png: [0x89, 0x50, 0x4e, 0x47], gif: [0x47, 0x49, 0x46, 0x38], jpeg: [0xff, 0xd8, 0xff] };
const RIFF = { id: "RIFF", form: "WEBP", formAt: 8, header: 12, chunk: 8, sizeAt: 4, fourcc: 4 };
const WIDTH = { u16: 2, u24: 3, u32: 4 };
const BYTE_BITS = 8;
const WORD_BITS = 32;
const HEX_RADIX = 16;
const HEX_DIGITS = 2;
const DIGEST = "SHA-256";
const JPEG = { first: 2, marker: 0xff, lengthAt: 2, heightAt: 5, widthAt: 7, frames: [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf] };
const WEBP = { frame: "ANMF", anim: "ANIM", extended: "VP8X", lossy: "VP8 ", lossless: "VP8L", metadata: ["EXIF", "XMP "], animated: 0x02, metaFlags: 0x0c };
const PNG = { widthAt: 16, heightAt: 20, first: 8, chunk: 12, idAt: 4, header: 8, animation: "acTL", data: "IDAT" };
const GIF = { widthAt: 6, heightAt: 8, flagsAt: 10, header: 13, table: 0x80, depth: 0x07, rgb: 3, image: 0x2c, extension: 0x21, descriptor: 10, localAt: 9, codeSize: 1, label: 2 };
const VP8 = { widthAt: 26, heightAt: 28, mask: 0x3fff };
const VP8L = { at: 21, bits: 14, mask: 0x3fff };
const VP8X = { widthAt: 24, heightAt: 27 };
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const VIDEO_HOSTS = { long: ["youtube.com", "www.youtube.com", "m.youtube.com"], short: ["youtu.be"], embed: ["youtube-nocookie.com", "www.youtube-nocookie.com"] };
const VIDEO_PATHS = { watch: "/watch", shorts: "shorts", embed: "embed" };
const VIDEO_SCHEMES = ["http:", "https:"];
const VIDEO_MAX_START = 86400 * 7;
const VIDEO_TIME = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/;
const SECONDS = [3600, 60, 1];
const WATCH = "https://www.youtube.com/watch?v=";
const BARE_LINKS = ["linkify", "autolink"];
const URL_TAIL = /[.,;:!?)\]'"’]+$/;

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

export const kib = bytes => `${Math.ceil(bytes / KIB)} KB`;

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
  const image = md.renderer.rules.image;
  md.renderer.rules.image = (tokens, i, options, env, self) => {
    const size = env.sizes?.[tokens[i].attrGet("src")];
    if (size) {
      tokens[i].attrSet("width", String(size[0]));
      tokens[i].attrSet("height", String(size[1]));
    }
    tokens[i].attrSet("loading", "lazy");
    tokens[i].attrSet("decoding", "async");
    tokens[i].attrSet("data-pagefind-index-attrs", "alt");
    return image(tokens, i, options, env, self);
  };
  md.core.ruler.push("video", state => {
    for (let i = state.tokens.length - 3; i >= 0; i--) {
      const [open, inline, close] = state.tokens.slice(i, i + 3);
      if (open.type !== "paragraph_open" || open.hidden || close.type !== "paragraph_close") continue;
      const video = videoOf(inline.children ?? []);
      if (!video) continue;
      const token = new state.Token("video", "figure", 0);
      Object.assign(token, { block: true, map: open.map, level: open.level, meta: video });
      state.tokens.splice(i, 3, token);
    }
  });
  md.renderer.rules.video = (tokens, i, options, env, self) => {
    const { id, start, caption } = tokens[i].meta;
    return `<figure class="video" data-video="${id}" data-start="${start}"${self.renderAttrs(tokens[i])}>`
      + `<a class="video-frame" href="${escape(watchUrl(id, start))}" data-pagefind-ignore><span class="video-mark" aria-hidden="true"></span>`
      + `<span class="video-hint">${VIDEO_SAY.play}</span></a><figcaption>${escape(caption)}</figcaption></figure>\n`;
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

export function read(text, site, md, fail, env = {}) {
  const parsed = split(text, fail);
  if (!parsed) return null;
  const { fields: found, body } = parsed;
  const value = key => found[key]?.value ?? "";
  for (const key of REQUIRED) if (!value(key)) fail(1, `the header needs a ${key}: line`, key);
  const html = blockFlood(body) ? "" : md.render(body, { ...env, ids: new Set(RESERVED_IDS) });
  const bodyAt = lines(text).indexOf("---", 1) + 1;
  const structure = blockProblems(body);
  for (const problem of [...structure, ...tabProblems(body)]) fail(bodyAt + problem.line + 1, problem.message);
  if (!structure.length && /<p>:{3,}/.test(html)) fail(bodyAt + 1, BLOCK_SAY.broken());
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

function fenceEnd(rows, line) {
  let open = null;
  for (let i = 0; i < rows.length; i++) {
    const tick = rows[i].match(FENCE);
    if (!open) open = tick ? tick[1] : null;
    else if (tick && tick[1][0] === open[0] && tick[1].length >= open.length && !tick[2].trim()) {
      if (i >= line) return i;
      open = null;
    }
  }
  return rows.length - 1;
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

export function blockFlood(text) {
  let count = 0;
  for (const row of text.split("\n")) if (OPENER.test(row) && ++count > BLOCK_LIMITS.count) return true;
  return false;
}

export function blocks(text) {
  const rows = text.split("\n");
  const code = fenced(rows);
  const closers = rows.flatMap((row, at) => {
    const end = !code.has(at) && row.match(CLOSER);
    return end ? [{ at, colons: end[1].length }] : [];
  });
  const found = [];
  const ranges = [{ from: 0, to: rows.length, parent: null }];
  while (ranges.length) {
    const { from, to, parent } = ranges.pop();
    for (let i = from; i < to; i++) {
      const open = !code.has(i) && rows[i].match(OPENER);
      if (!open) continue;
      const colons = open[2].length;
      const close = closers.find(each => each.at > i && each.at < to && each.colons >= colons)?.at ?? null;
      const info = open[4] ?? "";
      const block = { kind: open[3].trim(), colons, info, names: list(info.replaceAll(",", LIST)), open: i, close, parent };
      found.push(block);
      ranges.push({ from: i + 1, to: close ?? to, parent: block });
      i = close ?? to;
    }
  }
  return found.sort((a, b) => a.open - b.open);
}

const depthOf = block => (block.parent ? depthOf(block.parent) + 1 : 1);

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

function enclosing(text, offset) {
  const line = lineAt(text, offset);
  let block = blockAt(text, offset);
  while (block && (line === block.open || line === block.close)) block = block.parent;
  return block;
}

export function nest(text, from, to, insert, block = enclosing(text, from)) {
  const inner = depth(insert);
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

export const canSeparate = block => block.kind !== TAB && block.names.length > 1;

function fencedColons(rows) {
  const code = fenced(rows);
  return rows.flatMap((row, i) => code.has(i) && row.match(CLOSER) ? [{ row: i, colons: row.match(CLOSER)[1].length }] : []);
}

const depth = text => Math.max(0, ...blocks(text).map(each => each.colons), ...fencedColons(text.split("\n")).map(run => run.colons));

export const canSplit = (text, block) => block.kind !== TAB && block.close !== null
  && !blocks(text).some(each => each.kind === TAB && each.parent?.open === block.open)
  && !fencedColons(text.split("\n")).some(run => run.row > block.open && run.row < block.close && run.colons >= block.colons);

export function splitTabs(text, block, [first, second], step) {
  const rows = text.split("\n");
  const inside = rows.slice(block.open + 1, block.close).join("\n");
  const fence = COLON.repeat(Math.max(COLONS, depth(inside) + 1));
  const opener = name => `${fence}${TAB} ${name}`;
  const insert = `${[opener(first), inside.trim() ? inside : step, fence, "", opener(second), step, fence].join("\n")}\n`;
  const result = nest(text, lineStart(text, block.open + 1), lineStart(text, block.close), insert, block);
  const from = result.select[0] - insert.length + fence.length + TAB.length + 1;
  return { ...result, select: [from, from + first.length] };
}

export const tabKey = labels => TAB_KEY + JSON.stringify([...labels].sort());
export const oldTabKey = labels => TAB_KEY + [...labels].sort().join(TAB_GLUE);

export const modified = event => MODIFIERS.some(name => event[name]);

export function blockProblems(text) {
  if (blockFlood(text)) return [{ line: 0, message: BLOCK_SAY.flood() }];
  const rows = text.split("\n");
  const code = fenced(rows);
  const found = blocks(text);
  const used = new Set(found.map(block => block.close));
  const unclosed = found.filter(block => block.close === null).map(block => ({ line: block.open, message: BLOCK_SAY.open(block) }));
  const stray = rows.flatMap((row, i) => {
    const end = !code.has(i) && !used.has(i) && row.match(CLOSER);
    return end ? [{ line: i, message: BLOCK_SAY.stray({ colons: end[1].length }) }] : [];
  });
  const deep = found.filter(block => depthOf(block) > BLOCK_LIMITS.depth).slice(0, 1).map(block => ({ line: block.open, message: BLOCK_SAY.deep() }));
  return [...unclosed, ...stray, ...deep].sort((a, b) => a.line - b.line);
}

export function tabProblems(text) {
  if (blockFlood(text)) return [];
  const rows = text.split("\n");
  const found = [];
  const tabs = blocks(text).filter(block => block.kind === TAB);
  const groups = [];
  for (const block of tabs) {
    const last = groups.at(-1)?.at(-1);
    const joined = last && last.parent === block.parent && last.close !== null
      && rows.slice(last.close + 1, block.open).every(row => !row.trim());
    if (joined) groups.at(-1).push(block);
    else groups.push([block]);
  }
  for (const group of groups) {
    if (group.length < 2) found.push({ line: group[0].open, message: TAB_SAY.few() });
    const seen = new Set();
    for (const block of group) {
      const label = block.info.trim();
      if (!label) found.push({ line: block.open, message: TAB_SAY.empty() });
      else if (seen.has(label)) found.push({ line: block.open, message: TAB_SAY.twice(label) });
      seen.add(label);
    }
  }
  return found;
}

export function tabStep(key, at, count, held = false) {
  if (held) return null;
  const steps = { ArrowRight: at + 1, ArrowLeft: at - 1 + count, Home: 0, End: count - 1 };
  return key in steps ? steps[key] % count : null;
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

export const spellingList = csv => new Map(csv.split("\n").filter(Boolean).map(row => {
  const cut = row.indexOf(SPELL_ROW);
  return [row.slice(0, cut), row.slice(cut + 1)];
}));

const inCase = (word, fix) => {
  if (word.length > 1 && word === word.toUpperCase()) return fix.toUpperCase();
  return word[0] === word[0].toUpperCase() ? fix[0].toUpperCase() + fix.slice(1) : fix;
};

export function misspelled(text, words, ignored = new Set()) {
  const found = [];
  if (!words?.size) return found;
  eachLine(text, (row, line, offset, plain, prose) => {
    for (const match of row.matchAll(SPELL_WORD)) {
      const [word] = match;
      const end = match.index + word.length;
      const key = word.toLowerCase();
      const fixes = SPELL_CASE.test(word) && !ignored.has(key) && words.get(key);
      if (!fixes || !prose(match.index, end)) continue;
      found.push({ kind: "spelling", line: line + 1, from: offset + match.index, to: offset + end, before: word, choices: fixes.split(SPELL_ROW).map(fix => inCase(word, fix)) });
    }
  });
  return found;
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

export function youtube(href) {
  let url;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (!VIDEO_SCHEMES.includes(url.protocol)) return null;
  const host = url.hostname.toLowerCase();
  const [first, ...rest] = url.pathname.split("/").filter(Boolean);
  let id = null;
  if (VIDEO_HOSTS.short.includes(host)) id = [first, ...rest].join("/");
  else if (VIDEO_HOSTS.long.includes(host) && url.pathname === VIDEO_PATHS.watch) id = url.searchParams.get("v") ?? "";
  else if (VIDEO_HOSTS.long.includes(host) && first === VIDEO_PATHS.shorts) id = rest.join("/");
  else if (VIDEO_HOSTS.embed.includes(host) && first === VIDEO_PATHS.embed) id = rest.join("/");
  if (id === null) return null;
  if (!VIDEO_ID.test(id)) return { id: null };
  return { id, start: seconds(url.searchParams.get("t") ?? url.searchParams.get("start") ?? "") };
}

function seconds(time) {
  const parts = time.match(VIDEO_TIME);
  if (!parts) return 0;
  const total = parts.slice(1).reduce((sum, part, i) => sum + Number(part ?? 0) * SECONDS[i], 0);
  return Number.isFinite(total) ? Math.min(Math.floor(total), VIDEO_MAX_START) : VIDEO_MAX_START;
}

export const watchUrl = (id, start) => `${WATCH}${id}${start ? `&t=${start}s` : ""}`;

function videoOf(children) {
  const [first, ...rest] = children;
  const inside = rest.slice(0, -1);
  if (first?.type !== "link_open" || rest.at(-1)?.type !== "link_close" || inside.some(child => child.type.startsWith("link_"))) return null;
  const found = youtube(first.attrGet("href"));
  if (!found?.id) return null;
  const words = BARE_LINKS.includes(first.markup) ? "" : inside.map(child => child.content).join("").trim();
  return { ...found, caption: words || VIDEO_SAY.caption };
}

export function badVideos(text) {
  const found = [];
  eachLine(text, (row, line, offset, plain) => {
    const links = spansOf(row, DESTINATION);
    const urls = [
      ...[...row.matchAll(LINK)].map(match => ({ at: match.index, url: match[2] })),
      ...[...row.matchAll(BARE_URL)].filter(match => !hits(links, match.index, match.index + 1)).map(match => ({ at: match.index, url: match[0].replace(URL_TAIL, "") })),
    ];
    for (const { at, url } of urls) if (plain(at, at + url.length) && youtube(url)?.id === null) found.push({ line: line + 1, url });
  });
  return found;
}

export function plainVideos(md, text) {
  const found = [];
  for (const token of md.parse(text, {})) {
    if (token.type !== "inline" || !token.map) continue;
    for (const child of token.children ?? []) {
      const href = child.type === "link_open" ? child.attrGet("href") : null;
      if (!href || !youtube(href)?.id) continue;
      const at = Math.max(0, token.content.indexOf(href));
      found.push({ line: token.map[0] + 1 + lineCount(token.content.slice(0, at)), url: href });
    }
  }
  return found;
}

const numbers = text => new Set([...text.matchAll(TOKEN_AT)].map(match => Number(match[1])));

function hold(uri, pictures, taken) {
  const same = [...pictures].find(([, data]) => data === uri);
  if (same) return same[0];
  let n = 1;
  while (pictures.has(n) || taken.has(n)) n++;
  pictures.set(n, uri);
  return n;
}

function inProse(text, pattern, replace) {
  const rows = text.split("\n");
  const code = fenced(rows);
  return rows.map((row, i) => {
    if (code.has(i)) return row;
    const spans = codeSpans(row);
    return row.replace(pattern, (...found) => {
      const at = found.at(-2);
      return hits(spans, at, at + found[0].length) ? found[0] : replace(...found);
    });
  }).join("\n");
}

function parseData(uri) {
  const head = uri.match(DATA_HEAD);
  const data = head ? uri.slice(head[0].length) : "";
  return { type: head?.[1] ?? null, data, malformed: !head || !data || !STRICT_BASE64.test(data) };
}

const pictureUri = uri => {
  const { type, malformed } = parseData(uri);
  return !malformed && PICTURE_TYPES.includes(type);
};

export function stash(text, known = new Map()) {
  const pictures = new Map(known);
  const taken = numbers(text);
  return { text: inProse(text, IMAGE_DATA, (whole, lead, uri) => pictureUri(uri) ? lead + TOKEN + hold(uri, pictures, taken) : whole), pictures };
}

export function shelve(uri, text, known) {
  const pictures = new Map(known);
  return { token: TOKEN + hold(uri, pictures, numbers(text)), pictures };
}

export const unstash = (text, pictures) => inProse(text, IMAGE_TOKEN, (whole, lead, n) => pictures.has(Number(n)) ? lead + pictures.get(Number(n)) : whole);

export const pictureLine = (description, token) => `![${description.replace(TOKEN_WORD, "picture ").replace(ALT_UNSAFE, " ").trim()}](${token})`;

export function lostPictures(text, pictures) {
  const found = [];
  eachLine(text, (row, line, offset, plain) => {
    for (const match of row.matchAll(TOKEN_IMAGE)) {
      if (plain(match.index, match.index + match[0].length) && !pictures.has(Number(match[2]))) found.push({ line: line + 1, token: match[1] });
    }
  });
  return found;
}

export const encodedBytes = bytes => Math.ceil(bytes / BASE64.bytes) * BASE64.group;
export const decodedBytes = data => Math.floor(data.length * BASE64.bytes / BASE64.group) - (data.match(BASE64.pad)?.[0].length ?? 0);

export function findPictures(text) {
  return [...text.matchAll(DATA_ANY)].map(match => {
    const found = parseData(match[0]);
    return { from: match.index, to: match.index + match[0].length, ...found, bytes: found.malformed ? 0 : decodedBytes(found.data) };
  });
}

const MEDIA_SRC = new RegExp(`\\ssrc="${MEDIA_LINK.replace(/[./]/g, "\\$&")}([^"]+)"`, "g");
export const mediaLinks = html => [...html.matchAll(MEDIA_SRC)].map(match => match[1]);

export const PAGE_TEXT_LIMIT = 64 * KIB;
export const pageTextBytes = text => new TextEncoder().encode(text.replace(DATA_ANY, "")).length;

export const dataLeft = html => html.search(DATA_ANY) >= 0;

export function pictureProblems(list) {
  const good = list.filter(item => !item.malformed);
  const found = list.flatMap(item => item.malformed ? [{ kind: "form", item }] : [
    ...(PICTURE_TYPES.includes(item.type) ? [] : [{ kind: "type", item, type: item.type }]),
    ...(item.bytes > PICTURE_LIMITS.bytes ? [{ kind: "big", item, bytes: item.bytes }] : []),
  ]);
  if (good.length > PICTURE_LIMITS.count) found.push({ kind: "count", item: good[PICTURE_LIMITS.count], count: good.length });
  let total = 0;
  const over = good.find(item => (total += item.bytes) > PICTURE_LIMITS.total);
  if (over) found.push({ kind: "total", item: over, total: good.reduce((sum, item) => sum + item.bytes, 0) });
  return found;
}

export const mediaName = (hex, type) => `${hex.slice(0, HASH_HEX)}.${MEDIA_EXT[type]}`;
export const mediaType = name => MEDIA_TYPES.get(name.match(EXTENSION)?.[1]) ?? null;

const ascii = (bytes, at, length) => String.fromCharCode(...bytes.subarray(at, at + length));
const view = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

export function pictureKind(bytes) {
  const found = Object.keys(SIGNATURES).find(type => SIGNATURES[type].every((byte, i) => bytes[i] === byte));
  if (found) return found;
  return ascii(bytes, 0, RIFF.id.length) === RIFF.id && ascii(bytes, RIFF.formAt, RIFF.form.length) === RIFF.form ? "webp" : null;
}

function riffChunks(bytes) {
  const found = [];
  const data = view(bytes);
  for (let at = RIFF.header; at + RIFF.chunk <= bytes.length;) {
    const size = data.getUint32(at + RIFF.sizeAt, true);
    const to = Math.min(bytes.length, at + RIFF.chunk + size + (size % 2));
    found.push({ id: ascii(bytes, at, RIFF.fourcc), from: at, to });
    at = to;
  }
  return found;
}

export function webpAnimated(bytes) {
  const chunks = riffChunks(bytes);
  const extended = chunks.find(chunk => chunk.id === WEBP.extended);
  return chunks.some(chunk => chunk.id === WEBP.anim) || Boolean(extended && bytes[extended.from + RIFF.chunk] & WEBP.animated);
}

export function stripWebp(bytes) {
  const kept = riffChunks(bytes).filter(chunk => !WEBP.metadata.includes(chunk.id));
  const out = new Uint8Array(RIFF.header + kept.reduce((sum, chunk) => sum + chunk.to - chunk.from, 0));
  out.set(bytes.subarray(0, RIFF.header));
  let at = RIFF.header;
  for (const chunk of kept) {
    out.set(bytes.subarray(chunk.from, chunk.to), at);
    if (chunk.id === WEBP.extended) out[at + RIFF.chunk] &= ~WEBP.metaFlags;
    at += chunk.to - chunk.from;
  }
  view(out).setUint32(RIFF.sizeAt, out.length - RIFF.chunk, true);
  return out;
}

export function gifFrames(bytes) {
  const table = flags => (flags & GIF.table ? GIF.rgb * 2 ** ((flags & GIF.depth) + 1) : 0);
  let at = GIF.header + table(bytes[GIF.flagsAt]);
  const blocks = () => {
    while (at < bytes.length && bytes[at]) at += bytes[at] + 1;
    at++;
  };
  let frames = 0;
  while (at < bytes.length) {
    if (bytes[at] === GIF.image) {
      frames++;
      at += GIF.descriptor + table(bytes[at + GIF.localAt]) + GIF.codeSize;
    } else if (bytes[at] === GIF.extension) {
      at += GIF.label;
    } else {
      break;
    }
    blocks();
  }
  return frames;
}

export function pngAnimated(bytes) {
  const data = view(bytes);
  for (let at = PNG.first; at + PNG.header <= bytes.length;) {
    const id = ascii(bytes, at + PNG.idAt, RIFF.fourcc);
    if (id === PNG.animation) return true;
    if (id === PNG.data) return false;
    at += PNG.chunk + data.getUint32(at);
  }
  return false;
}

function jpegSize(bytes) {
  const data = view(bytes);
  for (let at = JPEG.first; at + JPEG.widthAt + WIDTH.u16 <= bytes.length;) {
    if (bytes[at] !== JPEG.marker) return null;
    const marker = bytes[at + 1];
    if (marker === JPEG.marker) {
      at++;
      continue;
    }
    if (JPEG.frames.includes(marker)) return [data.getUint16(at + JPEG.widthAt), data.getUint16(at + JPEG.heightAt)];
    at += JPEG.lengthAt + data.getUint16(at + JPEG.lengthAt);
  }
  return null;
}

export function pictureFrames(bytes) {
  const kind = pictureKind(bytes);
  if (kind === "gif") return Math.max(1, gifFrames(bytes));
  if (kind === "webp") return Math.max(1, riffChunks(bytes).filter(chunk => chunk.id === WEBP.frame).length);
  return 1;
}

export function shapeProblem(bytes) {
  const size = pictureSize(bytes);
  if (!size) return { kind: "unsized" };
  const [width, height] = size;
  if (width > PICTURE_LIMITS.side || height > PICTURE_LIMITS.side || width * height > PICTURE_LIMITS.pixels) return { kind: "huge", width, height };
  const frames = pictureFrames(bytes);
  if (frames * width * height > PICTURE_LIMITS.framePixels) return { kind: "frames", frames };
  return null;
}

export function pictureSize(bytes) {
  const data = view(bytes);
  const kind = pictureKind(bytes);
  const fits = end => bytes.length >= end;
  if (kind === "jpeg") return jpegSize(bytes);
  if (kind === "png" && fits(PNG.heightAt + WIDTH.u32)) return [data.getUint32(PNG.widthAt), data.getUint32(PNG.heightAt)];
  if (kind === "gif" && fits(GIF.heightAt + WIDTH.u16)) return [data.getUint16(GIF.widthAt, true), data.getUint16(GIF.heightAt, true)];
  if (kind !== "webp") return null;
  const first = ascii(bytes, RIFF.header, RIFF.fourcc);
  const triple = at => data.getUint16(at, true) + (bytes[at + WIDTH.u16] << BYTE_BITS * WIDTH.u16) + 1;
  if (first === WEBP.extended && fits(VP8X.heightAt + WIDTH.u24)) return [triple(VP8X.widthAt), triple(VP8X.heightAt)];
  if (first === WEBP.lossy && fits(VP8.heightAt + WIDTH.u16)) return [data.getUint16(VP8.widthAt, true) & VP8.mask, data.getUint16(VP8.heightAt, true) & VP8.mask];
  if (first === WEBP.lossless && fits(VP8L.at + WIDTH.u32)) {
    const bits = data.getUint32(VP8L.at, true);
    return [(bits & VP8L.mask) + 1, ((bits >>> VP8L.bits) & VP8L.mask) + 1];
  }
  return null;
}

export function ownLine(text, start, stop, line) {
  let from = start;
  let to = stop;
  if (inFence(text, from)) {
    const rows = text.split("\n");
    from = to = rows.slice(0, fenceEnd(rows, lineAt(text, from)) + 1).join("\n").length;
  }
  const before = text.slice(0, from);
  const after = text.slice(to);
  const gapBefore = !before || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const gapAfter = after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";
  const end = before.length + gapBefore.length + line.length + gapAfter.length;
  return { text: before + gapBefore + line + gapAfter + after, select: [end, end] };
}

export const withoutData = (text, label) => text.replace(DATA_ANY, label);

const hex = bytes => Array.from(new Uint8Array(bytes), byte => byte.toString(HEX_RADIX).padStart(HEX_DIGITS, "0")).join("");
export const base64Bytes = data => Uint8Array.from(atob(data), char => char.charCodeAt(0));

export async function mediaFiles(text) {
  const files = [];
  const fakes = [];
  let out = text;
  for (const item of findPictures(text).toReversed()) {
    if (item.malformed || !PICTURE_TYPES.includes(item.type)) continue;
    const bytes = base64Bytes(item.data);
    if (pictureKind(bytes) !== item.type) {
      fakes.push(item);
      continue;
    }
    const name = mediaName(hex(await crypto.subtle.digest(DIGEST, bytes)), item.type);
    files.push({ name, bytes, from: item.from });
    out = out.slice(0, item.from) + MEDIA_LINK + name + out.slice(item.to);
  }
  return { text: out, files, fakes };
}

export async function readPage(source, site, md, fail, sizes = {}) {
  let failed = false;
  const mark = (...problem) => {
    failed = true;
    fail(...problem);
  };
  const lineOf = at => lineCount(source.slice(0, at)) + 1;
  for (const problem of pictureProblems(findPictures(source))) mark(lineOf(problem.item.from), PICTURE_SAY[problem.kind](problem));
  for (const lost of lostPictures(source, new Map())) mark(lost.line, PICTURE_SAY.lost(lost));
  const { text, files, fakes } = await mediaFiles(source);
  for (const fake of fakes.toReversed()) mark(lineOf(fake.from), PICTURE_SAY.fake(fake));
  for (const file of files.toReversed()) {
    const shape = shapeProblem(file.bytes);
    if (shape) mark(lineOf(file.from), PICTURE_SAY[shape.kind](shape));
    else sizes[MEDIA_LINK + file.name] = pictureSize(file.bytes);
  }
  const page = read(text, site, md, mark, { sizes });
  if (page && !failed && dataLeft(page.html)) mark(1, PICTURE_SAY.left());
  return page && { ...page, text, files };
}

export const SEND_KINDS = { edit: "edit", new: "new" };
export const JSON_TYPE = "application/json";
export const POSTBOX_PATHS = { health: "/health", challenge: "/challenge", send: "/send" };
export const STATUS = {
  ok: 200, noContent: 204, found: 302, seeOther: 303, bad: 400, forbidden: 403, missing: 404, method: 405, stale: 409, tooBig: 413, type: 415, busy: 429,
  failed: 500, upstream: 502, full: 503,
};
const STATUS_CLASS = 100;
const CLIENT_ERRORS = 4;
const SUCCESS = 2;
const PERCENT = 100;
const PULL_HOST = "https://github.com/";
const PROGRESS_CAP = 99;
export const PROOF = { batch: 64, report: 4096 };
export const CREDIT_LIMIT = 60;
const CREDIT_LINES = /[\r\n]/;
const CREDIT_ODD = /[\p{C}<>]/u;
const MENTION = "@";
export const CREDIT_SAY = {
  long: `Your name can be at most ${CREDIT_LIMIT} characters.`,
  lines: "Your name has to fit on one line.",
  mention: "Leave out the @ in your name.",
  odd: "Your name has a character that cannot be shown, or a < or >. Leave it out.",
};

export function creditProblem(name) {
  if ([...name].length > CREDIT_LIMIT) return "long";
  if (CREDIT_LINES.test(name)) return "lines";
  if (name.includes(MENTION)) return "mention";
  if (CREDIT_ODD.test(name)) return "odd";
  return "";
}

export function zeroBits(bytes) {
  let bits = 0;
  for (const byte of bytes) {
    if (byte) return bits + Math.clz32(byte) - (WORD_BITS - BYTE_BITS);
    bits += BYTE_BITS;
  }
  return bits;
}

export const proofInput = (salt, nonce) => `${salt}${nonce}`;

const proofBits = async (salt, nonce) => zeroBits(new Uint8Array(await crypto.subtle.digest(DIGEST, new TextEncoder().encode(proofInput(salt, nonce)))));

export async function solve({ salt, bits }, progress = () => {}) {
  for (let first = 0; ; first += PROOF.batch) {
    const tries = Array.from({ length: PROOF.batch }, (_, at) => first + at);
    const found = await Promise.all(tries.map(async nonce => ((await proofBits(salt, nonce)) >= bits ? nonce : -1)));
    const nonce = found.find(each => each >= 0);
    if (nonce !== undefined) return String(nonce);
    if ((first + PROOF.batch) % PROOF.report === 0) progress(first + PROOF.batch);
  }
}

export const proofShare = (tries, bits) => Math.min(PROGRESS_CAP, Math.floor(PERCENT * tries / 2 ** bits));

export function sendRequest({ kind, page, name, base, text, challenge, nonce }) {
  const credit = name.trim();
  return { kind, page, text, challenge, nonce, ...(credit && { name: credit }), ...(kind === SEND_KINDS.edit && typeof base === "string" && { base }) };
}

export function sendOutcome(status, body) {
  const family = Math.floor(status / STATUS_CLASS);
  const said = typeof body.message === "string";
  if (family === SUCCESS && typeof body.pr === "string" && body.pr.startsWith(PULL_HOST)) {
    return { kind: "sent", pr: body.pr, number: body.number, held: Number(body.held) || 0, reviewer: typeof body.reviewer === "string" ? body.reviewer : "" };
  }
  if (status === STATUS.stale && typeof body.current === "string") return { kind: "stale", current: body.current };
  if (family === CLIENT_ERRORS && said && body.signIn === true) return { kind: "signIn", message: body.message };
  if (family === CLIENT_ERRORS && said) return { kind: "refused", message: body.message };
  if (status === STATUS.full && said) return { kind: "closed", message: body.message };
  return { kind: "down" };
}

export const PASS_KEY = "skwd-wiki:pass";
export const AUTH_PATHS = { start: "/auth/start", callback: "/auth/callback" };

export function passMessage(event, origin) {
  const { data } = event;
  if (event.origin !== origin || !data || typeof data !== "object") return null;
  const { pass, login, exp } = data;
  if (typeof pass !== "string" || typeof login !== "string" || !Number.isFinite(exp)) return null;
  return { pass, login, exp };
}

export const signInUrl = (postbox, origin) => `${postbox}${AUTH_PATHS.start}?origin=${encodeURIComponent(origin)}`;

const RELATIVE_BASE = "https://relative.invalid/";
const RELATIVE_HOST = new URL(RELATIVE_BASE).hostname;
export const SECURE = "https:";

export function linkTargets(md, text) {
  const { head, body } = header(lf(text));
  const offset = lineCount(head);
  const found = [];
  for (const token of md.parse(body, {})) {
    if (token.type !== "inline" || !token.map) continue;
    const children = token.children ?? [];
    const line = offset + token.map[0] + 1;
    children.forEach((child, at) => {
      if (child.type === "image") found.push({ href: child.attrGet("src"), words: child.content, line, image: true });
      if (child.type !== "link_open") return;
      const end = children.findIndex((each, after) => after > at && each.type === "link_close");
      const words = children.slice(at + 1, end < 0 ? undefined : end).map(each => each.content).join("");
      found.push({ href: child.attrGet("href"), words, line, image: false });
    });
  }
  return found;
}

export function hostOf(href) {
  try {
    const url = new URL(href, RELATIVE_BASE);
    return url.hostname === RELATIVE_HOST ? null : { scheme: url.protocol, host: url.hostname.toLowerCase() };
  } catch {
    return null;
  }
}

export const normalHost = entry => new URL(`${SECURE}//${entry.trim()}`).hostname.toLowerCase();
export const allowedHost = (host, hosts) => hosts.some(entry => host === entry || host.endsWith(`.${entry}`));

const MARKDOWN_SPECIAL = /[\\`*_{}[\]<>()#+\-.!|&~]/g;
export const plainMarkdown = text => text.replace(MARKDOWN_SPECIAL, "\\$&");

const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const CONTACT_SAY = "Questions or takedown requests: ";
const MAILTO = "mailto:";

export function contactHtml(contact) {
  if (!contact) return "";
  const site = hostOf(contact)?.scheme === SECURE;
  const href = EMAIL.test(contact) ? MAILTO + contact : site ? contact : "";
  const shown = href ? `<a href="${escape(href)}">${escape(contact)}</a>` : escape(contact);
  return `<footer class="contact">${CONTACT_SAY}${shown}</footer>`;
}

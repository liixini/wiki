export const CHOICES = ["desktop", "linux"];
export const REQUIRED = ["title", "section", "short"];
export const RESERVED_IDS = ["q", "results", "content", "source", "preview", "problems", "note", "send", "reset", "name", "name-field", "editor-title", "site-data"];
export const RESERVED_PAGES = ["pagefind", "fonts", "vendor", "source", "edit", "404"];
const LIST = ";";

export const escape = text => String(text).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const slugify = text => text.toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
export const list = value => (value ?? "").split(LIST).map(item => item.trim()).filter(Boolean);
export const lines = text => text.replace(/^﻿/, "").replace(/\r\n?/g, "\n").split("\n").map(line => line.replace(/\s+$/, ""));
const same = text => text.replace(/\.\.\./g, "…").replace(/'/g, "’").toLowerCase();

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

export function markdown(MarkdownIt, container) {
  const md = new MarkdownIt({ html: false, linkify: true, typographer: true });
  for (const kind of CHOICES) {
    md.use(container, kind, {
      render: (tokens, i) => {
        const name = tokens[i].info.trim().slice(kind.length).trim();
        return tokens[i].nesting === 1
          ? `<section class="option" data-kind="${kind}" data-label="${escape(name)}"><h3 class="option-name">${escape(name)}</h3>\n`
          : "</section>\n";
      },
    });
  }
  md.renderer.rules.heading_open = (tokens, i, options, env) => {
    const base = slugify(tokens[i + 1].content) || "section";
    let id = base;
    for (let n = 2; env.ids.has(id); n++) id = `${base}-${n}`;
    env.ids.add(id);
    return `<${tokens[i].tag} id="${id}">`;
  };
  return md;
}

export function read(text, site, md, fail) {
  const parsed = split(text, fail);
  if (!parsed) return null;
  const { fields: found, body } = parsed;
  const value = key => found[key]?.value ?? "";
  for (const key of REQUIRED) if (!value(key)) fail(1, `the header needs a ${key}: line`);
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

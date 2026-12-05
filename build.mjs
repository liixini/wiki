import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync, cpSync } from "node:fs";
import { join, basename } from "node:path";
import MarkdownIt from "markdown-it";
import container from "markdown-it-container";

const PAGES = "pages";
const SITE = "site";
const OUT = "public";
const LIST = ";";
const REQUIRED = ["title", "section", "short"];
const CHOICES = ["desktop", "linux"];
const RESERVED_IDS = ["q", "results", "content"];
const RESERVED_PAGES = ["pagefind", "fonts", "404"];
const HOME = "index";

const errors = [];
const fail = (file, line, message) => errors.push(`${file}:${line}: ${message}`);

const escape = text => String(text).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const slugify = text => text.toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
const same = text => text.replace(/\.\.\./g, "…").replace(/'/g, "’").toLowerCase();
const list = value => (value ?? "").split(LIST).map(item => item.trim()).filter(Boolean);
const lines = text => text.replace(/^﻿/, "").replace(/\r\n?/g, "\n").split("\n").map(line => line.replace(/\s+$/, ""));

function fields(file, rows, first) {
  const found = {};
  rows.forEach((row, i) => {
    if (!row.trim()) return;
    const colon = row.indexOf(":");
    if (colon < 0) return fail(file, first + i, `"${row.trim()}" needs a name and a colon, like title: My page`);
    found[row.slice(0, colon).trim().toLowerCase()] = { value: row.slice(colon + 1).trim(), line: first + i };
  });
  return found;
}

function page(file, text) {
  const rows = lines(text);
  if (rows[0] !== "---") return fail(file, 1, "the page must start with a --- line"), null;
  const end = rows.indexOf("---", 1);
  if (end < 0) return fail(file, 1, "the header has no closing --- line"), null;
  return { fields: fields(file, rows.slice(1, end), 2), body: rows.slice(end + 1).join("\n") };
}

function pick(options, value, file, field, name) {
  const match = options.find(option => same(option) === same(value));
  if (!match) fail(file, field.line, `${name} "${value}" is not one of: ${options.join(", ")}`);
  return match ?? value;
}

function markdown() {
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

function readSite() {
  const found = fields("site.txt", lines(readFileSync("site.txt", "utf8")), 1);
  const value = name => found[name]?.value ?? "";
  if (!value("title")) fail("site.txt", 1, "site.txt needs a title: line");
  if (!list(value("sections")).length) fail("site.txt", 1, "site.txt needs a sections: line");
  const repository = process.env.GITHUB_REPOSITORY ?? "";
  const name = repository.split("/")[1];
  const base = value("base") || (name ? (name.endsWith(".github.io") ? "/" : `/${name}/`) : "/");
  const edit = value("edit") || (repository ? `https://github.com/${repository}/edit/main/pages/` : "");
  return {
    title: value("title"), tagline: value("tagline"), sections: list(value("sections")), doors: list(value("doors")),
    report: slugify(value("report")), description: value("description") || value("tagline"), base, edit,
  };
}

function readPages(site, md) {
  return readdirSync(PAGES).filter(name => name.endsWith(".md") && !name.startsWith("_")).map(name => {
    const file = join(PAGES, name);
    const id = basename(name, ".md");
    if (RESERVED_PAGES.includes(id) || slugify(id) !== id) fail(file, 1, `rename the file: use lowercase words joined by dashes, and not ${RESERVED_PAGES.join(", ")}`);
    const parsed = page(file, readFileSync(file, "utf8"));
    if (!parsed) return null;
    const { fields: found, body } = parsed;
    const value = key => found[key]?.value ?? "";
    for (const key of REQUIRED) if (!value(key)) fail(file, 1, `the header needs a ${key}: line`);
    const section = found.section ? pick(site.sections, value("section"), file, found.section, "section") : "";
    const door = found.door ? pick(site.doors, value("door"), file, found.door, "door") : "";
    const html = md.render(body, { ids: new Set(RESERVED_IDS) });
    if (/<p>:{3,}/.test(html)) fail(file, 1, "a ::: block is not closed properly. A block inside another block needs fewer colons than the outer one");
    return { id, file, title: value("title"), section, short: value("short"), door, ask: value("ask") || value("title"), words: value("words"), order: Number(value("order")) || 0, html };
  }).filter(Boolean);
}

function ordered(site, pages) {
  return site.sections.flatMap(section => pages.filter(page => page.section === section)
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)));
}

function nav(site, pages, current, root) {
  const link = (href, label, here) => `<a href="${href}"${here ? ' aria-current="page"' : ""}>${escape(label)}</a>`;
  return link(root, "Home", current === HOME) + site.sections.map(section => {
    const items = pages.filter(page => page.section === section);
    if (!items.length) return "";
    return `<h2>${escape(section)}</h2>` + items.map(page => link(`${root}${page.id}/`, page.title, page.id === current)).join("");
  }).join("");
}

function doors(site, pages, root) {
  return site.doors.map(door => {
    const items = pages.filter(page => page.door === door);
    if (!items.length) return "";
    return `<section class="door"><h2>${escape(door)}</h2>${items.map(page => `<a href="${root}${page.id}/">${escape(page.ask)}</a>`).join("")}</section>`;
  }).join("");
}

function turn(pages, index, root) {
  const link = (page, rel, hint) => page ? `<a rel="${rel}" href="${root}${page.id}/"><small>${hint}</small>${escape(page.title)}</a>` : "<span></span>";
  return `<nav class="turn" aria-label="Previous and next page">${link(pages[index - 1], "prev", "Previous")}${link(pages[index + 1], "next", "Next")}</nav>`;
}

function fill(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key] ?? "");
}

function write(path, html) {
  mkdirSync(join(OUT, path), { recursive: true });
  writeFileSync(join(OUT, path, "index.html"), html);
}

const site = readSite();
const md = markdown();
const pages = ordered(site, readPages(site, md));
if (site.report && !pages.some(page => page.id === site.report)) fail("site.txt", 1, `report: names a page that does not exist: ${site.report}`);
if (errors.length) {
  console.error(`The wiki could not be built:\n${errors.join("\n")}`);
  process.exit(1);
}

const template = readFileSync(join(SITE, "template.html"), "utf8");
rmSync(OUT, { recursive: true, force: true });
cpSync(SITE, OUT, { recursive: true, filter: source => !source.endsWith("template.html") });

const base = { site: escape(site.title), tagline: escape(site.tagline), report: escape(site.report), base: "" };
const home = `<div class="doors">${doors(site, pages, "./")}</div>`;

write("", fill(template, {
  ...base, root: "./", title: escape(site.title), description: escape(site.description), nav: nav(site, pages, HOME, "./"), kind: "home",
  body: `<h1>Find an answer</h1><p class="lead">Type above, or pick the kind of help you need.</p>${home}`,
}));

writeFileSync(join(OUT, "404.html"), fill(template, {
  ...base, base: `<base href="${escape(site.base)}">`, root: "./", title: `Page not found · ${escape(site.title)}`, description: escape(site.description),
  nav: nav(site, pages, "", "./"), kind: "home",
  body: `<h1>That page is not here</h1><p class="lead">It may have moved. Search above, or pick the kind of help you need.</p>${home}`,
}));

pages.forEach((page, index) => {
  const edit = site.edit ? `<a class="edit" href="${escape(site.edit)}${page.id}.md">Edit this page</a>` : "";
  write(page.id, fill(template, {
    ...base, root: "../", title: `${escape(page.title)} · ${escape(site.title)}`, description: escape(page.short), nav: nav(site, pages, page.id, "../"), kind: "page",
    body: `<article data-pagefind-body>
      <p class="crumbs">Home › <span data-pagefind-meta="section">${escape(page.section)}</span></p>
      <h1>${escape(page.title)}</h1>
      <div class="short"><small>In short</small><p data-pagefind-meta="short" data-pagefind-weight="5">${escape(page.short)}</p></div>
      <span class="words" data-pagefind-weight="3" aria-hidden="true">${escape(page.words)}</span>
      ${page.html}
    </article>${turn(pages, index, "../")}${edit}`,
  }));
});

console.log(`Built ${pages.length} pages into ${OUT}/`);

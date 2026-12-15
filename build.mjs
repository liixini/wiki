import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync, cpSync, copyFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, basename } from "node:path";
import MarkdownIt from "markdown-it";
import container from "markdown-it-container";
import {
  RESERVED_PAGES, MEDIA, PICTURE_SAY, PICTURE_TYPES, escape, slugify, list, lines, fields, markdown, read, article, lineCount, findPictures, pictureProblems,
  pictureKind, pictureSize, mediaName, mediaType, lostPictures, stripWebp, dataLeft, PICTURE_LIMITS,
} from "./site/wikitext.js";

const PAGES = "pages";
const SITE = "site";
const OUT = "public";
const HOME = "index";
const TEMPLATE = "_template.md";
const REPO = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/;
const BASE = /^\/([\w.-]+\/)*$/;
const MEDIA_FILE = /^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/;
const FROM_PAGE = `../${MEDIA}/`;
const VENDOR = {
  "markdown-it.min.js": "node_modules/markdown-it/dist/markdown-it.min.js",
  "markdown-it-container.min.js": "node_modules/markdown-it-container/dist/markdown-it-container.min.js",
};

const errors = [];
const failIn = file => (line, message) => errors.push(`${file}:${line}: ${message}`);

function readSite() {
  const fail = failIn("site.txt");
  const found = fields(lines(readFileSync("site.txt", "utf8")), 1, fail);
  const value = name => found[name]?.value ?? "";
  if (!value("title")) fail(1, "site.txt needs a title: line");
  if (!list(value("sections")).length) fail(1, "site.txt needs a sections: line");
  const repository = process.env.GITHUB_REPOSITORY ?? "";
  const name = repository.split("/")[1];
  const repo = value("repo") || (repository ? `https://github.com/${repository}` : "");
  const base = value("base") || (name ? (name.endsWith(".github.io") ? "/" : `/${name}/`) : "/");
  if (repo && !REPO.test(repo)) fail(found.repo?.line ?? 1, "repo: must look like https://github.com/owner/name");
  if (!BASE.test(base)) fail(found.base?.line ?? 1, "base: must be a path like / or /wiki/");
  return {
    title: value("title"), tagline: value("tagline"), sections: list(value("sections")), doors: list(value("doors")),
    report: slugify(value("report")), description: value("description") || value("tagline"), base, repo,
  };
}

const media = new Map();
const sizes = {};

function keepMedia(name, bytes) {
  media.set(name, bytes);
  const size = pictureSize(bytes);
  if (size) sizes[FROM_PAGE + name] = size;
}

function mediaBytes(path, type, fail) {
  const raw = readFileSync(path);
  const bytes = type === "webp" ? Buffer.from(stripWebp(raw)) : raw;
  if (bytes.length > PICTURE_LIMITS.bytes) fail(1, PICTURE_SAY.big({ bytes: bytes.length }));
  return bytes;
}

function readMedia() {
  const folder = join(PAGES, MEDIA);
  if (!existsSync(folder)) return;
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const { name } = entry;
    const fail = failIn(join(folder, name));
    const type = mediaType(name);
    if (!entry.isFile()) fail(1, "only picture files go in this folder, no folders or links");
    else if (!MEDIA_FILE.test(name) || !type) fail(1, "name pictures with letters, digits, dots, dashes and underscores, ending in .gif, .png, .jpg, .jpeg or .webp");
    else if (pictureKind(readFileSync(join(folder, name))) !== type) fail(1, PICTURE_SAY.fake({ type }));
    else keepMedia(name, mediaBytes(join(folder, name), type, fail));
  }
}

function pictures(source, fail) {
  const found = findPictures(source);
  const lineOf = at => lineCount(source.slice(0, at)) + 1;
  for (const problem of pictureProblems(found)) fail(lineOf(problem.item.from), PICTURE_SAY[problem.kind](problem));
  for (const lost of lostPictures(source, new Map())) fail(lost.line, PICTURE_SAY.lost(lost));
  let text = source;
  for (const item of found.toReversed()) {
    if (item.malformed || !PICTURE_TYPES.includes(item.type)) continue;
    const bytes = Buffer.from(item.data, "base64");
    if (pictureKind(bytes) !== item.type) {
      fail(lineOf(item.from), PICTURE_SAY.fake(item));
      continue;
    }
    const name = mediaName(createHash("sha256").update(bytes).digest("hex"), item.type);
    keepMedia(name, bytes);
    text = text.slice(0, item.from) + FROM_PAGE + name + text.slice(item.to);
  }
  return text;
}

function readPages(site, md) {
  return readdirSync(PAGES).filter(name => name.endsWith(".md") && !name.startsWith("_")).map(name => {
    const file = join(PAGES, name);
    const id = basename(name, ".md");
    const fail = failIn(file);
    if (RESERVED_PAGES.includes(id) || slugify(id) !== id) fail(1, `rename the file: use lowercase words joined by dashes, and not ${RESERVED_PAGES.join(", ")}`);
    const source = readFileSync(file, "utf8");
    const failed = errors.length;
    const page = read(pictures(source, fail), site, md, fail, { sizes });
    if (page && errors.length === failed && dataLeft(page.html)) fail(1, PICTURE_SAY.left());
    return page && { ...page, id, source };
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
const md = markdown(MarkdownIt, container);
readMedia();
const allPages = readPages(site, md);
const homePage = allPages.find(page => page.id === HOME);
const pages = ordered(site, allPages.filter(page => page.id !== HOME));
if (site.report && !pages.some(page => page.id === site.report)) failIn("site.txt")(1, `report: names a page that does not exist: ${site.report}`);
if (errors.length) {
  console.error(`The wiki could not be built:\n${errors.join("\n")}`);
  process.exit(1);
}

const template = readFileSync(join(SITE, "template.html"), "utf8");
rmSync(OUT, { recursive: true, force: true });
const FRAGMENTS = ["template.html", "editor.html"];
cpSync(SITE, OUT, { recursive: true, filter: source => !FRAGMENTS.some(name => source.endsWith(name)) });
mkdirSync(join(OUT, "vendor"), { recursive: true });
for (const [name, source] of Object.entries(VENDOR)) copyFileSync(source, join(OUT, "vendor", name));
mkdirSync(join(OUT, "source"), { recursive: true });
copyFileSync(join(PAGES, TEMPLATE), join(OUT, "source", TEMPLATE));
for (const page of pages) writeFileSync(join(OUT, "source", `${page.id}.md`), page.source);
if (homePage) writeFileSync(join(OUT, "source", `${HOME}.md`), homePage.source);
if (media.size) mkdirSync(join(OUT, MEDIA), { recursive: true });
for (const [name, bytes] of media) writeFileSync(join(OUT, MEDIA, name), bytes);

const base = { site: escape(site.title), tagline: escape(site.tagline), report: escape(site.report), repo: escape(site.repo), base: "", scripts: "", page: "" };
const home = `<div class="doors">${doors(site, pages, "./")}</div>`;
const homeContent = homePage
  ? `<h1>${escape(homePage.title)}</h1><p class="lead">${escape(homePage.short)}</p>${homePage.html}`
  : `<h1>Find an answer</h1><p class="lead">Type above, or pick the kind of help you need.</p>`;
const homeActions = `<p class="contribute">${homePage ? '<a href="./edit/?page=index">Edit this homepage</a> · ' : ""}<a href="./edit/?new">Write a new page</a></p>`;

write("", fill(template, {
  ...base, root: "./", title: escape(site.title), description: escape(site.description), nav: nav(site, pages, HOME, "./"), kind: "home",
  // Body of the home page
  body: `${homeContent}${home}${homeActions}`,
}));

writeFileSync(join(OUT, "404.html"), fill(template, {
  ...base, base: `<base href="${escape(site.base)}">`, root: "./", title: `Page not found · ${escape(site.title)}`, description: escape(site.description),
  nav: nav(site, pages, "", "./"), kind: "home",
  body: `<h1>That page is not here</h1><p class="lead">It may have moved. Search above, or pick the kind of help you need.</p>${home}`,
}));

const siteData = JSON.stringify({
  sections: site.sections,
  doors: site.doors,
  pages: [...pages, ...(homePage ? [homePage] : [])].map(({ id, title, section, order }) => ({ id, title, section, order })),
}).replace(/</g, "\\u003c");
write("edit", fill(template, {
  ...base, root: "../", title: `Edit · ${escape(site.title)}`, description: escape(site.description), nav: nav(site, pages, "", "../"), kind: "editor-page",
  scripts: `<script src="../vendor/markdown-it.min.js" defer></script><script src="../vendor/markdown-it-container.min.js" defer></script><script type="module" src="../editor.js"></script>`,
  body: readFileSync(join(SITE, "editor.html"), "utf8").replace("{{site_data}}", () => siteData),
}));

pages.forEach((page, index) => {
  write(page.id, fill(template, {
    ...base, root: "../", title: `${escape(page.title)} · ${escape(site.title)}`, description: escape(page.short), nav: nav(site, pages, page.id, "../"), kind: "page", page: ` data-page="${page.id}"`,
    body: `${article(page)}${turn(pages, index, "../")}<a class="edit" href="../edit/?page=${page.id}">Edit this page</a>`,
  }));
});

console.log(`Built ${pages.length} pages into ${OUT}/`);

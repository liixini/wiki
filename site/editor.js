import { RESERVED_PAGES, markdown, read, article, slugify } from "./wikitext.js";
import { enhance } from "./wiki.js";

const DRAFT = "skwd-wiki:draft:";
const NEW = "_template";
const WAIT = 150;
const MAX_URL = 8000;
const SAY = {
  filled: "GitHub opened with your new page filled in. Sign in if it asks, then press Commit changes… and Propose changes.",
  pasteNew: "Your page is copied. In GitHub, paste it into the empty file with Ctrl+V, then press Commit changes… and Propose changes.",
  pasteEdit: "Your page is copied. In GitHub's editor, select everything with Ctrl+A, paste with Ctrl+V, then press Commit changes… and Propose changes.",
  manual: "Copy your page with Ctrl+C (it is selected), then paste it in GitHub.",
  restored: "Your unsent changes are back. Start over throws them away.",
  missing: "That page does not exist, so you are writing a new one.",
  noRepo: "This wiki has no GitHub repository set, so pages cannot be sent yet.",
  fix: "Fix the problems listed beside the preview before sending.",
  name: "Give the file a name: lowercase words joined by dashes, not already used.",
};

const $ = id => document.getElementById(id);
const el = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
const store = {
  get: key => { try { return localStorage.getItem(key); } catch { return null; } },
  set: (key, value) => { try { localStorage.setItem(key, value); } catch {} },
  drop: key => { try { localStorage.removeItem(key); } catch {} },
};

const site = JSON.parse($("site-data").textContent);
const repo = document.documentElement.dataset.repo;
const md = markdown(window.markdownit, window.markdownitContainer);
const source = $("source");
const preview = $("preview");
const problems = $("problems");
const note = $("note");
const send = $("send");
const name = $("name");
const asked = new URLSearchParams(location.search).get("page") ?? "";
let page = site.pages.includes(asked) ? asked : "";
let original = "";
let named = false;
let timer;

const draftKey = () => DRAFT + (page || NEW);
const say = text => { note.textContent = text; };
const nameOk = () => page || (name.value && slugify(name.value) === name.value && !RESERVED_PAGES.includes(name.value) && !site.pages.includes(name.value));

function render() {
  const found = [];
  const result = read(source.value, site, md, (line, message) => found.push(`Line ${line}: ${message}`));
  problems.replaceChildren(...found.map(text => el("li", text)));
  problems.hidden = !found.length;
  if (result) {
    preview.innerHTML = article(result);
    enhance(preview);
  }
  if (!page && !named && result?.title) name.value = slugify(result.title);
  send.disabled = !repo || found.length > 0 || !nameOk();
  send.title = !repo ? SAY.noRepo : found.length ? SAY.fix : nameOk() ? "" : SAY.name;
  if (source.value === original) store.drop(draftKey());
  else store.set(draftKey(), source.value);
}

function copyThenOpen(text, url, message) {
  const copied = navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject(new Error("no clipboard"));
  window.open(url, "_blank", "noopener");
  copied.then(() => say(message), () => { source.select(); say(SAY.manual); });
}

function sendToGitHub() {
  const text = source.value;
  if (page) return copyThenOpen(text, `${repo}/edit/main/pages/${page}.md`, SAY.pasteEdit);
  const empty = `${repo}/new/main/pages?filename=${encodeURIComponent(`${name.value}.md`)}`;
  const filled = `${empty}&value=${encodeURIComponent(text)}`;
  if (filled.length > MAX_URL) return copyThenOpen(text, empty, SAY.pasteNew);
  window.open(filled, "_blank", "noopener");
  say(SAY.filled);
}

async function start() {
  if (asked && !page) say(SAY.missing);
  $("editor-title").textContent = page ? "Edit this page" : "Write a new page";
  $("name-field").hidden = Boolean(page);
  const response = await fetch(`../source/${page || NEW}.md`);
  original = response.ok ? await response.text() : "";
  const draft = store.get(draftKey());
  source.value = draft ?? original;
  if (draft !== null && draft !== original) say(SAY.restored);
  if (!repo) say(SAY.noRepo);
  render();
}

source.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(render, WAIT); });
name.addEventListener("input", () => { named = true; render(); });
send.addEventListener("click", sendToGitHub);
$("reset").addEventListener("click", () => { store.drop(draftKey()); source.value = original; named = false; say(""); render(); });
start();

import { lf, tabKey, oldTabKey, modified, tabStep, TAB } from "./wikitext.js";

const ROOT = document.documentElement.dataset.root;
const REPORT = document.documentElement.dataset.report;
const STORE = "skwd-wiki:";
const DRAFT = `${STORE}draft:`;
const LIMIT = 6;
const WAIT = 120;
const COPIED_FOR = 1600;
const EMBED = "https://www.youtube-nocookie.com/embed/";
const PLAYER = { allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", referrer: "strict-origin-when-cross-origin" };
const WORD = /[\p{L}\p{N}]{4,}/gu;
const STOPWORDS = new Set(["with", "that", "your", "this", "from", "have", "what", "when", "where", "which", "there", "they", "them", "then", "than", "into", "does", "about", "want", "wont", "will", "just", "like", "some", "after", "before", "also", "only", "very", "been", "were", "would", "could", "should", "make", "page", "wiki"]);
const style = getComputedStyle(document.documentElement);
const narrow = matchMedia(`(max-width:${style.getPropertyValue("--narrow").trim()})`);

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
export const el = (tag, props = {}, children = []) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const remember = {
  get: key => { try { return localStorage.getItem(STORE + key); } catch { return null; } },
  set: (key, value) => { try { localStorage.setItem(STORE + key, value); } catch {} },
};
const url = href => new URL(href, document.baseURI);
const path = href => url(href).pathname;
let engine;

const pagefind = () => engine ??= import(url(`${ROOT}pagefind/pagefind.js`).href).then(async module => {
  await module.options({ baseUrl: path(ROOT) });
  return module;
}).catch(error => {
  engine = undefined;
  throw error;
});

async function find(query) {
  const answer = await (await pagefind()).debouncedSearch(query, {}, WAIT);
  if (answer === null) return null;
  return Promise.all(answer.results.map(result => result.data()));
}

export async function related(text, limit) {
  const engine = await pagefind();
  const words = [...new Set((text.toLowerCase().match(WORD) ?? []).filter(word => !STOPWORDS.has(word)))];
  const answers = await Promise.all(words.map(word => engine.search(word)));
  const scores = new Map();
  for (const result of answers.flatMap(answer => answer.results)) {
    const seen = scores.get(result.id);
    scores.set(result.id, { result, score: (seen?.score ?? 0) + result.score });
  }
  const best = [...scores.values()].sort((a, b) => b.score - a.score).slice(0, limit);
  return Promise.all(best.map(({ result }) => result.data()));
}

export const drafts = {
  get: id => { try { return JSON.parse(localStorage.getItem(DRAFT + id)); } catch { return null; } },
  set: (id, draft) => { try { localStorage.setItem(DRAFT + id, JSON.stringify(draft)); return true; } catch { return false; } },
  drop: id => { try { localStorage.removeItem(DRAFT + id); } catch {} },
  list: () => {
    try { return Object.keys(localStorage).filter(key => key.startsWith(DRAFT)).sort().map(key => key.slice(DRAFT.length)); } catch { return []; }
  },
};

export async function liveSource(id) {
  try {
    const response = await fetch(`${ROOT}source/${id}.md`, { cache: "no-store" });
    return response.ok ? lf(await response.text()) : null;
  } catch {
    return null;
  }
}

function copyButtons(scope) {
  for (const pre of $$("article pre", scope)) {
    const text = (pre.querySelector("code") ?? pre).textContent.trim();
    const button = el("button", { className: "copy", type: "button", textContent: "Copy", ariaLabel: "Copy this command" });
    let timer;
    button.addEventListener("click", async () => {
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(text);
        button.textContent = "Copied";
        button.classList.add("done");
        timer = setTimeout(() => { button.textContent = "Copy"; button.classList.remove("done"); }, COPIED_FOR);
      } catch {
        getSelection().selectAllChildren(pre.querySelector("code") ?? pre);
        button.textContent = "Press Ctrl+C";
      }
    });
    pre.append(button);
  }
}

const VIDEO = { play: caption => `Play video: ${caption}`, title: caption => `YouTube video: ${caption}` };

function videos(scope) {
  for (const figure of $$("figure.video", scope)) {
    const link = $("a.video-frame", figure);
    if (!link) continue;
    const caption = $("figcaption", figure).textContent;
    const play = el("button", { className: "video-frame", type: "button", ariaLabel: VIDEO.play(caption) }, [...link.childNodes]);
    play.addEventListener("click", () => {
      const frame = el("iframe", {
        className: "video-frame", src: `${EMBED}${figure.dataset.video}?autoplay=1&start=${Number(figure.dataset.start) || 0}`, title: VIDEO.title(caption),
        allow: PLAYER.allow, allowFullscreen: true, referrerPolicy: PLAYER.referrer,
      });
      play.replaceWith(frame);
      frame.focus();
    });
    link.replaceWith(play);
  }
}

const ASK = { desktop: "Pick your desktop to see only its steps.", linux: "Pick your Linux version to see only its steps." };
const WAYS = { list: "Ways to do this", id: "way-", panel: "-panel", sync: "waypick" };
let wayGroups = 0;

function tabs(options) {
  const labels = options.map(option => option.dataset.label);
  const key = tabKey(labels);
  const group = `${WAYS.id}${++wayGroups}-`;
  const buttons = labels.map((label, i) => {
    const button = el("button", { className: "way", type: "button", role: "tab", id: `${group}${i}`, textContent: label });
    button.setAttribute("aria-controls", `${group}${i}${WAYS.panel}`);
    return button;
  });
  const list = el("div", { className: "ways-list", role: "tablist", ariaLabel: WAYS.list }, buttons);
  const chooser = el("div", { className: "chooser ways" }, [list]);
  chooser.dataset.key = key;
  options[0].before(chooser);
  chooser.append(...options);
  options.forEach((option, i) => {
    Object.assign(option, { id: `${group}${i}${WAYS.panel}`, role: "tabpanel" });
    option.setAttribute("aria-labelledby", buttons[i].id);
  });
  const slot = label => Math.max(0, labels.indexOf(label));
  const pick = (at, keep) => {
    options.forEach((option, i) => {
      if (i === at) option.removeAttribute("hidden");
      else option.setAttribute("hidden", "until-found");
      option.tabIndex = i === at ? 0 : -1;
      buttons[i].setAttribute("aria-selected", String(i === at));
      buttons[i].tabIndex = option.tabIndex;
    });
    if (!keep) return;
    remember.set(key, labels[at]);
    for (const other of $$(".ways")) {
      if (other !== chooser && other.dataset.key === key) other.dispatchEvent(new CustomEvent(WAYS.sync, { detail: labels[at] }));
    }
  };
  buttons.forEach((button, i) => button.addEventListener("click", () => pick(i, true)));
  list.addEventListener("keydown", event => {
    const next = tabStep(event.key, buttons.indexOf(event.target), buttons.length, modified(event));
    if (next === null) return;
    event.preventDefault();
    pick(next, true);
    buttons[next].focus();
  });
  options.forEach((option, i) => option.addEventListener("beforematch", () => pick(i, true)));
  chooser.addEventListener(WAYS.sync, event => pick(slot(event.detail)));
  const kept = remember.get(key) ?? remember.get(oldTabKey(labels));
  if (kept !== null && remember.get(key) === null) remember.set(key, kept);
  pick(slot(kept));
}

function choosers(scope) {
  const groups = new Map();
  for (const option of $$("article .option", scope)) {
    const previous = option.previousElementSibling;
    const group = previous?.dataset.kind === option.dataset.kind ? groups.get(previous) : [];
    group.push(option);
    groups.set(option, group);
  }
  for (const options of new Set(groups.values())) {
    const kind = options[0].dataset.kind;
    if (kind === TAB) {
      tabs(options);
      continue;
    }
    const labels = options.map(option => option.dataset.label);
    const hint = el("p", { className: "pick-hint", textContent: ASK[kind] });
    const buttons = labels.map(label => el("button", { className: "plate", type: "button", textContent: label }));
    const chooser = el("div", { className: "chooser" }, [el("div", { className: "choices", role: "group", ariaLabel: ASK[kind] }, buttons), hint]);
    options[0].before(chooser);
    chooser.append(...options);
    const pick = label => {
      const known = labels.includes(label);
      options.forEach(option => option.dataset.label === label ? option.removeAttribute("hidden") : option.setAttribute("hidden", "until-found"));
      buttons.forEach(button => button.setAttribute("aria-pressed", String(button.textContent === label)));
      hint.hidden = known;
      if (known) remember.set(kind, label);
    };
    buttons.forEach(button => button.addEventListener("click", () => pick(button.textContent)));
    options.forEach(option => option.addEventListener("beforematch", () => pick(option.dataset.label)));
    pick(remember.get(kind));
  }
}

function search() {
  const input = $("#q");
  const results = $("#results");
  const content = $("#content");
  const links = $$(".nav a");
  if (!input || !results || !content) return;
  let found = [];
  let shown = LIMIT;
  let selected = 0;

  const reset = () => {
    results.replaceChildren();
    results.hidden = true;
    content.hidden = false;
    document.body.classList.remove("searching");
    links.forEach(link => link.classList.remove("match"));
    found = [];
  };

  const render = query => {
    const visible = found.slice(0, shown);
    const urls = new Set(found.map(hit => path(hit.url)));
    links.forEach(link => link.classList.toggle("match", urls.has(path(link.href))));
    document.body.classList.add("searching");
    const count = el("p", { className: "count", textContent: found.length ? `${found.length} ${found.length === 1 ? "answer" : "answers"} for “${query}”` : `Nothing found for “${query}”.` });
    const rows = visible.map((hit, i) => el("a", { className: "result", href: hit.url, id: `hit-${i}`, role: "option" }, [
      el("small", { textContent: hit.meta.section ?? "" }), el("b", { textContent: hit.meta.title }), el("span", { textContent: hit.meta.short ?? "" }),
    ]));
    rows.forEach((row, i) => row.setAttribute("aria-selected", String(i === selected)));
    const more = found.length > shown ? [el("button", { className: "plate", type: "button", textContent: `Show ${found.length - shown} more`, onclick: () => { shown = found.length; render(query); } })] : [];
    const none = found.length ? [] : [el("p", {}, [
      "Try other words, ", el("a", { href: ROOT, textContent: "start from the home page" }), ", or ",
      el("a", { href: `${ROOT}${REPORT}/`, textContent: "tell us what you were looking for" }), ".",
    ])];
    const keys = found.length ? [el("p", { className: "keys" }, [el("span", {}, [el("kbd", { textContent: "↓" }), "Next"]), el("span", {}, [el("kbd", { textContent: "Enter" }), "Open"]), el("span", {}, [el("kbd", { textContent: "Esc" }), "Clear"])])] : [];
    results.replaceChildren(count, el("div", { role: "listbox", ariaLabel: "Answers" }, rows), ...more, ...none, ...keys);
    results.hidden = false;
    content.hidden = true;
  };

  const run = async () => {
    const query = input.value.trim();
    if (!query) return reset();
    const data = await find(query);
    if (data === null || input.value.trim() !== query) return;
    found = data;
    shown = LIMIT;
    selected = 0;
    render(query);
  };

  const move = step => {
    const rows = $$(".result", results);
    if (!rows.length) return;
    selected = (selected + step + rows.length) % rows.length;
    rows.forEach((row, i) => row.setAttribute("aria-selected", String(i === selected)));
    rows[selected].scrollIntoView({ block: "nearest" });
  };

  const keys = {
    ArrowDown: () => move(1),
    ArrowUp: () => move(-1),
    Enter: () => { const row = results.hidden ? null : $$(".result", results)[selected]; if (row) location.href = row.href; },
    Escape: () => { input.value = ""; reset(); },
  };

  input.addEventListener("input", run);
  input.addEventListener("keydown", event => { if (keys[event.key]) { event.preventDefault(); keys[event.key](); } });
  document.addEventListener("keydown", event => {
    const typing = event.target instanceof Element && event.target.closest("input, textarea, [contenteditable]");
    if (event.key === "/" && !typing) { event.preventDefault(); input.focus(); }
  });
}

const NOTE = {
  unsent: "You have an unsent change to this page.",
  sent: "You sent a change to this page. It shows here once it is live.",
  live: "Your change is live.",
  review: "See it on GitHub",
  resume: "Carry on",
  discard: "Throw it away",
  close: "Close",
};

function editAt() {
  const link = $("a.edit");
  if (!link) return;
  const mark = () => {
    const top = narrow.matches ? 0 : $(".body").getBoundingClientRect().top;
    const above = $$("article h2[id], article h3[id]").filter(heading => !heading.closest("[hidden]") && heading.getBoundingClientRect().top < top).at(-1);
    const target = new URL(link.href);
    if (above) target.searchParams.set("at", above.id);
    else target.searchParams.delete("at");
    link.href = target.href;
  };
  for (const kind of ["click", "auxclick", "contextmenu"]) link.addEventListener(kind, mark);
}

async function draftNote() {
  const page = document.body.dataset.page;
  const draft = page && drafts.get(page);
  const article = $("#content article");
  if (!draft || !article) return;
  const live = await liveSource(page);
  const banner = el("div", { className: "draft-note", role: "status" });
  article.before(banner);
  if (live === draft.text || live === draft.landed) {
    drafts.drop(page);
    banner.append(el("p", { textContent: NOTE.live }), el("button", { className: "plate", type: "button", textContent: NOTE.close, onclick: () => banner.remove() }));
    return;
  }
  const discard = () => { drafts.drop(page); banner.remove(); };
  banner.append(
    el("p", { textContent: draft.sent ? NOTE.sent : NOTE.unsent }),
    ...(draft.pr ? [el("a", { className: "plate", href: draft.pr, target: "_blank", rel: "noopener", textContent: NOTE.review })] : []),
    el("a", { className: "plate", href: `${ROOT}edit/?page=${page}`, textContent: NOTE.resume }),
    el("button", { className: "plate", type: "button", textContent: NOTE.discard, onclick: discard }),
  );
}

function menu() {
  const details = $(".menu");
  const sync = () => { details.open = !narrow.matches; };
  sync();
  narrow.addEventListener("change", sync);
}

export function enhance(scope) {
  copyButtons(scope);
  choosers(scope);
  videos(scope);
}

enhance(document);
search();
menu();
editAt();
draftNote();

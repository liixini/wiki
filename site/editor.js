import {
  markdown, read, article, slugify, same, lf, broken, header, values, setField, gap, lineCount, lineStart, orderAfter, tooLong, nameProblem,
  findPages, blockAt, separate, sibling, nest, canSeparate, canSplit, splitTabs, tabStep, modified, tidy, misspelled, spellingList, isCommand, inFence, brokenLinks, changes, difference, stash, unstash, shelve, pictureLine,
  lostPictures, findPictures, pictureProblems, pictureKind, gifFrames, webpAnimated, stripWebp, youtube, badVideos, plainVideos, pngAnimated, ownLine, withoutData,
  sendRequest, sendOutcome, creditProblem, proofShare, mediaFiles, base64Bytes, passMessage, signInUrl,
  PICTURE_LIMITS, PICTURE_SAY, CREDIT_SAY, POSTBOX_PATHS, SEND_KINDS, JSON_TYPE, PASS_KEY, TAB,
} from "./wikitext.js";
import { el, enhance, related, drafts, liveSource } from "./wiki.js";

const NEW = "_template";
const SPELLING = "../vendor/typos-words.csv";
const NEW_KEY = "new:";
const UNNAMED = "untitled";
const LIVE_REFRESH = 180000;
const WAIT = 150;
const LINK_LIMIT = 8;
const SIMILAR_LIMIT = 3;
const CHANGE_LIMIT = 40;
const LINK_OPEN = /\[\[([^[\]\n]*)$/;
const HELP = /\bhelp\b/i;
const MARK = "​";
const PICTURE_WIDTH = 1600;
const PICTURE_MIN_WIDTH = 320;
const QUALITIES = [0.9, 0.82, 0.74, 0.66, 0.58, 0.5];
const SHRINK = 0.8;
const WEBP = "image/webp";
const JPEG = "image/jpeg";
const BACKDROP = "#ffffff";
const DATA = "data:";
const FILE_STEM = /\.[^.]*$/;
const FILE_GAPS = /[-_\s]+/g;
const FULL = ["count", "total"];
const SEND_TIMEOUT = 60000;
const PROOF_WORKER = "./proof.js";
const RECEIPT = ["sent", "pr", "landed"];
const DOWN = { kind: "down" };
const SIGN_IN_WINDOW = "skwd-wiki-sign-in";
const SIGN_IN_FEATURES = "popup,width=620,height=720";
const BEARER = "Bearer ";
const SIGN_IN_WAIT = 60000;
const SAY = {
  editTitle: "Edit this page",
  newTitle: "Write a new page",
  brokenHeader: "The page starts with --- but has no closing --- line. Add it before changing the fields.",
  restored: "Your unsent changes are back. Start over throws them away.",
  sentBefore: "You sent this change already. It shows on the wiki once it is accepted.",
  moved: "This page has changed on the wiki since you started. Check you are not undoing someone else's change, or press Start over to begin from the current page.",
  missing: "That page does not exist, so you are writing a new one.",
  offline: "The page could not be loaded. Check your connection and reload.",
  noRepo: "This wiki has no GitHub repository set, so pages cannot be sent yet.",
  fix: "Fix the problems listed beside the preview before sending.",
  name: "Give the file a name: lowercase words joined by dashes, not already used.",
  askFirst: "Type what your page will answer first.",
  started: "Your page is started. Write the In short line, then the page below it.",
  copied: "Your page is copied and GitHub is open in a new tab. Do these steps there:",
  manual: "Your page could not be copied by itself. Copy it from the box below with Ctrl C, then do these steps in the GitHub tab:",
  again: "Copied again. Paste it in GitHub with Ctrl V.",
  noClipboard: "This browser cannot copy by itself.",
  merged: "The new version of the page is in. Your text is at the bottom: move what you need and delete the rest.",
  kept: "Your earlier text is below. Move what you need, then delete the rest.",
  changed: "That text changed. Look at the list again.",
  more: count => `And ${count} more lines.`,
  placed: title => title ? `Placed after ${title}.` : "Placed at the top.",
  inBlock: names => `You are in the steps for ${names}.`,
  inTab: name => `You are in the ${name} tab.`,
  ways: ["First way", "Second way"],
  split: "The steps are in the first tab now. Type its name, then name the second tab and write its steps.",
  ownSteps: name => `${name} has its own steps now. Write them where the text is selected.`,
  named: "Type the name, then its steps.",
  raised: ({ names, colons }) => `The ${names} block now opens and closes with ${colons} colons, so the new block fits inside it.`,
  linkMissing: target => `The link to "${target}" goes to a page that does not exist.`,
  linkBare: target => `The link to "${target}" needs ../ in front and / at the end to work.`,
  fixTo: target => `Change it to ${target}`,
  line: line => `Line ${line}: `,
  required: { title: "Give the page a title.", section: "Pick a section.", short: "Write the In short line." },
  nameCheck: {
    "": "No other page uses this name.",
    clash: "Another page already uses this name. Change the title or the file name.",
    reserved: "The wiki uses this name itself. Pick another.",
    format: "Use lowercase words joined by dashes.",
    empty: "Type a title to get a file name.",
  },
  fileName: name => `Its file name will be ${name}.md.`,
  noDoor: "Not on the home page",
  top: section => `At the top of ${section}`,
  home: "Home",
  searchLong: "Search shows the In short line. Keep it to one or two sentences so it is quick to read.",
  newDraft: title => `New page: ${title}`,
  untitled: "Untitled",
  tidy: "Tidy",
  ignore: "Ignore",
  ignoreTitle: word => `Stop suggesting changes to ${word} while this editor is open`,
  fixIt: "Fix it",
  suggest: { menu: "Show this menu path in bold:", keys: "Show these keys in bold:", command: "Show this as a command with a Copy button:", spelling: "Check the spelling:" },
  spellingIn: { title: "Check the spelling in the title:", short: "Check the spelling in the In short line:", ask: "Check the spelling in the home page question:", words: "Check the spelling in the search words:" },
  add: { desktop: "Add a desktop", linux: "Add a Linux version", tab: "Add a tab" },
  prompt: { desktop: "Desktop name", linux: "Linux version", tab: "Tab name" },
  step: name => `- Steps for ${name}.`,
  emptyStep: "- The steps go here.",
  report: (title, id) => `If none of this helps, see [${title}](../${id}/).`,
  tooBig: "This draft is too big to keep in this browser, so it is lost if you close the page. Send it to GitHub before you leave.",
  box: {
    button: "Send",
    sending: "Sending…",
    proving: share => `Sending… first a quick check that you are a person, not a spam robot (${share}%).`,
    sent: reviewer => `Sent. ${reviewer[0].toUpperCase()}${reviewer.slice(1)} reviews changes, usually within a few days. Your change is here, and the link works without a GitHub account too:`,
    team: "the wiki team",
    signInSlow: "Sign-in didn't finish. Close the GitHub window and try again, or send without pictures.",
    down: "The wiki's postbox did not answer, so your page was not sent. You can send it through GitHub yourself instead.",
    already: "You sent this version already. Change something to send again.",
    held: reviewer => `Your text is in. The pictures wait until ${reviewer} has looked at them, so the change shows as not ready until then.`,
    signedIn: login => `Signed in as ${login}. Your change will carry your GitHub name.`,
    signedOut: "Signed out.",
  },
  picture: {
    working: "Making the picture ready for the web…",
    describe: "Describe the picture for someone who cannot see it",
    default: "Screenshot",
    added: "Picture added. Your text shows only a short name for it, and the picture itself travels with your page.",
    unusable: name => `${name} is not a picture the wiki can use. Use a PNG, JPEG, GIF or WebP picture.`,
    moving: "Moving pictures cannot be made smaller here.",
    tooDetailed: name => `${name} could not be made small enough. Crop it and try again.`,
    full: "This page cannot take another picture.",
    data: "(picture)",
    firstFrame: "Only the first frame of this moving PNG is kept.",
  },
  video: {
    ask: "Paste the link to the YouTube video",
    added: "Video added. Readers see a play button, and nothing loads from YouTube until they press it.",
    plain: "This YouTube link shows as a plain link. Put it on its own line to show a player.",
    bad: url => `The YouTube link "${url}" does not point to a video, so it shows as a plain link. Copy the link from the Share button under the video.`,
  },
};
const STEP = {
  signIn: ["Sign in if GitHub asks. The first time, it may ask you to make a free account."],
  fork: ["If GitHub says you need to fork the repository first, click ", { key: "Fork this repository" }, ". If your page is gone after that, come back to this tab, click ", { key: "Copy my page again" }, " below and paste again."],
  name: ["The file name box should say ", { name: true }, ". Do not change it. If it is empty, type it in."],
  pasteNew: ["Click in the empty file and press ", { key: "Ctrl V" }, " (", { key: "Cmd V" }, " on a Mac) to put your page in."],
  pasteEdit: ["Click in the page text, press ", { key: "Ctrl A" }, " then ", { key: "Ctrl V" }, " (", { key: "Cmd A" }, " then ", { key: "Cmd V" }, " on a Mac) to put your page in its place."],
  commit: ["Click ", { key: "Commit changes…" }, ". If GitHub asks where to put it, pick “Create a new branch for this commit and start a pull request”, not “Commit directly to the main branch”."],
  propose: ["Click ", { key: "Propose changes" }, " if GitHub shows it."],
  request: ["Click ", { key: "Create pull request" }, ". If a form follows, click ", { key: "Create pull request" }, " again. You are done when GitHub shows your pull request with a number."],
};
const STEPS = {
  edit: [STEP.signIn, STEP.fork, STEP.pasteEdit, STEP.commit, STEP.propose, STEP.request],
  create: [STEP.signIn, STEP.fork, STEP.name, STEP.pasteNew, STEP.commit, STEP.propose, STEP.request],
};
const INSERTS = {
  heading: "\n## A heading\n\n",
  steps: "\n- First step.\n- Next step.\n\n",
  command: "\n```\ncommand here\n```\n\n",
  note: "\n> A note for the reader.\n\n",
  desktop: "\n:::desktop Niri\n- Steps for Niri.\n:::\n\n:::desktop KDE Plasma\n- Steps for KDE Plasma.\n:::\n\n",
  tabs: "\n:::tab First way\n- Steps for the first way.\n:::\n\n:::tab Second way\n- Steps for the second way.\n:::\n\n",
};
const KINDS = {
  how: { door: "How do I…", body: "- First step.\n- Next step.\n- Last step.\n" },
  what: { door: "What can it do?", body: "What it does, in a sentence or two.\n\n## How to use it\n\n- First step.\n" },
  wrong: { door: "Something's wrong", help: true, body: "## Try this first\n\n- First thing to try.\n- Next thing to try.\n\n## Still not working?\n\n" },
};

const $ = id => document.getElementById(id);
const one = (selector, scope = document) => scope.querySelector(selector);
const site = JSON.parse($("site-data").textContent);
const ids = site.pages.map(entry => entry.id);
const repo = document.documentElement.dataset.repo;
const report = document.documentElement.dataset.report;
const md = markdown(window.markdownit, window.markdownitContainer, { lines: true });
const source = $("source");
const mirror = one(".mirror");
const preview = $("preview");
const problems = $("problems");
const note = $("note");
const send = $("send");
const name = $("name");
const nameCheck = $("name-check");
const links = $("link-list");
const menu = $("give-menu");
const giveOwn = $("give-own");
const after = $("after");
const viewTabs = one(".tabs");
const askBar = $("ask-bar");
const askInput = $("ask-input");
const pictureFile = $("picture-file");
const credit = $("credit-name");
const outbox = $("outbox");
const postbox = site.postbox ?? "";
const OUTPUT = document.createElement("canvas").toDataURL(WEBP).startsWith(DATA + WEBP) ? WEBP : JPEG;
const blobs = new Map();
const params = new URLSearchParams(location.search);
const asked = params.get("page") ?? "";
const page = ids.includes(asked) ? asked : "";
const wanted = params.get("new") ?? "";
const field = key => one(`[data-key="${key}"]`);
const TEXT_FIELDS = ["title", "short", "ask", "words"];
let original = "";
let basis = "";
let live = null;
let slotKey = null;
let head = "";
let ready = false;
let words = null;
const ignoredWords = new Set();
let named = false;
let pasted = "";
let fresh = null;
let neighbours = [];
let current = null;
let linkAt = null;
let linkHits = [];
let linkPick = 0;
let linkShut = -1;
let timer;
let searching;
let stored = new Map();
let pendingAsk = null;
let homeless = false;
let sending = false;
let sentText = null;
let signedIn = readPass();
let signInTimer;

const say = text => { note.textContent = text; };

function readPass() {
  try {
    const kept = JSON.parse(sessionStorage.getItem(PASS_KEY));
    return kept && kept.exp > Date.now() ? kept : null;
  } catch {
    return null;
  }
}

function keepPass(found) {
  signedIn = found;
  try {
    if (found) sessionStorage.setItem(PASS_KEY, JSON.stringify(found));
    else sessionStorage.removeItem(PASS_KEY);
  } catch {}
}

function showAccount() {
  $("account").hidden = !postbox;
  $("sign-in").hidden = Boolean(signedIn);
  $("sign-in-why").hidden = Boolean(signedIn);
  $("signed-in").hidden = !signedIn;
  $("sign-out").hidden = !signedIn;
  $("signed-login").textContent = signedIn?.login ?? "";
  $("credit-field").hidden = !postbox || Boolean(signedIn);
}

function signIn() {
  clearTimeout(signInTimer);
  signInTimer = setTimeout(() => say(SAY.box.signInSlow), SIGN_IN_WAIT);
  window.open(signInUrl(postbox, location.origin), SIGN_IN_WINDOW, SIGN_IN_FEATURES);
}
const text = () => head + unstash(source.value, stored);
const shown = n => new RegExp(`picture:${n}(?!\\d)`).test(source.value);
const looks = () => head + unstash(source.value, new Map([...stored].filter(([n]) => shown(n)).flatMap(([n, uri]) => {
  const url = blobUrl(uri);
  return url ? [[n, url]] : [];
})));
const nameOk = () => page || !nameProblem(name.value, ids);
const canon = (options, value) => options.find(option => same(option) === same(value ?? ""));
const schedule = () => { clearTimeout(timer); timer = setTimeout(render, WAIT); };

function options(select, entries, value) {
  const known = entries.some(([option]) => option === value);
  const all = known || !value ? entries : [...entries, [value, value]];
  select.replaceChildren(...all.map(([option, label]) => el("option", { value: option, textContent: label })));
  select.value = value;
}

function fillFields() {
  const found = values(head);
  for (const key of TEXT_FIELDS) field(key).value = found[key] ?? "";
  options(field("section"), site.sections.map(section => [section, section]), canon(site.sections, found.section) ?? found.section ?? "");
  const door = canon(site.doors, found.door) ?? found.door ?? "";
  options(field("door"), [["", SAY.noDoor], ...site.doors.map(each => [each, each])], door);
  $("ask-field").hidden = !door;
}

const locked = () => !head && broken(source.value);
function freeKey(base, own) {
  let key = base;
  for (let n = 2; key !== own && drafts.get(key); n++) key = `${base}-${n}`;
  return key;
}

const draftKey = () => page || freeKey(`${NEW_KEY}${name.value || UNNAMED}`, slotKey);

function editField(event) {
  if (locked()) {
    fillFields();
    return say(SAY.brokenHeader);
  }
  const { key } = event.target.dataset;
  const value = event.target.value;
  const found = values(head);
  const ask = found.ask ?? "";
  if (key === "title" && ((ask && ask === found.title) || (!ask && found.door))) {
    head = setField(head, "ask", value);
    field("ask").value = value;
  }
  if (key === "door") {
    $("ask-field").hidden = !value;
    if (value && !ask) {
      head = setField(head, "ask", found.title ?? "");
      field("ask").value = found.title ?? "";
    }
  }
  head = setField(head, key, value);
  schedule();
}

function draftOf(whole, receipt) {
  return { base: basis, text: whole, ...(!page && { name: name.value, named }), ...receipt };
}

const receiptOf = draft => Object.fromEntries(RECEIPT.filter(key => key in draft).map(key => [key, draft[key]]));

function keep(key, draft) {
  const kept = drafts.set(key, draft);
  if (!kept) drafts.drop(key);
  if (!kept && !homeless) say(SAY.tooBig);
  homeless = !kept;
}

function save() {
  if (!ready) return;
  const whole = text();
  const key = draftKey();
  const previous = slotKey ?? key;
  const before = drafts.get(previous);
  if (previous !== key) drafts.drop(previous);
  slotKey = key;
  if (whole === original) return drafts.drop(key);
  keep(key, draftOf(whole, before?.sent && before.text === whole ? receiptOf(before) : {}));
}

function blobUrl(uri) {
  if (!blobs.has(uri)) {
    const [meta, data] = uri.split(",");
    try {
      blobs.set(uri, URL.createObjectURL(new Blob([base64Bytes(data)], { type: meta.slice(DATA.length, meta.indexOf(";")) })));
    } catch {
      return null;
    }
  }
  return blobs.get(uri);
}

function dropUnusedBlobs(body) {
  for (const [uri, url] of blobs) {
    if (body.includes(uri)) continue;
    URL.revokeObjectURL(url);
    blobs.delete(uri);
  }
}

function forgetBlobs() {
  for (const url of blobs.values()) URL.revokeObjectURL(url);
  blobs.clear();
}

function replace(from, to, insert, target = source) {
  target.focus();
  target.setSelectionRange(from, to);
  const done = document.execCommand?.(insert ? "insertText" : "delete", false, insert);
  if (!done) target.setRangeText(insert, from, to, "end");
  return done;
}

function apply({ text: next, select }) {
  const change = difference(source.value, next);
  replace(change.from, change.to, change.text);
  source.setSelectionRange(...select);
  render();
  showBlock();
}

function showProblems(list) {
  problems.replaceChildren(...list.map(problem => {
    const item = el("li", { textContent: (problem.line ? SAY.line(problem.line) : "") + problem.message });
    if (problem.fix) item.append(" ", el("button", { className: "chip", type: "button", textContent: SAY.fixIt, title: SAY.fixTo(problem.fix.after), onclick: () => tidyUp(problem.fix) }));
    return item;
  }));
  problems.hidden = !list.length;
}

function showSuggestions(list) {
  one(".suggestion-list").replaceChildren(...list.map(item => el("li", {}, [
    `${item.field ? SAY.spellingIn[item.field] : SAY.suggest[item.kind]} `, el("code", { textContent: item.before }),
    ...(item.choices ?? [item.after]).flatMap(choice => [" ", el("button", {
      className: "chip", type: "button", textContent: item.choices ? choice : SAY.tidy, title: item.choices ? SAY.fixTo(choice) : choice, onclick: () => tidyUp({ ...item, after: choice }),
    })]),
    ...(item.choices ? [" ", el("button", { className: "chip", type: "button", textContent: SAY.ignore, title: SAY.ignoreTitle(item.before), onclick: () => ignoreWord(item.before) })] : []),
  ])));
  $("suggestions").hidden = !list.length;
}

function ignoreWord(word) {
  ignoredWords.add(word.toLowerCase());
  render();
}

function fieldMisspellings() {
  return TEXT_FIELDS.filter(key => !field(key).closest("[hidden]"))
    .flatMap(key => misspelled(field(key).value, words, ignoredWords).map(item => ({ ...item, field: key })));
}

function tidyUp({ from, to, before, after: insert, kind, field: key }) {
  const target = key ? field(key) : source;
  if (target.value.slice(from, to) !== before) {
    say(SAY.changed);
    return render();
  }
  if (kind === "command") pasted = "";
  if (!replace(from, to, insert, target) && key) target.dispatchEvent(new Event("input"));
  render();
}

const sorted = entries => entries.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
const neighboursIn = section => sorted(site.pages.filter(entry => entry.section === section && entry.id !== page));
const orderIn = (section, index) => {
  const list = neighboursIn(section);
  return orderAfter(list.map(entry => entry.order), index ?? list.length - 1);
};

function placement(result) {
  const section = canon(site.sections, result.section);
  const self = { title: result.title || SAY.untitled, section, order: result.order, self: true };
  const others = site.pages.filter(entry => entry.id !== page);
  const everyone = section ? [...others, self] : others;
  $("side-look").replaceChildren(el("a", { textContent: SAY.home }), ...site.sections.flatMap(each => {
    const items = sorted(everyone.filter(entry => entry.section === each));
    if (!items.length) return [];
    return [el("h2", { textContent: each }), ...items.map(entry => {
      const link = el("a", { textContent: entry.title });
      if (entry.self) link.setAttribute("aria-current", "page");
      return link;
    })];
  }));
  neighbours = neighboursIn(section);
  const position = sorted([...neighbours, self]).indexOf(self) - 1;
  after.replaceChildren(el("option", { value: "-1", textContent: SAY.top(section ?? "") }), ...neighbours.map((entry, i) => el("option", { value: String(i), textContent: entry.title })));
  after.value = String(position);
  after.disabled = !section;
}

function searchCard(result) {
  const card = el("div", { className: "result" }, [
    el("small", { textContent: result.section }), el("b", { textContent: result.title }), el("span", { textContent: result.short }),
  ]);
  $("search-look").replaceChildren(card, ...(tooLong(result.short) ? [el("p", { className: "hint", textContent: SAY.searchLong })] : []));
}

function checkName(result) {
  if (page) return;
  if (!named) name.value = slugify(result?.title ?? values(head).title ?? "");
  const problem = nameProblem(name.value, ids);
  nameCheck.hidden = false;
  nameCheck.textContent = SAY.nameCheck[problem];
  nameCheck.classList.toggle("bad", Boolean(problem));
}

function render() {
  clearTimeout(timer);
  if (!ready) return;
  const bodyAt = lineCount(head);
  const found = [];
  const result = read(looks(), site, md, (line, message, key) => found.push(key ? { line: 0, message: SAY.required[key] } : { line: Math.max(0, line - bodyAt), message }));
  const body = unstash(source.value, stored);
  const blocking = [
    ...found,
    ...lostPictures(source.value, stored).map(lost => ({ line: lost.line, message: PICTURE_SAY.lost(lost) })),
    ...pictureProblems(findPictures(body)).map(problem => ({ line: lineCount(body.slice(0, problem.item.from)) + 1, message: PICTURE_SAY[problem.kind](problem) })),
  ];
  const broken = brokenLinks(source.value, site.pages).map(link => ({
    line: link.line,
    message: link.known ? SAY.linkBare(link.target) : SAY.linkMissing(link.target),
    fix: link.fix && { from: link.from, to: link.to, before: link.target, after: link.fix },
  }));
  const videos = [
    ...badVideos(source.value).map(video => ({ line: video.line, message: SAY.video.bad(video.url) })),
    ...plainVideos(md, source.value).map(video => ({ line: video.line, message: SAY.video.plain })),
  ];
  dropUnusedBlobs(body);
  showProblems([...blocking, ...broken, ...videos]);
  showSuggestions([...fieldMisspellings(), ...[...tidy(source.value, pasted), ...misspelled(source.value, words, ignoredWords)].sort((a, b) => a.from - b.from)]);
  if (result) {
    preview.innerHTML = article(result);
    enhance(preview);
    placement(result);
    searchCard(result);
  }
  checkName(result);
  const creditSays = postbox && !signedIn ? CREDIT_SAY[creditProblem(credit.value.trim())] ?? "" : "";
  $("credit-check").textContent = creditSays;
  $("credit-check").hidden = !creditSays;
  const already = sentText !== null && sentText === text();
  send.disabled = sending || already || !repo || blocking.length > 0 || !nameOk() || Boolean(creditSays);
  send.title = !repo ? SAY.noRepo : blocking.length ? SAY.fix : !nameOk() ? SAY.name : already ? SAY.box.already : creditSays;
  save();
}

function caretMark(offset) {
  const marker = el("span", { textContent: MARK });
  mirror.replaceChildren(source.value.slice(0, offset), marker, source.value.slice(offset));
  return marker;
}

function moveTo(line) {
  const offset = lineStart(source.value, Math.max(0, line));
  source.focus({ preventScroll: true });
  source.setSelectionRange(offset, offset);
  source.scrollTop = caretMark(offset).offsetTop - parseFloat(getComputedStyle(source).paddingTop);
  source.scrollIntoView({ block: "nearest" });
  showBlock();
}

function showBlock() {
  current = ready ? blockAt(source.value, source.selectionStart) : null;
  $("block-bar").hidden = !current;
  if (!current) return closeMenu();
  const names = current.info || SAY.untitled;
  $("block-name").textContent = current.kind === TAB ? SAY.inTab(names) : SAY.inBlock(names);
  giveOwn.hidden = !canSeparate(current);
  $("split-tabs").hidden = !canSplit(source.value, current);
  $("add-sibling").textContent = SAY.add[current.kind];
}

function openMenu() {
  menu.replaceChildren(...current.names.map(each => el("button", { type: "button", role: "menuitem", tabIndex: -1, textContent: each, onclick: () => giveTo(each) })));
  menu.hidden = false;
  giveOwn.setAttribute("aria-expanded", "true");
  menu.firstChild.focus();
}

function closeMenu(refocus) {
  if (menu.hidden) return;
  menu.hidden = true;
  giveOwn.setAttribute("aria-expanded", "false");
  if (refocus) giveOwn.focus();
}

function giveTo(each) {
  closeMenu();
  const block = blockAt(source.value, source.selectionStart);
  if (!block) return;
  apply(separate(source.value, block, each, SAY.step(each)));
  say(SAY.ownSteps(each));
}

function addSibling() {
  const block = blockAt(source.value, source.selectionStart);
  if (!block) return;
  apply(sibling(source.value, block, SAY.prompt[block.kind], SAY.emptyStep));
  say(SAY.named);
}

function splitIntoTabs() {
  const block = blockAt(source.value, source.selectionStart);
  if (!block || !canSplit(source.value, block)) return;
  const result = splitTabs(source.value, block, SAY.ways, SAY.emptyStep);
  apply(result);
  say([SAY.split, ...result.raised.map(SAY.raised)].join(" "));
}

function ask(label, value) {
  finishAsk(null);
  $("ask-label").textContent = label;
  askInput.value = value;
  askBar.hidden = false;
  askInput.focus();
  askInput.select();
  return new Promise(resolve => { pendingAsk = resolve; });
}

function finishAsk(answer) {
  const resolve = pendingAsk;
  pendingAsk = null;
  askBar.hidden = true;
  resolve?.(answer);
}

function closeAsk(answer) {
  finishAsk(answer);
  source.focus();
}

const dataUri = blob => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

async function encode(bitmap, name) {
  const canvas = document.createElement("canvas");
  for (let width = Math.min(bitmap.width, PICTURE_WIDTH); width >= Math.min(bitmap.width, PICTURE_MIN_WIDTH); width *= SHRINK) {
    canvas.width = Math.round(width);
    canvas.height = Math.max(1, Math.round(bitmap.height * width / bitmap.width));
    const context = canvas.getContext("2d");
    if (OUTPUT === JPEG) {
      context.fillStyle = BACKDROP;
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of QUALITIES) {
      const blob = await new Promise(resolve => canvas.toBlob(resolve, OUTPUT, quality));
      if (blob && blob.size <= PICTURE_LIMITS.bytes) return { blob, type: OUTPUT.slice(OUTPUT.indexOf("/") + 1) };
    }
  }
  return { problem: SAY.picture.tooDetailed(name) };
}

async function prepare(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = pictureKind(bytes);
  if ((kind === "gif" && gifFrames(bytes) > 1) || (kind === "webp" && webpAnimated(bytes))) {
    const kept = kind === "webp" ? stripWebp(bytes) : bytes;
    if (kept.length > PICTURE_LIMITS.bytes) return { problem: `${SAY.picture.moving} ${PICTURE_SAY.big({ bytes: kept.length })}` };
    return { blob: new Blob([kept], { type: `image/${kind}` }), type: kind };
  }
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return { problem: SAY.picture.unusable(file.name) };
  try {
    const made = await encode(bitmap, file.name);
    return kind === "png" && pngAnimated(bytes) ? { ...made, note: SAY.picture.firstFrame } : made;
  } finally {
    bitmap.close();
  }
}

const describe = name => name.replace(FILE_STEM, "").replace(FILE_GAPS, " ").trim() || SAY.picture.default;

async function addPictures(files, pasted) {
  for (const file of files) {
    const from = source.selectionStart;
    const to = source.selectionEnd;
    say(SAY.picture.working);
    const made = await prepare(file);
    if (made.problem) {
      say(made.problem);
      continue;
    }
    const full = pictureProblems([...findPictures(unstash(source.value, stored)), { type: made.type, bytes: made.blob.size }]).find(problem => FULL.includes(problem.kind));
    if (full) {
      say(`${SAY.picture.full} ${PICTURE_SAY[full.kind](full)}`);
      continue;
    }
    const uri = await dataUri(made.blob);
    const words = await ask(SAY.picture.describe, pasted ? SAY.picture.default : describe(file.name));
    if (words === null) {
      say("");
      continue;
    }
    const kept = shelve(uri, source.value, stored);
    stored = kept.pictures;
    if (!blobs.has(uri)) blobs.set(uri, URL.createObjectURL(made.blob));
    apply(ownLine(source.value, from, to, pictureLine(words || SAY.picture.default, kept.token)));
    say(made.note ? `${SAY.picture.added} ${made.note}` : SAY.picture.added);
  }
}

async function addVideo() {
  const from = source.selectionStart;
  const to = source.selectionEnd;
  const link = await ask(SAY.video.ask, "");
  if (!link) return;
  if (!youtube(link)?.id) return say(SAY.video.bad(link));
  apply(ownLine(source.value, from, to, link));
  say(SAY.video.added);
}

const ADDS = { picture: () => pictureFile.click(), video: addVideo };

function insert(kind) {
  const result = nest(source.value, source.selectionStart, source.selectionEnd, INSERTS[kind]);
  apply(result);
  say(result.raised.map(SAY.raised).join(" "));
}

function closeLinks() {
  links.hidden = true;
  linkAt = null;
  source.setAttribute("aria-expanded", "false");
  source.removeAttribute("aria-activedescendant");
}

function showLinks() {
  links.replaceChildren(...linkHits.map((entry, i) => {
    const option = el("li", { id: `link-${i}`, role: "option" }, [el("b", { textContent: entry.title }), el("small", { textContent: entry.section })]);
    option.setAttribute("aria-selected", String(i === linkPick));
    option.addEventListener("mousedown", event => event.preventDefault());
    option.addEventListener("click", () => pickLink(i));
    return option;
  }));
  const marker = caretMark(source.selectionStart);
  links.style.setProperty("--caret-y", `${marker.offsetTop + marker.offsetHeight - source.scrollTop}px`);
  links.hidden = false;
  source.setAttribute("aria-expanded", "true");
  source.setAttribute("aria-activedescendant", `link-${linkPick}`);
}

function updateLinks() {
  const caret = source.selectionStart;
  const match = caret === source.selectionEnd && source.value.slice(0, caret).match(LINK_OPEN);
  const from = match ? caret - match[0].length : -1;
  if (from !== linkShut) linkShut = -1;
  if (!match || from === linkShut) return closeLinks();
  if (linkAt?.query !== match[1]) linkPick = 0;
  linkAt = { from, query: match[1] };
  linkHits = findPages(site.pages, match[1]).slice(0, LINK_LIMIT);
  if (!linkHits.length) return closeLinks();
  showLinks();
}

function pickLink(i) {
  const entry = linkHits[i];
  replace(linkAt.from, source.selectionStart, `[${entry.title}](../${entry.id}/)`);
  closeLinks();
  render();
}

const LINK_KEYS = {
  ArrowDown: () => { linkPick = (linkPick + 1) % linkHits.length; showLinks(); },
  ArrowUp: () => { linkPick = (linkPick - 1 + linkHits.length) % linkHits.length; showLinks(); },
  Enter: () => pickLink(linkPick),
  Escape: () => { linkShut = linkAt.from; closeLinks(); },
};

function selectTab(tab) {
  for (const each of viewTabs.querySelectorAll('[role="tab"]')) {
    const chosen = each === tab;
    each.setAttribute("aria-selected", String(chosen));
    each.tabIndex = chosen ? 0 : -1;
    $(each.getAttribute("aria-controls")).hidden = !chosen;
  }
  tab.focus();
}

const part = piece => typeof piece === "string" ? piece
  : piece.key ? el("kbd", { textContent: piece.key })
  : el("code", { textContent: `${name.value}.md` });

function help(lead, steps, whole) {
  const box = $("send-help");
  one(".howto-lead", box).textContent = lead;
  one(".howto-steps", box).replaceChildren(...steps.map(step => el("li", {}, step.map(part))));
  const manual = $("manual-copy");
  manual.hidden = !whole;
  box.hidden = false;
  box.scrollIntoView({ block: "nearest" });
  say("");
  if (whole) {
    manual.value = whole;
    manual.select();
  }
}

const copy = whole => navigator.clipboard ? navigator.clipboard.writeText(whole) : Promise.reject(new Error(SAY.noClipboard));

function copyThenOpen(whole, url, steps) {
  const copied = copy(whole);
  window.open(url, "_blank", "noopener");
  copied.then(() => help(SAY.copied, steps), () => help(SAY.manual, steps, whole));
}

function copyAgain() {
  const whole = text();
  copy(whole).then(() => say(SAY.again), () => help(SAY.manual, page ? STEPS.edit : STEPS.create, whole));
}

function markSent(whole, receipt = {}) {
  slotKey = draftKey();
  keep(slotKey, draftOf(whole, { sent: true, ...receipt }));
}

function viaGitHub(whole) {
  outbox.hidden = true;
  if (page) {
    copyThenOpen(whole, `${repo}/edit/main/pages/${page}.md`, STEPS.edit);
  } else {
    copyThenOpen(whole, `${repo}/new/main/pages?filename=${encodeURIComponent(`${name.value}.md`)}`, STEPS.create);
  }
  markSent(whole);
}

function showOutbox(lead, { pr = "", fallback = false, offerSignIn = false } = {}) {
  one(".outbox-lead", outbox).textContent = lead;
  $("outbox-sign-in").hidden = !offerSignIn;
  $("outbox-pr").href = pr;
  $("outbox-pr").hidden = !pr;
  $("via-github").hidden = !fallback;
  outbox.hidden = false;
  outbox.scrollIntoView({ block: "nearest" });
}

function prove(proof) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(PROOF_WORKER, import.meta.url), { type: "module" });
    worker.addEventListener("message", ({ data }) => {
      if (data.nonce === undefined) return say(SAY.box.proving(proofShare(data.tries, proof.bits)));
      worker.terminate();
      resolve(data.nonce);
    });
    worker.addEventListener("error", error => {
      worker.terminate();
      reject(error);
    });
    say(SAY.box.proving(0));
    worker.postMessage(proof);
  });
}

async function throughPostbox(whole, base) {
  const issued = await fetch(postbox + POSTBOX_PATHS.challenge, { cache: "no-store", signal: AbortSignal.timeout(SEND_TIMEOUT) });
  if (!issued.ok) return sendOutcome(issued.status, await issued.json().catch(() => ({})));
  const proof = await issued.json();
  const nonce = await prove(proof);
  say(SAY.box.sending);
  const request = sendRequest({ kind: page ? SEND_KINDS.edit : SEND_KINDS.new, page: page || name.value, name: signedIn ? "" : credit.value, base, text: whole, challenge: proof.challenge, nonce });
  signedIn = readPass();
  const headers = { "Content-Type": JSON_TYPE, ...(signedIn && { Authorization: BEARER + signedIn.pass }) };
  const response = await fetch(postbox + POSTBOX_PATHS.send, { method: "POST", headers, body: JSON.stringify(request), signal: AbortSignal.timeout(SEND_TIMEOUT) });
  return sendOutcome(response.status, await response.json().catch(() => ({})));
}

const AFTER = {
  sent: async ({ pr, held, reviewer }, whole) => {
    say("");
    sentText = whole;
    render();
    const team = reviewer || SAY.box.team;
    showOutbox(held ? SAY.box.held(team) : SAY.box.sent(team), { pr });
    markSent(whole, { pr, landed: (await mediaFiles(whole)).text });
  },
  stale: ({ current }) => showStale(current),
  refused: ({ message }) => say(message),
  signIn: ({ message }) => {
    say("");
    showOutbox(message, { offerSignIn: true });
  },
  closed: ({ message }) => {
    say("");
    showOutbox(message, { fallback: true });
  },
  down: () => {
    say("");
    showOutbox(SAY.box.down, { fallback: true });
  },
};

async function post(whole, base) {
  sending = true;
  send.disabled = true;
  say(SAY.box.sending);
  const outcome = await throughPostbox(whole, base).catch(() => DOWN);
  sending = false;
  render();
  await AFTER[outcome.kind](outcome, whole);
}

function deliver(base = basis) {
  $("stale").hidden = true;
  outbox.hidden = true;
  const whole = text();
  if (postbox) return post(whole, base);
  viaGitHub(whole);
}

function showStale(latest) {
  fresh = latest;
  const list = changes(basis, latest);
  const rows = list.slice(0, CHANGE_LIMIT).map(change => el("li", { className: change.added ? "added" : "removed" }, [el(change.added ? "ins" : "del", { textContent: withoutData(change.text, SAY.picture.data) })]));
  const more = list.length > CHANGE_LIMIT ? [el("li", { className: "more", textContent: SAY.more(list.length - CHANGE_LIMIT) })] : [];
  $("stale-list").replaceChildren(...rows, ...more);
  $("stale").hidden = false;
  $("stale").scrollIntoView({ block: "nearest" });
  say("");
}

async function refreshLive() {
  if (!page || !ready) return;
  const latest = await liveSource(page);
  if (latest !== null) live = latest;
}

function sendToGitHub() {
  $("send-help").hidden = true;
  outbox.hidden = true;
  const latest = live ?? original;
  if (page && latest !== basis) return showStale(latest);
  deliver();
  refreshLive();
}

function startFromLive() {
  const mine = source.value;
  const next = header(fresh);
  const prior = values(header(basis).head);
  const edited = values(head);
  const keys = new Set([...Object.keys(prior), ...Object.keys(edited)]);
  head = [...keys].filter(key => prior[key] !== edited[key]).reduce((merged, key) => setField(merged, key, edited[key] ?? ""), next.head);
  original = fresh;
  basis = fresh;
  live = fresh;
  const shown = stash(`${next.body.trimEnd()}\n\n${SAY.kept}\n\n${mine}`, stored);
  stored = shown.pictures;
  replace(0, source.value.length, shown.text);
  fillFields();
  $("stale").hidden = true;
  render();
  say(SAY.merged);
}

function settleDrafts() {
  const old = drafts.get(NEW);
  if (old) {
    const kept = old.name || slugify(values(header(old.text ?? "").head).title) || UNNAMED;
    drafts.set(freeKey(NEW_KEY + kept, null), { ...old, name: kept });
    drafts.drop(NEW);
  }
  for (const id of drafts.list()) {
    if (id.startsWith(NEW_KEY) && drafts.get(id)?.sent && ids.includes(id.slice(NEW_KEY.length))) drafts.drop(id);
  }
}

function showDrafts() {
  const list = drafts.list().map(id => {
    const isNew = id.startsWith(NEW_KEY);
    const label = isNew ? SAY.newDraft(values(header(drafts.get(id)?.text ?? "").head).title || SAY.untitled) : site.pages.find(entry => entry.id === id)?.title ?? id;
    const href = isNew ? `./?new=${encodeURIComponent(id.slice(NEW_KEY.length))}` : `./?page=${encodeURIComponent(id)}`;
    return el("li", {}, [el("a", { href, textContent: label })]);
  });
  one(".drafts-count").textContent = String(list.length);
  one(".drafts-list").replaceChildren(...list);
  $("drafts").hidden = !list.length;
}

async function similar() {
  const question = $("question-text").value.trim();
  const id = slugify(question);
  $("question-name").textContent = question ? `${SAY.fileName(id)} ${SAY.nameCheck[nameProblem(id, ids)]}` : "";
  if (!question) {
    $("similar").hidden = true;
    return;
  }
  const hits = await related(question, SIMILAR_LIMIT).catch(() => null);
  if (hits === null || $("question-text").value.trim() !== question) return;
  one(".similar-list").replaceChildren(...hits.map(hit => el("a", { className: "result", href: hit.url, target: "_blank", rel: "noopener" }, [
    el("small", { textContent: hit.meta.section ?? "" }), el("b", { textContent: hit.meta.title }), el("span", { textContent: hit.meta.short ?? "" }),
  ])));
  $("similar").hidden = !hits.length;
}

function showViews(on) {
  one(".views").hidden = !on;
  one(".guide").hidden = on;
}

function askFirst() {
  ready = false;
  showViews(false);
  $("question").hidden = false;
  $("compose").hidden = true;
  $("question-text").focus();
  similar();
}

function choose(key) {
  const question = $("question-text").value.trim();
  if (!question) {
    say(SAY.askFirst);
    return $("question-text").focus();
  }
  const kind = KINDS[key];
  const start = header(original);
  const section = (kind.help && site.sections.find(each => HELP.test(each))) || canon(site.sections, values(start.head).section) || site.sections[0];
  const door = canon(site.doors, kind.door) ?? "";
  const set = { title: question, ask: question, door, section, short: "", words: "", order: String(orderIn(section)) };
  head = Object.entries(set).reduce((next, [each, value]) => setField(next, each, value), start.head);
  const target = site.pages.find(entry => entry.id === report);
  source.value = kind.body + (kind.help && target ? `${SAY.report(target.title, target.id)}\n` : "");
  $("question").hidden = true;
  $("compose").hidden = false;
  showViews(true);
  ready = true;
  fillFields();
  render();
  field("short").focus();
  say(SAY.started);
}

function jumpTo(at) {
  const heading = at && preview.querySelector(`[id="${CSS.escape(at)}"]`);
  if (heading?.dataset.line) moveTo(Number(heading.dataset.line) - gap(head));
}

function load(whole) {
  const parts = header(lf(whole));
  const shown = stash(parts.body);
  head = parts.head;
  source.value = shown.text;
  stored = shown.pictures;
  fillFields();
}

async function loadSpelling() {
  try {
    const response = await fetch(SPELLING);
    if (!response.ok) return;
    words = spellingList(await response.text());
  } catch {
    return;
  }
  render();
}

async function start() {
  loadSpelling();
  $("editor-title").textContent = page ? SAY.editTitle : SAY.newTitle;
  $("name-field").hidden = Boolean(page);
  showAccount();
  if (postbox) send.textContent = SAY.box.button;
  settleDrafts();
  showDrafts();
  try {
    const response = await fetch(`../source/${page || NEW}.md`, { cache: "no-store" });
    if (!response.ok) throw new Error(String(response.status));
    original = lf(await response.text());
  } catch {
    say(SAY.offline);
    return;
  }
  const draft = page ? drafts.get(page) : wanted && drafts.get(NEW_KEY + wanted);
  basis = draft?.base ?? original;
  slotKey = draft ? (page || NEW_KEY + wanted) : null;
  if (draft && !page) {
    name.value = draft.name ?? wanted;
    named = Boolean(draft.named);
  }
  load(draft?.text ?? original);
  if (!page && !draft) {
    askFirst();
    say(!repo ? SAY.noRepo : asked ? SAY.missing : "");
    return;
  }
  ready = true;
  if (draft?.pr) sentText = draft.text;
  if (asked && !page) say(SAY.missing);
  else if (page && draft && draft.base !== original) say(SAY.moved);
  else if (draft?.pr) showOutbox(SAY.sentBefore, { pr: draft.pr });
  else if (draft?.sent) say(SAY.sentBefore);
  else if (draft) say(SAY.restored);
  if (!repo) say(SAY.noRepo);
  showViews(true);
  render();
  jumpTo(params.get("at"));
  refreshLive();
}

source.addEventListener("input", () => { schedule(); updateLinks(); showBlock(); });
source.addEventListener("paste", event => {
  const files = [...(event.clipboardData?.files ?? [])];
  if (files.length && !event.clipboardData.getData("text/plain")) {
    event.preventDefault();
    addPictures(files, true);
    return;
  }
  const clip = event.clipboardData?.getData("text/plain").trim() ?? "";
  pasted = isCommand(clip) && !inFence(source.value, source.selectionStart) ? clip : "";
});
source.addEventListener("dragover", event => {
  if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
});
source.addEventListener("drop", event => {
  const files = [...(event.dataTransfer?.files ?? [])];
  if (!files.length) return;
  event.preventDefault();
  addPictures(files, false);
});
source.addEventListener("keydown", event => {
  if (links.hidden || !LINK_KEYS[event.key]) return;
  event.preventDefault();
  LINK_KEYS[event.key]();
});
for (const kind of ["keyup", "mouseup"]) source.addEventListener(kind, () => { showBlock(); updateLinks(); });
source.addEventListener("focus", showBlock);
source.addEventListener("blur", closeLinks);
source.addEventListener("scroll", () => { if (!links.hidden) showLinks(); });
for (const input of document.querySelectorAll(".fields [data-key]")) input.addEventListener(input.tagName === "SELECT" ? "change" : "input", editField);
name.addEventListener("input", () => { named = true; render(); });
send.addEventListener("click", sendToGitHub);
addEventListener("focus", refreshLive);
setInterval(refreshLive, LIVE_REFRESH);
$("stale-send").addEventListener("click", () => deliver(fresh));
$("via-github").addEventListener("click", () => viaGitHub(text()));
credit.addEventListener("input", render);
$("sign-in").addEventListener("click", signIn);
$("outbox-sign-in").addEventListener("click", signIn);
$("sign-out").addEventListener("click", () => {
  keepPass(null);
  showAccount();
  say(SAY.box.signedOut);
  render();
});
addEventListener("message", event => {
  const found = postbox && passMessage(event, new URL(postbox).origin);
  if (!found) return;
  clearTimeout(signInTimer);
  keepPass(found);
  showAccount();
  outbox.hidden = true;
  say(SAY.box.signedIn(found.login));
  render();
});
$("copy-again").addEventListener("click", copyAgain);
$("stale-merge").addEventListener("click", startFromLive);
$("reset").addEventListener("click", () => {
  drafts.drop(slotKey ?? draftKey());
  slotKey = null;
  basis = original;
  load(original);
  name.value = "";
  named = false;
  pasted = "";
  forgetBlobs();
  closeAsk(null);
  $("stale").hidden = true;
  $("send-help").hidden = true;
  outbox.hidden = true;
  sentText = null;
  say("");
  showDrafts();
  if (page) render();
  else askFirst();
});
$("question-text").addEventListener("input", () => { clearTimeout(searching); searching = setTimeout(similar, WAIT); });
$("question-text").addEventListener("keydown", event => { if (event.key === "Enter") one(".kinds button").focus(); });
one(".kinds").addEventListener("click", event => {
  const button = event.target.closest("[data-kind]");
  if (button) choose(button.dataset.kind);
});
one(".inserts").addEventListener("click", event => {
  const button = event.target.closest("[data-insert]");
  if (button) insert(button.dataset.insert);
  const add = event.target.closest("[data-add]");
  if (add) ADDS[add.dataset.add]();
});
pictureFile.addEventListener("change", () => {
  const files = [...pictureFile.files];
  pictureFile.value = "";
  addPictures(files, false);
});
askBar.addEventListener("submit", event => {
  event.preventDefault();
  closeAsk(askInput.value.trim());
});
$("ask-cancel").addEventListener("click", () => closeAsk(null));
askInput.addEventListener("keydown", event => { if (event.key === "Escape") closeAsk(null); });
giveOwn.addEventListener("click", () => (menu.hidden ? openMenu() : closeMenu()));
$("add-sibling").addEventListener("click", addSibling);
$("split-tabs").addEventListener("click", splitIntoTabs);
menu.addEventListener("keydown", event => {
  const items = [...menu.children];
  const at = items.indexOf(document.activeElement);
  const keys = {
    ArrowDown: () => items[(at + 1) % items.length].focus(),
    ArrowUp: () => items[(at - 1 + items.length) % items.length].focus(),
    Home: () => items[0].focus(),
    End: () => items.at(-1).focus(),
    Escape: () => closeMenu(true),
  };
  if (!keys[event.key]) return;
  event.preventDefault();
  keys[event.key]();
});
one(".give").addEventListener("focusout", event => { if (!event.currentTarget.contains(event.relatedTarget)) closeMenu(); });
viewTabs.addEventListener("click", event => {
  const tab = event.target.closest('[role="tab"]');
  if (tab) selectTab(tab);
});
viewTabs.addEventListener("keydown", event => {
  const tabs = [...viewTabs.querySelectorAll('[role="tab"]')];
  const next = tabStep(event.key, tabs.indexOf(document.activeElement), tabs.length, modified(event));
  if (next === null) return;
  event.preventDefault();
  selectTab(tabs[next]);
});
after.addEventListener("change", () => {
  if (locked()) return say(SAY.brokenHeader);
  const index = Number(after.value);
  head = setField(head, "order", String(orderIn(canon(site.sections, values(head).section), index)));
  render();
  say(SAY.placed(neighbours[index]?.title));
});
preview.addEventListener("click", event => {
  const link = event.target.closest("a[href]");
  if (link) {
    event.preventDefault();
    window.open(link.href, "_blank", "noopener");
    return;
  }
  if (event.target.closest("button")) return;
  if (event.target.closest("h1")) return field("title").focus();
  if (event.target.closest(".short")) return field("short").focus();
  const block = event.target.closest("[data-line]");
  if (block) moveTo(Number(block.dataset.line) - gap(head));
});
addEventListener("pagehide", render);
start();

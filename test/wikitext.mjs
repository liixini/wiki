import { test } from "node:test";
import assert from "node:assert/strict";
import MarkdownIt from "markdown-it";
import container from "markdown-it-container";
import {
  header, setField, values, gap, orderAfter, tooLong, nameProblem, blocks, blockAt, separate, sibling, nest,
  tidy, misspelled, spellingList, isCommand, lf, broken, brokenLinks, closest, changes, difference, inFence, markdown, read,
  canSeparate, canSplit, splitTabs, tabKey, oldTabKey, tabStep, modified, tabProblems, blockProblems,
} from "../site/wikitext.js";

const HEAD = "---\ntitle: Old\nsection: Help\nzany:  kept as is\nwords: a b\n---\n\nBody\n";
const PAGES = [
  { id: "report", title: "Reporting a problem", section: "Help", order: 4 },
  { id: "open-with-a-key", title: "Open it with a key", section: "Getting started", order: 4 },
  { id: "installation", title: "Installation", section: "Getting started", order: 1 },
];
const SITE = { sections: ["Getting started", "Help"], doors: ["How do I…"] };

test("header keeps the gap", () => {
  const { head, body } = header(HEAD);
  assert.equal(body, "Body\n");
  assert.equal(gap(head), 1);
});

test("no header is all body", () => assert.deepEqual(header("Just text"), { head: "", body: "Just text" }));

test("field rewrite and append", () => {
  const { head } = header(HEAD);
  assert.equal(setField(head, "title", "New"), HEAD.replace("title: Old", "title: New").slice(0, head.length));
  assert.match(setField(head, "door", "How do I…"), /words: a b\ndoor: How do I…\n---\n\n$/);
  assert.equal(values(setField(head, "zany", "x")).zany, "x");
});

test("empty optional is removed", () => {
  const { head } = header(HEAD);
  assert.doesNotMatch(setField(head, "words", ""), /words/);
  assert.match(setField(head, "title", ""), /^title:\n/m);
});

test("order midpoint", () => {
  assert.equal(orderAfter([1, 2, 4, 5], 2), 4.5);
  assert.equal(orderAfter([1, 2], 1), 3);
  assert.equal(orderAfter([1, 2], -1), 0);
  assert.equal(orderAfter([], -1), 1);
  assert.equal(orderAfter([4, 4.5], 0), 4.25);
});

test("decimal orders sort", () => {
  const md = markdown(MarkdownIt, container);
  const page = read("---\ntitle: T\nsection: Help\nshort: S.\norder: 4.5\n---\n", SITE, md, () => assert.fail());
  assert.equal(page.order, 4.5);
});

test("short sentence count", () => {
  assert.equal(tooLong("One. Two."), false);
  assert.equal(tooLong("One. Two. Three."), true);
});

test("name checks", () => {
  assert.equal(nameProblem("report", ["report"]), "clash");
  assert.equal(nameProblem("edit", []), "reserved");
  assert.equal(nameProblem("Bad Name", []), "format");
  assert.equal(nameProblem("fine-name", ["report"]), "");
});

const NESTED = ":::desktop Niri\n- Niri step.\n:::\n\n::::desktop KDE Plasma\nText\n:::linux Arch, Fedora\n- Step.\n:::\n::::\n\n```\n:::desktop Fake\n```\n";

test("blocks nest", () => {
  const found = blocks(NESTED);
  assert.deepEqual(found.map(block => [block.info, block.open, block.close, block.parent?.info ?? null]), [
    ["Niri", 0, 2, null], ["KDE Plasma", 4, 9, null], ["Arch, Fedora", 6, 8, "KDE Plasma"],
  ]);
  assert.deepEqual(found[2].names, ["Arch", "Fedora"]);
});

test("caret block", () => {
  assert.equal(blockAt(NESTED, NESTED.indexOf("- Step.")).info, "Arch, Fedora");
  assert.equal(blockAt(NESTED, NESTED.indexOf("Text")).info, "KDE Plasma");
  assert.equal(blockAt(NESTED, NESTED.indexOf("Fake")), null);
  assert.equal(inFence(NESTED, NESTED.indexOf("Fake")), true);
});

test("split one name", () => {
  const block = blockAt(NESTED, NESTED.indexOf("- Step."));
  const { text, select } = separate(NESTED, block, "Fedora", "- Steps for Fedora.");
  assert.match(text, /:::linux Arch\n- Step.\n:::\n\n:::linux Fedora\n- Steps for Fedora.\n:::\n::::/);
  assert.equal(text.slice(...select), "- Steps for Fedora.");
});

test("sibling selects prompt", () => {
  const block = blocks(NESTED)[0];
  const { text, select } = sibling(NESTED, block, "Desktop name", "- Steps.");
  assert.match(text, /^:::desktop Niri\n- Niri step.\n:::\n\n:::desktop Desktop name\n- Steps.\n:::\n/);
  assert.equal(text.slice(...select), "Desktop name");
});

test("colon upgrade", () => {
  const source = ":::desktop Niri\n- Step.\n:::\n";
  const insert = "\n:::linux Arch\n- A.\n:::\n";
  const at = source.indexOf("- Step.");
  const { text, select, raised } = nest(source, at, at, insert);
  assert.equal(text, "::::desktop Niri\n\n:::linux Arch\n- A.\n:::\n- Step.\n::::\n");
  assert.deepEqual(raised, [{ names: "Niri", colons: 4 }]);
  assert.equal(select[0], at + 1 + insert.length);
});

test("colon upgrade cascades", () => {
  const at = NESTED.indexOf("- Step.");
  const { text } = nest(NESTED, at, at, ":::desktop X\n:::\n");
  assert.match(text, /:::::desktop KDE Plasma/);
  assert.match(text, /::::linux Arch, Fedora/);
  assert.match(text, /\n::::\n:::::\n/);
});

test("plain insert keeps colons", () => {
  const at = NESTED.indexOf("- Step.");
  assert.deepEqual(nest(NESTED, at, at, "## Hi\n").raised, []);
});

test("tidy menu paths", () => {
  const found = tidy("Open Settings > Library > Wallpaper folders and press it.\nAlready **Settings › Home** here.\n`Settings > Code`");
  assert.deepEqual(found.map(item => [item.before, item.after]), [["Settings > Library > Wallpaper folders", "**Settings › Library › Wallpaper folders**"]]);
});

test("tidy key combos", () => {
  const found = tidy("Press super+w or ctrl + shift + x.\nNot **Super** + **W**, not `Mod+T`.");
  assert.deepEqual(found.map(item => item.after), ["**Super** + **W**", "**Ctrl** + **Shift** + **X**"]);
});

test("tidy skips fences", () => assert.deepEqual(tidy("```\nsuper+w\n```\n"), []));

test("command paste", () => {
  assert.ok(isCommand("sudo dnf install skwd"));
  assert.ok(isCommand("skwd-wall-v2 --help"));
  assert.ok(isCommand("run it --now"));
  assert.ok(!isCommand("Open the app"));
  const [found] = tidy("Text\n  yay -S skwd\n", "yay -S skwd");
  assert.equal(found.after, "  ```\n  yay -S skwd\n  ```");
  assert.deepEqual(tidy("```\nyay -S skwd\n```", "yay -S skwd"), []);
});

test("link fixes", () => {
  const text = "See [Report](../reprot/) and [Key](open-with-a-key) and [Home](../) and [Ok](../installation/).";
  const found = brokenLinks(text, PAGES);
  assert.deepEqual(found.map(link => [link.target, link.known, link.fix]), [["../reprot/", false, "../report/"], ["open-with-a-key", true, "../open-with-a-key/"]]);
  assert.equal(text.slice(found[0].from, found[0].to), "../reprot/");
});

test("no close match", () => {
  assert.equal(closest("zzzzzz", "Nothing", PAGES), null);
  assert.equal(closest("missing", "Installation", PAGES).id, "installation");
});

test("line changes", () => {
  assert.deepEqual(changes("a\nb\nc", "a\nc\nd"), [{ added: false, text: "b" }, { added: true, text: "d" }]);
});

test("minimal difference", () => {
  assert.deepEqual(difference("abcdef", "abXYef"), { from: 2, to: 4, text: "XY" });
});

test("source lines only on request", () => {
  const body = "## Hi\n\nText\n\n:::desktop Niri\n- Step\n:::\n";
  const plain = markdown(MarkdownIt, container).render(body, { ids: new Set() });
  const marked = markdown(MarkdownIt, container, { lines: true }).render(body, { ids: new Set() });
  assert.doesNotMatch(plain, /data-line/);
  assert.match(marked, /<h2 id="hi" data-line="0">/);
  assert.match(marked, /<p data-line="2">/);
  assert.match(marked, /data-label="Niri" data-line="4"/);
});

test("editor ids reserved", async () => {
  const { readFileSync } = await import("node:fs");
  const { RESERVED_IDS } = await import("../site/wikitext.js");
  const html = ["site/editor.html", "site/template.html"].map(file => readFileSync(file, "utf8")).join("");
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(ids.filter(id => !RESERVED_IDS.includes(id)), []);
});

test("tidy leaves link targets and bare URLs alone", () => {
  assert.deepEqual(tidy("[x](https://a.b/?k=ctrl+c)"), []);
  assert.deepEqual(tidy("Open https://a.b/?k=ctrl+c now"), []);
  assert.deepEqual(tidy("[x](../a/?k=ctrl+c)"), []);
  assert.equal(tidy("Press ctrl+c, see [x](https://a.b)").length, 1);
});

test("CRLF pages become LF", () => {
  const page = lf("---\r\ntitle: A\r\nsection: Help\r\n---\r\n\r\nBody\r\n");
  assert.equal(page, "---\ntitle: A\nsection: Help\n---\n\nBody\n");
  const { head } = header(page);
  assert.doesNotMatch(setField(head, "title", "B"), /\r/);
  assert.equal(lf("a\rb"), "a\nb");
});

test("a header with no closing line is left alone", () => {
  const text = "---\ntitle: A\n\nBody\n";
  assert.equal(broken(text), true);
  assert.equal(broken(HEAD), false);
  assert.equal(broken("Body\n"), false);
  assert.equal(setField(text, "section", "Help"), text);
  assert.equal(header(text).head, "");
});

const WAYS = ["First way", "Second way"];
const PLASMA = "::::desktop KDE Plasma\nIntro\n:::linux Arch\n- A.\n:::\n\n:::linux Nix\n```\nnix profile install x\n```\n:::\nOutro\n::::\n";

test("tab blocks render", () => {
  const html = markdown(MarkdownIt, container).render(":::tab Imperative\n- Run it.\n:::\n", { ids: new Set() });
  assert.match(html, /^<section class="option" data-kind="tab" data-label="Imperative"><h3 class="option-name">Imperative<\/h3>\n<ul>/);
  assert.match(html, /<\/ul>\n<\/section>\n$/);
});

test("three levels nest", () => {
  const text = ":::::desktop KDE Plasma\n::::linux Nix\n:::tab Imperative\n- Run.\n:::\n::::\n:::::\n";
  assert.deepEqual(blocks(text).map(block => [block.kind, block.info, block.parent?.info ?? null]), [
    ["desktop", "KDE Plasma", null], ["linux", "Nix", "KDE Plasma"], ["tab", "Imperative", "Nix"],
  ]);
  const html = markdown(MarkdownIt, container).render(text, { ids: new Set() });
  assert.equal(html.match(/<section class="option"/g).length, 3);
  assert.match(html, /data-kind="tab"[^]*<\/section>\n<\/section>\n<\/section>\n$/);
});

test("tab insert raises two", () => {
  const at = PLASMA.indexOf("```\nnix");
  const { text, raised } = nest(PLASMA, at, at, ":::tab A\n:::\n");
  assert.deepEqual(raised, [{ names: "Nix", colons: 4 }, { names: "KDE Plasma", colons: 5 }]);
  assert.match(text, /^:::::desktop KDE Plasma\n/);
  assert.match(text, /\n::::linux Nix\n:::tab A\n:::\n```/);
  assert.match(text, /\n::::\nOutro\n:::::\n$/);
});

test("split moves content", () => {
  const nix = blockAt(PLASMA, PLASMA.indexOf("nix profile"));
  const { text, select, raised } = splitTabs(PLASMA, nix, WAYS, "- Steps.");
  assert.equal(text, PLASMA.replace(":::linux Nix\n```\nnix profile install x\n```\n:::\nOutro\n::::", "::::linux Nix\n:::tab First way\n```\nnix profile install x\n```\n:::\n\n:::tab Second way\n- Steps.\n:::\n::::\nOutro\n:::::").replace("::::desktop", ":::::desktop"));
  assert.equal(text.slice(...select), "First way");
  assert.deepEqual(raised.map(each => each.colons), [4, 5]);
});

test("split nested content", () => {
  const plasma = blocks(PLASMA)[0];
  const { text } = splitTabs(PLASMA, plasma, WAYS, "- Steps.");
  assert.match(text, /^:::::desktop KDE Plasma\n::::tab First way\nIntro\n:::linux Arch\n/);
  assert.match(text, /\nOutro\n::::\n\n::::tab Second way\n- Steps.\n::::\n:::::\n$/);
});

test("split empty block", () => {
  const empty = ":::linux Nix\n:::\n";
  const { text, select } = splitTabs(empty, blocks(empty)[0], WAYS, "- Steps.");
  assert.equal(text, "::::linux Nix\n:::tab First way\n- Steps.\n:::\n\n:::tab Second way\n- Steps.\n:::\n::::\n");
  assert.equal(text.slice(...select), "First way");
});

test("tab sibling", () => {
  const text = "::::linux Nix\n:::tab Imperative\n- Run.\n:::\n::::\n";
  const tab = blockAt(text, text.indexOf("- Run."));
  const { text: next, select } = sibling(text, tab, "Tab name", "- Steps.");
  assert.equal(next, "::::linux Nix\n:::tab Imperative\n- Run.\n:::\n\n:::tab Tab name\n- Steps.\n:::\n::::\n");
  assert.equal(next.slice(...select), "Tab name");
});

test("tab bar choices", () => {
  const text = ":::linux Arch, Fedora\n- A.\n:::\n\n::::linux Nix\n:::tab One, two\n- B.\n:::\n::::\n";
  const [arch, nix, tab] = blocks(text);
  assert.deepEqual([canSeparate(arch), canSeparate(nix), canSeparate(tab)], [true, false, false]);
  assert.deepEqual([canSplit(text, arch), canSplit(text, nix), canSplit(text, tab)], [true, false, false]);
  assert.equal(canSplit(":::linux Nix\n- A.\n", blocks(":::linux Nix\n- A.\n")[0]), false);
});

test("tab remember key", () => {
  assert.equal(tabKey(["Imperative", "Declarative"]), `tab:["Declarative","Imperative"]`);
  assert.equal(tabKey(["Declarative", "Imperative"]), tabKey(["Imperative", "Declarative"]));
  assert.notEqual(tabKey(["GUI", "Terminal"]), tabKey(["Imperative", "Declarative"]));
});

test("tab key has no collisions", () => {
  assert.notEqual(tabKey(["a|b", "c"]), tabKey(["a", "b|c"]));
  assert.equal(oldTabKey(["a|b", "c"]), oldTabKey(["a", "b|c"]));
  assert.equal(oldTabKey(["Imperative", "Declarative"]), "tab:Declarative|Imperative");
});

test("tab arrow keys", () => {
  assert.deepEqual(["ArrowRight", "ArrowLeft", "Home", "End", "Enter"].map(key => tabStep(key, 0, 3)), [1, 2, 0, 2, null]);
  assert.equal(tabStep("ArrowRight", 2, 3), 0);
});

test("tab arrow keys ignore modifiers", () => {
  assert.equal(tabStep("ArrowLeft", 1, 3, true), null);
  assert.equal(tabStep("Home", 1, 3, true), null);
  assert.equal(tabStep("ArrowLeft", 1, 3, false), 0);
  assert.deepEqual(["altKey", "ctrlKey", "metaKey", "shiftKey"].map(name => modified({ [name]: true })), [true, true, true, false]);
  assert.equal(modified({}), false);
});

const PAGE = body => `---\ntitle: T\nsection: Help\nshort: S\n---\n${body}`;
const TAB_SITE = { sections: ["Help"], doors: [] };
const tabErrors = body => {
  const found = [];
  read(PAGE(body), TAB_SITE, markdown(MarkdownIt, container), (line, message) => found.push([line, message]));
  return found;
};

test("tab group problems", () => {
  assert.deepEqual(tabProblems(":::tab A\n- x\n:::\n\n:::tab B\n- y\n:::\n"), []);
  assert.deepEqual(tabProblems(":::tab A\n- x\n:::\n\n:::tab A\n- y\n:::\n").map(each => each.line), [4]);
  assert.match(tabProblems(":::tab A\n:::\n:::tab A\n:::\n")[0].message, /both named "A"/);
  assert.deepEqual(tabProblems(":::tab A\n:::\n:::tab\n:::\n").map(each => each.line), [2]);
  assert.match(tabProblems(":::tab A\n:::\n:::tab\n:::\n")[0].message, /no name/);
  assert.deepEqual(tabProblems("intro\n\n:::tab Only\n- x\n:::\n").map(each => each.line), [2]);
  assert.match(tabProblems(":::tab Only\n:::\n")[0].message, /at least two/);
});

test("tab groups are separate across other content", () => {
  assert.deepEqual(tabProblems(":::tab A\n:::\n:::tab B\n:::\n\ntext\n\n:::tab A\n:::\n:::tab B\n:::\n"), []);
  assert.equal(tabProblems(":::tab A\n:::\ntext\n:::tab A\n:::\n").length, 2);
  assert.deepEqual(tabProblems("::::linux Nix\n:::tab A\n:::\n:::tab B\n:::\n::::\n::::linux Arch\n:::tab A\n:::\n:::tab B\n:::\n::::\n"), []);
});

test("read fails on bad tab groups with the file line", () => {
  assert.deepEqual(tabErrors(":::tab A\n:::\n:::tab B\n:::\n"), []);
  assert.deepEqual(tabErrors(":::tab A\n:::\n\n:::tab A\n:::\n").map(([line]) => line), [9]);
  assert.match(tabErrors(":::tab\n:::\n:::tab B\n:::\n")[0][1], /no name/);
  assert.equal(tabErrors(":::tab Solo\n:::\n")[0][0], 6);
});

test("fenced colons never open or close blocks", () => {
  const text = "::::linux Nix\n```\n:::\n:::tab X\n```\n::::\n";
  const found = blocks(text);
  assert.deepEqual(found.map(block => [block.kind, block.open, block.close]), [["linux", 0, 5]]);
});

const CODE = "::::linux Nix\n```\necho\n:::\necho\n```\n::::\n";

test("split keeps a fence with colons intact", () => {
  const block = blocks(CODE)[0];
  assert.equal(canSplit(CODE, block), true);
  const { text } = splitTabs(CODE, block, WAYS, "- Steps.");
  assert.deepEqual(blocks(text).map(each => [each.kind, each.colons]), [["linux", 5], ["tab", 4], ["tab", 4]]);
  const html = markdown(MarkdownIt, container).render(text, { ids: new Set() });
  assert.equal(html.match(/<section class="option"/g).length, 3);
  assert.match(html, /<pre><code>echo\n:::\necho\n<\/code><\/pre>/);
  assert.equal(html.includes("<p>:"), false);
  assert.deepEqual(tabProblems(text), []);
});

test("split refuses a block a fence already breaks", () => {
  const text = ":::linux Nix\n```\n:::\n```\n:::\n";
  assert.equal(canSplit(text, blocks(text)[0]), false);
});

test("block problems name the real line", () => {
  assert.deepEqual(blockProblems(":::desktop A\n- x\n:::\n"), []);
  assert.deepEqual(blockProblems("intro\n:::desktop A\n- x\n").map(each => each.line), [1]);
  assert.deepEqual(blockProblems("::::desktop A\n:::linux B\n- x\n:::\n:::\n").map(each => each.line), [0, 4]);
  assert.deepEqual(blockProblems("- x\n:::\n").map(each => each.line), [1]);
  assert.deepEqual(blockProblems("::::desktop A\n```\n:::\n```\n::::\n"), []);
});

const WORDS = spellingList("recieve,receive\nteh,the\nfo,of,for\n");

test("spelling hints keep the word's case and every choice", () => {
  const found = misspelled("I recieve Teh SEPERATE fo TEH.", spellingList("recieve,receive\nteh,the\nseperate,separate\nfo,of,for\n"));
  assert.deepEqual(found.map(({ before, choices }) => [before, choices]), [
    ["recieve", ["receive"]], ["Teh", ["The"]], ["SEPERATE", ["SEPARATE"]], ["fo", ["of", "for"]], ["TEH", ["THE"]],
  ]);
  assert.deepEqual(found[0], { kind: "spelling", line: 1, from: 2, to: 9, before: "recieve", choices: ["receive"] });
});

test("spelling hints read link text but skip code, addresses and names", () => {
  const found = misspelled("`recieve` [recieve](../recieve/) https://a.b/recieve\npre-recieve file.recieve ~/recieve reCieve don't\n```\nteh\n```\nteh.", WORDS);
  assert.deepEqual(found.map(({ line, before }) => [line, before]), [[1, "recieve"], [6, "teh"]]);
});

test("spelling hints wait for the list", () => assert.deepEqual(misspelled("teh", null), []));

test("spelling hints read quoted words and leave ignored ones alone", () => {
  assert.deepEqual(misspelled("Say 'teh' or ‘recieve’ but don't.", WORDS).map(({ before }) => before), ["teh", "recieve"]);
  assert.deepEqual(misspelled("Teh recieve", WORDS, new Set(["teh"])).map(({ before }) => before), ["recieve"]);
});

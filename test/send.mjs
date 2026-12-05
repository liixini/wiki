import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import MarkdownIt from "markdown-it";
import container from "markdown-it-container";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  sendRequest, sendOutcome, creditProblem, zeroBits, solve, proofShare, proofInput, mediaFiles, readPage, markdown, pictureSize, shapeProblem, contactHtml, PICTURE_SAY,
} from "../site/wikitext.js";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 2, 128, 0, 0, 1, 104, 8, 2, 0, 0, 0]);
const uri = (type, bytes) => `data:image/${type};base64,${Buffer.from(bytes).toString("base64")}`;
const SITE = { sections: ["Help"], doors: [] };
const md = markdown(MarkdownIt, container);

test("edit request shape", () => {
  const body = sendRequest({ kind: "edit", page: "picker", name: "  Ada  ", base: "old", text: "new", challenge: "c", nonce: "7" });
  assert.deepEqual(body, { kind: "edit", page: "picker", text: "new", challenge: "c", nonce: "7", name: "Ada", base: "old" });
});

test("new request drops base", () => {
  const body = sendRequest({ kind: "new", page: "fresh", name: " ", base: "template", text: "t", challenge: "c", nonce: "1" });
  assert.deepEqual(body, { kind: "new", page: "fresh", text: "t", challenge: "c", nonce: "1" });
});

test("outcomes by status", () => {
  const pr = "https://github.com/liixini/wiki/pull/3";
  assert.deepEqual(sendOutcome(200, { pr, number: 3 }), { kind: "sent", pr, number: 3, held: 0, reviewer: "" });
  assert.deepEqual(sendOutcome(200, { pr, number: 3, held: 2, reviewer: "Liixini" }), { kind: "sent", pr, number: 3, held: 2, reviewer: "Liixini" });
  assert.deepEqual(sendOutcome(403, { message: "Pictures", signIn: true }), { kind: "signIn", message: "Pictures" });
  assert.deepEqual(sendOutcome(503, { message: "Closed" }), { kind: "closed", message: "Closed" });
  assert.deepEqual(sendOutcome(200, { pr: "javascript:alert(1)", number: 3 }), { kind: "down" });
  assert.deepEqual(sendOutcome(409, { message: "m", current: "now" }), { kind: "stale", current: "now" });
  assert.deepEqual(sendOutcome(400, { message: "Fix it" }), { kind: "refused", message: "Fix it" });
  assert.deepEqual(sendOutcome(429, { message: "Later" }), { kind: "refused", message: "Later" });
  for (const [status, body] of [[502, { message: "GitHub" }], [500, {}], [200, {}], [404, {}], [503, {}]]) assert.deepEqual(sendOutcome(status, body), { kind: "down" });
});

test("credit names", () => {
  const cases = [["", ""], ["Ada Lovelace", ""], ["Zoë 🙂", ""], ["@ada", "mention"], ["a\nb", "lines"], ["x".repeat(61), "long"], ["é".repeat(60), ""], ["a‮b", "odd"], ["<b>", "odd"]];
  for (const [name, problem] of cases) assert.equal(creditProblem(name), problem, name);
});

test("zero bits", () => {
  assert.equal(zeroBits([0x80]), 0);
  assert.equal(zeroBits([0x01, 0xff]), 7);
  assert.equal(zeroBits([0, 0, 0x10]), 19);
  assert.equal(zeroBits([0, 0]), 16);
});

test("solve meets bits", async () => {
  const seen = [];
  const nonce = await solve({ salt: "abc", bits: 12 }, tries => seen.push(tries));
  const hash = createHash("sha256").update(proofInput("abc", nonce)).digest();
  assert.ok(zeroBits(hash) >= 12);
  assert.ok(seen.every(tries => tries % 4096 === 0));
});

test("progress share caps", () => {
  assert.equal(proofShare(0, 10), 0);
  assert.equal(proofShare(512, 10), 50);
  assert.equal(proofShare(4096, 10), 99);
});

test("media files relink", async () => {
  const text = `![a](${uri("png", PNG)})\n\n![b](${uri("png", PNG)})\n\n![c](${uri("gif", PNG)})\n`;
  const name = `${createHash("sha256").update(PNG).digest("hex").slice(0, 16)}.png`;
  const found = await mediaFiles(text);
  assert.equal(found.text, `![a](../media/${name})\n\n![b](../media/${name})\n\n![c](${uri("gif", PNG)})\n`);
  assert.deepEqual(found.files.map(file => file.name), [name, name]);
  assert.deepEqual(Buffer.from(found.files[0].bytes), PNG);
  assert.equal(found.fakes.length, 1);
});

test("read page problems", async () => {
  const problems = [];
  const text = `---\ntitle: T\nsection: Help\nshort: S\n---\n\n![x](${uri("gif", PNG)})\n\n![y](picture:4)\n`;
  const page = await readPage(text, SITE, md, (line, message) => problems.push([line, message]));
  assert.ok(page);
  assert.deepEqual(problems, [[9, PICTURE_SAY.lost({ token: "picture:4" })], [7, PICTURE_SAY.fake({ type: "gif" })]]);
});

test("read page sizes", async () => {
  const sizes = {};
  const page = await readPage(`---\ntitle: T\nsection: Help\nshort: S\n---\n\n![x](${uri("png", PNG)})\n`, SITE, md, () => assert.fail("no problems"), sizes);
  const [link] = Object.keys(sizes);
  assert.deepEqual(sizes[link], [640, 360]);
  assert.match(page.html, new RegExp(`src="${link.replace(/\./g, "\\.")}" alt="x" width="640" height="360"`));
});

const u16be = value => [value >> 8, value & 0xff];
const u16le = value => [value & 0xff, value >> 8];
const u32be = value => [value >>> 24, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
const png = (width, height) => Uint8Array.from([...PNG.subarray(0, 16), ...u32be(width), ...u32be(height), 8, 2, 0, 0, 0]);
const jpeg = (width, height) => Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, ...u16be(height), ...u16be(width), 3]);
const FRAME = [0x21, 0xf9, 4, 0, 0, 0, 0, 0, 0x2c, 0, 0, 0, 0, 2, 0, 1, 0, 0, 2, 2, 0x44, 0x01, 0];
const gif = (frames, width, height) => Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, ...u16le(width), ...u16le(height), 0, 0, 0, ...Array(frames).fill(FRAME).flat(), 0x3b]);

test("jpeg size", () => {
  assert.deepEqual(pictureSize(jpeg(1024, 768)), [1024, 768]);
  assert.equal(pictureSize(Uint8Array.from([0xff, 0xd8, 0x00, 0x01, 0, 0, 0, 0, 0, 0, 0])), null);
});

test("shape caps", () => {
  assert.equal(shapeProblem(png(640, 360)), null);
  assert.deepEqual(shapeProblem(png(5000, 10)), { kind: "huge", width: 5000, height: 10 });
  assert.deepEqual(shapeProblem(jpeg(4096, 4096)), { kind: "huge", width: 4096, height: 4096 });
  assert.equal(shapeProblem(gif(16, 2000, 2000)), null);
  assert.deepEqual(shapeProblem(gif(17, 2000, 2000)), { kind: "frames", frames: 17 });
  assert.deepEqual(shapeProblem(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 4, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])), { kind: "unsized" });
});

test("shape problems block", async () => {
  const problems = [];
  await readPage(`---\ntitle: T\nsection: Help\nshort: S\n---\n\n![x](${uri("png", png(5000, 10))})\n`, SITE, md, (line, message) => problems.push([line, message]));
  assert.deepEqual(problems, [[7, PICTURE_SAY.huge({ width: 5000, height: 10 })]]);
});

test("contact footer", () => {
  assert.equal(contactHtml(""), "");
  assert.equal(contactHtml("wiki@example.com"), '<footer class="contact">Questions or takedown requests: <a href="mailto:wiki@example.com">wiki@example.com</a></footer>');
  assert.equal(contactHtml("https://example.com/contact"), '<footer class="contact">Questions or takedown requests: <a href="https://example.com/contact">https://example.com/contact</a></footer>');
  assert.equal(contactHtml("Ask <Liixini> on Discord"), '<footer class="contact">Questions or takedown requests: Ask &lt;Liixini&gt; on Discord</footer>');
});

test("consent near send", () => {
  const editor = readFileSync(join("site", "editor.html"), "utf8");
  const consent = editor.indexOf("By sending, you confirm you have the right to share this and agree it may be published on the wiki.");
  assert.ok(consent > 0 && Math.abs(consent - editor.indexOf('id="send"')) < 600);
});

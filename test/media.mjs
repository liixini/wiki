import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import MarkdownIt from "markdown-it";
import container from "markdown-it-container";
import {
  stash, unstash, shelve, pictureLine, lostPictures, findPictures, pictureProblems, decodedBytes, mediaName, mediaType, pictureKind, pictureSize,
  gifFrames, webpAnimated, stripWebp, youtube, badVideos, plainVideos, pngAnimated, dataLeft, ownLine, withoutData, markdown, PICTURE_LIMITS,
} from "../site/wikitext.js";

const uri = (type, bytes) => `data:image/${type};base64,${Buffer.from(bytes).toString("base64")}`;
const ascii = text => [...text].map(char => char.charCodeAt(0));
const u32 = value => [value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, value >>> 24];
const chunk = (id, payload) => [...ascii(id), ...u32(payload.length), ...payload, ...(payload.length % 2 ? [0] : [])];
const riff = chunks => {
  const body = [...ascii("WEBP"), ...chunks.flat()];
  return Uint8Array.from([...ascii("RIFF"), ...u32(body.length), ...body]);
};
const PNG = Uint8Array.from([0x89, ...ascii("PNG\r\n\x1a\n"), 0, 0, 0, 13, ...ascii("IHDR"), 0, 0, 2, 128, 0, 0, 1, 104, 8, 2, 0, 0, 0]);
const frame = [0x21, 0xf9, 4, 0, 0, 0, 0, 0, 0x2c, 0, 0, 0, 0, 2, 0, 1, 0, 0, 2, 2, 0x44, 0x01, 0];
const gif = frames => Uint8Array.from([...ascii("GIF89a"), 2, 0, 1, 0, 0x80, 0, 0, 0, 0, 0, 255, 255, 255, ...Array(frames).fill(frame).flat(), 0x3b]);
const extended = flags => chunk("VP8X", [flags, 0, 0, 0, 99, 0, 0, 49, 0, 0]);
const MOVING = riff([extended(0x0e), chunk("ANIM", [0, 0, 0, 0, 0, 0]), chunk("ANMF", [1, 2, 3]), chunk("EXIF", [9, 9, 9]), chunk("XMP ", [7, 7])]);
const PAGE = `Intro picture:7 text.\n\n![A](${uri("png", PNG)})\n\n\`\`\`\n![B](${uri("webp", MOVING)})\n\`\`\`\n\n![C](${uri("png", PNG)})\n`;

test("stash round trip", () => {
  const { text, pictures } = stash(PAGE);
  assert.match(text, /!\[A\]\(picture:1\)/);
  assert.match(text, /!\[C\]\(picture:1\)/);
  assert.match(text, /```\n!\[B\]\(data:image\/webp/);
  assert.equal(pictures.size, 1);
  assert.equal(unstash(text, pictures), PAGE);
});

test("stash skips typed tokens", () => {
  const typed = `picture:1 ![x](${uri("png", PNG)})`;
  const { text, pictures } = stash(typed);
  assert.equal(text, "picture:1 ![x](picture:2)");
  assert.equal(unstash(text, pictures), typed);
});

test("stash keeps digits apart", () => {
  const odd = `${uri("png", [1])}5 and ${uri("png", [1, 2])}`;
  const { text, pictures } = stash(odd);
  assert.equal(unstash(text, pictures), odd);
});

test("shelve reuses numbers", () => {
  const { text, pictures } = stash(PAGE);
  assert.equal(shelve(uri("png", PNG), text, pictures).token, "picture:1");
  const added = shelve(uri("gif", gif(1)), text, pictures);
  assert.equal(added.token, "picture:2");
  assert.equal(pictures.size, 1);
});

test("lost tokens", () => {
  const text = "![a](picture:1)\n![b](picture:4)\n`![c](picture:5)`\npicture:6\n";
  assert.deepEqual(lostPictures(text, new Map([[1, "x"]])), [{ line: 2, token: "picture:4" }]);
});

test("picture lines", () => {
  assert.equal(pictureLine("  The [main]\n window ", "picture:2"), "![The main window](picture:2)");
});

test("decoded sizes", () => {
  for (const length of [0, 1, 2, 3, 4, 1000]) assert.equal(decodedBytes(Buffer.alloc(length).toString("base64")), length);
});

test("finds pictures", () => {
  const [first, inCode] = findPictures(PAGE);
  assert.equal(first.type, "png");
  assert.equal(first.bytes, PNG.length);
  assert.equal(PAGE.slice(first.from, first.to), uri("png", PNG));
  assert.equal(inCode.type, "webp");
  assert.deepEqual(findPictures("data:image/svg+xml;base64,PHN2Zz4=").map(item => item.type), ["svg+xml"]);
});

test("picture caps", () => {
  const item = bytes => ({ type: "webp", bytes });
  assert.deepEqual(pictureProblems([item(PICTURE_LIMITS.bytes)]), []);
  assert.deepEqual(pictureProblems([item(PICTURE_LIMITS.bytes + 1)]).map(problem => problem.kind), ["big"]);
  assert.deepEqual(pictureProblems([{ type: "svg+xml", bytes: 1 }]).map(problem => problem.kind), ["type"]);
  const many = Array.from({ length: PICTURE_LIMITS.count + 1 }, () => item(1));
  const [count] = pictureProblems(many);
  assert.equal(count.kind, "count");
  assert.equal(count.item, many[PICTURE_LIMITS.count]);
  const heavy = [...Array.from({ length: 4 }, () => item(PICTURE_LIMITS.total / 4)), item(1)];
  const [total] = pictureProblems(heavy);
  assert.equal(total.kind, "total");
  assert.equal(total.item, heavy[4]);
});

test("media names", () => {
  const hex = createHash("sha256").update(PNG).digest("hex");
  assert.equal(mediaName(hex, "png"), `${hex.slice(0, 16)}.png`);
  assert.equal(mediaName(hex, "jpeg"), `${hex.slice(0, 16)}.jpg`);
  assert.equal(mediaType("shot.jpeg"), "jpeg");
  assert.equal(mediaType("shot.jpg"), "jpeg");
  assert.equal(mediaType("shot.svg"), null);
  assert.equal(mediaType("shot.constructor"), null);
});

test("picture kinds", () => {
  assert.equal(pictureKind(PNG), "png");
  assert.equal(pictureKind(gif(1)), "gif");
  assert.equal(pictureKind(MOVING), "webp");
  assert.equal(pictureKind(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])), "jpeg");
  assert.equal(pictureKind(Uint8Array.from(ascii("<svg"))), null);
});

test("picture sizes", () => {
  assert.deepEqual(pictureSize(PNG), [640, 360]);
  assert.deepEqual(pictureSize(gif(1)), [2, 1]);
  assert.deepEqual(pictureSize(MOVING), [100, 50]);
  assert.deepEqual(pictureSize(riff([chunk("VP8L", [0x2f, ...u32(99 | (49 << 14))])])), [100, 50]);
  assert.deepEqual(pictureSize(riff([chunk("VP8 ", [0, 0, 0, 0x9d, 0x01, 0x2a, 100, 0, 50, 0])])), [100, 50]);
  assert.equal(pictureSize(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])), null);
  assert.equal(pictureSize(PNG.subarray(0, 20)), null);
});

test("gif frames", () => {
  assert.equal(gifFrames(gif(1)), 1);
  assert.equal(gifFrames(gif(3)), 3);
});

test("webp animation", () => {
  assert.equal(webpAnimated(MOVING), true);
  assert.equal(webpAnimated(riff([extended(0), chunk("VP8L", [0x2f, 0, 0, 0, 0])])), false);
  assert.equal(webpAnimated(riff([extended(0x02)])), true);
});

test("webp metadata stripped", () => {
  const clean = stripWebp(MOVING);
  const text = Buffer.from(clean).toString("latin1");
  assert.doesNotMatch(text, /EXIF|XMP /);
  assert.match(text, /ANIM.*ANMF/s);
  assert.equal(clean[20], 0x02);
  assert.equal(Buffer.from(clean).readUInt32LE(4), clean.length - 8);
  assert.equal(webpAnimated(clean), true);
});

test("youtube forms", () => {
  const id = "dQw4w9WgXcQ";
  assert.deepEqual(youtube(`https://www.youtube.com/watch?v=${id}`), { id, start: 0 });
  assert.deepEqual(youtube(`https://youtube.com/watch?v=${id}&t=1m30s`), { id, start: 90 });
  assert.deepEqual(youtube(`https://m.youtube.com/watch?v=${id}&start=42`), { id, start: 42 });
  assert.deepEqual(youtube(`https://youtu.be/${id}?t=75`), { id, start: 75 });
  assert.deepEqual(youtube(`https://www.youtube.com/shorts/${id}`), { id, start: 0 });
  assert.deepEqual(youtube(`https://www.youtube-nocookie.com/embed/${id}`), { id, start: 0 });
  assert.deepEqual(youtube(`http://youtu.be/${id}?t=1h`), { id, start: 3600 });
});

test("youtube bad ids", () => {
  for (const href of ["https://youtu.be/short", "https://www.youtube.com/watch?v=dQw4w9WgXcQx", "https://www.youtube.com/watch", "https://youtu.be/", "https://www.youtube.com/shorts/a/b"]) {
    assert.deepEqual(youtube(href), { id: null }, href);
  }
});

test("youtube not videos", () => {
  for (const href of ["https://www.youtube.com/@channel", "https://example.com/watch?v=dQw4w9WgXcQ", "javascript:alert(1)", "../report/", "ftp://youtu.be/dQw4w9WgXcQ"]) {
    assert.equal(youtube(href), null, href);
  }
});

test("bad video links", () => {
  const text = "See [it](https://youtu.be/nope) or https://youtu.be/dQw4w9WgXcQ.\nhttps://www.youtube.com/watch?v=bad, `https://youtu.be/code`\n```\nhttps://youtu.be/fenced\n```\n";
  assert.deepEqual(badVideos(text), [{ line: 1, url: "https://youtu.be/nope" }, { line: 2, url: "https://www.youtube.com/watch?v=bad" }]);
});

const render = body => markdown(MarkdownIt, container).render(body, { ids: new Set() });

test("video paragraphs", () => {
  assert.equal(render("https://youtu.be/dQw4w9WgXcQ?t=90\n"),
    '<figure class="video" data-video="dQw4w9WgXcQ" data-start="90"><a class="video-frame" href="https://www.youtube.com/watch?v=dQw4w9WgXcQ&amp;t=90s" data-pagefind-ignore>'
    + '<span class="video-mark" aria-hidden="true"></span><span class="video-hint">Play video</span></a><figcaption>Video on YouTube</figcaption></figure>\n');
  assert.match(render("[The *picker* tour](https://www.youtube.com/watch?v=dQw4w9WgXcQ)\n"), /data-start="0".*<figcaption>The picker tour<\/figcaption>/);
  assert.match(render("<https://youtu.be/dQw4w9WgXcQ>\n"), /<figcaption>Video on YouTube<\/figcaption>/);
});

test("video lines in editor", () => {
  const html = markdown(MarkdownIt, container, { lines: true }).render("Text\n\nhttps://youtu.be/dQw4w9WgXcQ\n", { ids: new Set() });
  assert.match(html, /<figure class="video" data-video="dQw4w9WgXcQ" data-start="0" data-line="2">/);
});

test("plain links stay links", () => {
  for (const body of [
    "Watch https://youtu.be/dQw4w9WgXcQ now\n",
    "[a](https://youtu.be/dQw4w9WgXcQ) [b](https://youtu.be/dQw4w9WgXcQ)\n",
    "https://youtu.be/short\n",
    "- https://youtu.be/dQw4w9WgXcQ\n",
    "[Report](../report/)\n",
  ]) assert.doesNotMatch(render(body), /<figure/, body);
});

test("images load lazily", () => {
  const html = markdown(MarkdownIt, container).render("![Shot](../media/a.png)\n", { ids: new Set(), sizes: { "../media/a.png": [640, 360] } });
  assert.equal(html, '<p><img src="../media/a.png" alt="Shot" width="640" height="360" loading="lazy" decoding="async" data-pagefind-index-attrs="alt"></p>\n');
});

test("own line insert", () => {
  assert.deepEqual(ownLine("ab", 1, 1, "X"), { text: "a\n\nX\n\nb", select: [6, 6] });
  assert.equal(ownLine("a\n", 2, 2, "X").text, "a\n\nX\n\n");
  assert.equal(ownLine("", 0, 0, "X").text, "X\n\n");
  assert.equal(ownLine("a\n\n\n\nb", 3, 3, "X").text, "a\n\nX\n\nb");
});

test("data in any case is caught in built pages", () => assert.equal(dataLeft(`<img src="DATA${uri("png", PNG).slice(4)}">`), true));

test("data hidden in diffs", () => assert.equal(withoutData(`![a](${uri("png", PNG)})`, "(picture)"), "![a]((picture))"));

const BAD_URIS = [
  "data:image/gif;,AAAA",
  `${uri("png", PNG)}===`,
  "data:image/png;base64,AAAA-BBBB",
  "data:image/png;base64,AAA",
  "data:image/png;base64,A=AA",
  "data:image/png;base64,",
  "data:text/html;base64,AAAA",
  `DATA${uri("png", PNG).slice(4)}`,
  `Data${uri("png", PNG).slice(4)}`,
];

test("malformed data addresses are pictures that fail", () => {
  for (const bad of BAD_URIS) {
    const text = `![y](${bad})`;
    const [item] = findPictures(text);
    assert.equal(item.malformed, true, bad);
    assert.equal(text.slice(item.from, item.to), bad);
    assert.deepEqual(pictureProblems([item]).map(problem => problem.kind), ["form"], bad);
    assert.equal(stash(text).text, text, bad);
  }
});

test("other image types still named", () => {
  const [item] = findPictures("![y](data:image/svg+xml;base64,PHN2Zz4=)");
  assert.equal(item.malformed, false);
  assert.deepEqual(pictureProblems([item]).map(problem => problem.kind), ["type"]);
  assert.equal(stash("![y](data:image/svg+xml;base64,PHN2Zz4=)").text, "![y](data:image/svg+xml;base64,PHN2Zz4=)");
});

test("data words in prose are not pictures", () => {
  assert.deepEqual(findPictures("metadata: yes, data: no, https://example.com/data:x"), []);
});

test("strict base64 sizes are exact", () => {
  for (const length of [1, 2, 3, 4, 5, 300]) {
    const [item] = findPictures(uri("png", Buffer.alloc(length, 7)));
    assert.equal(item.malformed, false);
    assert.equal(item.bytes, length);
  }
});

test("data left in rendered html", () => {
  assert.equal(dataLeft('<img src="data:image/png;base64,AAAA">'), true);
  assert.equal(dataLeft('<p>metadata: none</p><img src="../media/a.png">'), false);
});

test("tokens expand only in image destinations", () => {
  const pictures = new Map([[1, "data:image/png;base64,AAAA"]]);
  const live = "![a](picture:1)";
  assert.equal(unstash(live, pictures), "![a](data:image/png;base64,AAAA)");
  for (const literal of ["```\n![a](picture:1)\n```", "`![a](picture:1)`", "![see picture:1](picture:9)", "picture:1", "[a](picture:1)"]) {
    assert.equal(unstash(literal, pictures), literal, literal);
  }
  assert.equal(unstash("![see picture:1](picture:1)", pictures), "![see picture:1](data:image/png;base64,AAAA)");
});

test("typed tokens in code survive a round trip", () => {
  const typed = `\`\`\`\n![a](picture:1)\n\`\`\`\n\n![b](${uri("png", PNG)})\n`;
  const { text, pictures } = stash(typed);
  assert.match(text, /```\n!\[a\]\(picture:1\)\n```/);
  assert.match(text, /!\[b\]\(picture:2\)/);
  assert.equal(unstash(text, pictures), typed);
});

test("descriptions cannot carry tokens", () => {
  assert.equal(pictureLine("see picture:3 now", "picture:1"), "![see picture 3 now](picture:1)");
});

test("youtube start time is clamped", () => {
  const id = "dQw4w9WgXcQ";
  const week = 86400 * 7;
  assert.equal(youtube(`https://youtu.be/${id}?t=${"9".repeat(400)}`).start, week);
  assert.equal(youtube(`https://youtu.be/${id}?t=${"9".repeat(400)}h`).start, week);
  assert.equal(youtube(`https://youtu.be/${id}?t=${week + 1}`).start, week);
  assert.equal(youtube(`https://youtu.be/${id}?t=1h30`).start, 3630);
  assert.equal(youtube(`https://youtu.be/${id}?t=-5`).start, 0);
  assert.equal(youtube(`https://youtu.be/${id}?t=1.5`).start, 0);
  assert.equal(Number.isInteger(youtube(`https://youtu.be/${id}?t=${"9".repeat(30)}`).start), true);
});

test("youtube links that stay plain are noted", () => {
  const md = markdown(MarkdownIt, container);
  const link = "https://youtu.be/dQw4w9WgXcQ";
  assert.deepEqual(plainVideos(md, `- ${link}\n`), [{ line: 1, url: link }]);
  assert.deepEqual(plainVideos(md, `Intro\n${link}\n`), [{ line: 2, url: link }]);
  assert.deepEqual(plainVideos(md, `Watch ${link} now\n`), [{ line: 1, url: link }]);
  assert.deepEqual(plainVideos(md, `${link}\n`), []);
  assert.deepEqual(plainVideos(md, "- https://youtu.be/short\n"), []);
});

test("moving png", () => {
  const chunks = (...ids) => Uint8Array.from([...PNG.subarray(0, 8), ...ids.flatMap(id => [0, 0, 0, 0, ...ascii(id), 0, 0, 0, 0])]);
  assert.equal(pngAnimated(chunks("IHDR", "acTL", "IDAT")), true);
  assert.equal(pngAnimated(chunks("IHDR", "IDAT", "acTL")), false);
  assert.equal(pngAnimated(PNG), false);
});

test("own line stays out of fences", () => {
  const text = "a\n```\ncode\nmore\n```\nb";
  const at = text.indexOf("code");
  assert.equal(ownLine(text, at, at, "X").text, "a\n```\ncode\nmore\n```\n\nX\n\nb");
  assert.equal(ownLine("```\ncode", 5, 5, "X").text, "```\ncode\n\nX\n\n");
  const two = "```\none\n```\n```\ntwo\n```\n";
  assert.equal(ownLine(two, two.indexOf("one"), two.indexOf("one"), "X").text, "```\none\n```\n\nX\n\n```\ntwo\n```\n");
});

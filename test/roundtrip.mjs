import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { header, setField, values, stash, unstash } from "../site/wikitext.js";

const PAGES = "pages";
const files = readdirSync(PAGES).filter(name => name.endsWith(".md"));

test("every page is read", () => assert.ok(files.length > 1 && files.includes("_template.md")));

for (const file of files) {
  const text = readFileSync(join(PAGES, file), "utf8");

  test(`${file} recomposes`, () => {
    const { head, body } = header(text);
    assert.ok(head, "has a header");
    assert.equal(head + body, text);
  });

  test(`${file} survives pictures`, () => {
    const { head, body } = header(text);
    const { text: shown, pictures } = stash(body);
    assert.equal(head + unstash(shown, pictures), text);
  });

  test(`${file} edits one line`, () => {
    const { head, body } = header(text);
    for (const key of ["title", "short", "words"]) {
      const edited = (setField(head, key, "Something new") + body).split("\n");
      const lines = text.split("\n");
      const changed = edited.filter((line, i) => line !== lines[i]).length;
      const added = edited.length - lines.length;
      assert.ok(added ? added === 1 && !values(head)[key] : changed === 1, key);
      assert.equal(values(setField(head, key, "Something new"))[key], "Something new");
    }
  });
}

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, symlinkSync, writeFileSync, readFileSync, appendFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";

const COPY = ["build.mjs", "package.json", "pages", "site", "site.txt", "typos"];
const PAGE = "---\ntitle: Held\nsection: Help\nshort: Waiting.\n---\n\n![Shot](../media/0123456789abcdef.webp)\n";

function copy() {
  const folder = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), "wiki-build-"));
  for (const name of COPY) cpSync(name, join(folder, name), { recursive: true });
  symlinkSync(resolve("node_modules"), join(folder, "node_modules"));
  return folder;
}

const build = folder => spawnSync(process.execPath, ["build.mjs"], { cwd: folder, encoding: "utf8" });

test("missing media fails", () => {
  const folder = copy();
  writeFileSync(join(folder, "pages", "held.md"), PAGE);
  const run = build(folder);
  assert.equal(run.status, 1);
  assert.match(run.stderr, /pages\/held\.md:7: \.\.\/media\/0123456789abcdef\.webp: This picture is waiting for approval in the postbox, or the file is missing from pages\/media\./);
});

test("contact in footer", () => {
  const folder = copy();
  appendFileSync(join(folder, "site.txt"), "contact: wiki@example.com\n");
  assert.equal(build(folder).status, 0);
  for (const page of ["index.html", "picker/index.html", "edit/index.html"]) {
    assert.ok(readFileSync(join(folder, "public", page), "utf8").includes('<footer class="contact">Questions or takedown requests: <a href="mailto:wiki@example.com">'), page);
  }
});

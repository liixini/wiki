import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, basename } from "node:path";
import { findPictures, mediaName, mediaType, MEDIA } from "../site/wikitext.js";

const OUT = process.env.PICTURES_SITE ?? "public";
const SOURCE = "source";
const KIB = 1024;
const IMAGE = /!\[([^\]\n]*)\]\(([^)\s]+)/g;
const FROM_PAGE = `../${MEDIA}/`;
const MARKDOWN_SPECIAL = /[\\`*_{}[\]<>()#+!|&~]/g;
const HEAD = ["Page", "Description", "Type", "Size", "Media file"];
const NONE = "No page has pictures.";
const UNKNOWN = "not a picture";

const cell = text => text.replace(/\s+/g, " ").trim().replace(MARKDOWN_SPECIAL, "\\$&");
const size = bytes => `${(bytes / KIB).toFixed(1)} KB`;
const row = cells => `| ${cells.join(" | ")} |`;

function rowsOf(page, text) {
  const rows = [];
  for (const match of text.matchAll(IMAGE)) {
    const [, description, target] = match;
    const [found] = findPictures(target);
    if (found && !found.malformed) {
      const bytes = Buffer.from(found.data, "base64");
      const hash = createHash("sha256").update(bytes).digest("hex");
      rows.push([page, description, found.type, size(found.bytes), mediaName(hash, found.type)]);
    } else if (found) {
      rows.push([page, description, UNKNOWN, "", ""]);
    } else if (target.startsWith(FROM_PAGE)) {
      const file = basename(target);
      const path = join(OUT, MEDIA, file);
      rows.push([page, description, mediaType(file) ?? UNKNOWN, existsSync(path) ? size(statSync(path).size) : "", file]);
    }
  }
  return rows;
}

const folder = join(OUT, SOURCE);
const all = readdirSync(folder).filter(name => name.endsWith(".md")).sort()
  .flatMap(name => rowsOf(basename(name, ".md"), readFileSync(join(folder, name), "utf8")));

if (!all.length) {
  console.log(NONE);
} else {
  console.log(row(HEAD.map(cell)));
  console.log(row(HEAD.map(() => "---")));
  for (const cells of all) console.log(row(cells.map(cell)));
}

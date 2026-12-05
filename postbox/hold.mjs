import { mkdir, readdir, readFile, rm, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { pictureSize, pictureFrames } from "../site/wikitext.js";

export const HOLD_ID = /^[0-9a-f]{12}$/;
const ID_BYTES = 6;
const META = "meta.json";
const PAGE = "page.md";
const PICTURES = "pictures";
const FRESH = ".tmp";
const BUILDING = ".tmp-";
const DIGEST = "sha256";

export const holdId = () => randomBytes(ID_BYTES).toString("hex");

export function holds({ dir, maxBytes, maxCount, now }) {
  const folder = id => {
    if (!HOLD_ID.test(id)) throw new Error("hold: bad id");
    return join(dir, id);
  };
  const metaFile = id => join(folder(id), META);

  async function get(id) {
    if (!HOLD_ID.test(id)) return null;
    try {
      return JSON.parse(await readFile(metaFile(id), "utf8"));
    } catch {
      return null;
    }
  }

  async function list() {
    const names = await readdir(dir).catch(() => []);
    const found = await Promise.all(names.filter(name => HOLD_ID.test(name)).map(get));
    return found.filter(Boolean);
  }

  async function room(bytes) {
    const held = await list();
    const total = held.reduce((sum, meta) => sum + meta.pictures.reduce((all, each) => all + each.bytes, 0), 0);
    return held.length < maxCount && total + bytes <= maxBytes;
  }

  async function save(id, meta) {
    const file = metaFile(id);
    await writeFile(file + FRESH, JSON.stringify(meta));
    await rename(file + FRESH, file);
  }

  async function put(id, { text, files, login, userId, kind, page }) {
    const building = join(dir, BUILDING + folder(id).slice(dir.length + 1));
    await mkdir(join(building, PICTURES), { recursive: true });
    const pictures = files.map(({ name, bytes }) => {
      const [width, height] = pictureSize(bytes);
      return { name, bytes: bytes.length, sha256: createHash(DIGEST).update(bytes).digest("hex"), width, height, frames: pictureFrames(bytes) };
    });
    await Promise.all(files.map(({ name, bytes }) => writeFile(join(building, PICTURES, name), bytes)));
    await writeFile(join(building, PAGE), text);
    await writeFile(join(building, META), JSON.stringify({ id, created: now(), login, userId, kind, page, pictures }));
    await rename(building, folder(id));
  }

  async function tidy() {
    const names = await readdir(dir).catch(() => []);
    const broken = await Promise.all(names.map(async name => name.startsWith(BUILDING) || (HOLD_ID.test(name) && !(await get(name)))));
    await Promise.all(names.filter((name, at) => broken[at]).map(name => rm(join(dir, name), { recursive: true, force: true })));
  }

  async function update(id, patch) {
    await save(id, { ...(await get(id)), ...patch });
  }

  async function picture(id, name) {
    const meta = await get(id);
    if (!meta?.pictures.some(each => each.name === name)) return null;
    return readFile(join(folder(id), PICTURES, name));
  }

  const drop = id => rm(folder(id), { recursive: true, force: true });

  return { get, list, room, put, update, picture, drop, tidy };
}

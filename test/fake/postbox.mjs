import { generateKeyPairSync, createHash } from "node:crypto";
import { readFileSync, mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { solve } from "../../site/wikitext.js";
import { postbox } from "../../postbox/server.mjs";
import { auth } from "../../postbox/auth.mjs";
import { DEFAULTS } from "../../postbox/config.mjs";
import { fakeGitHub, CLIENT } from "./github.mjs";

export const ORIGIN = "https://wiki.example";
export const PICKER = readFileSync("pages/picker.md", "utf8");
export const FILES = { "site.txt": readFileSync("site.txt", "utf8"), "pages/picker.md": PICKER };
export const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 2, 128, 0, 0, 1, 104, 8, 2, 0, 0, 0]);
export const PNG_NAME = `${createHash("sha256").update(PNG).digest("hex").slice(0, 16)}.png`;
export const SECRET_WORDS = "zebra-quartz-secret-line";
export const NEW_PAGE = `---\ntitle: Brand new\nsection: Help\nshort: A new page.\n---\n\n${SECRET_WORDS}\n\nhttps://youtu.be/dQw4w9WgXcQ\n`;
export const PICTURE_PAGE = `${NEW_PAGE}\n![Shot](data:image/png;base64,${PNG.toString("base64")})\n`;
export const OWNER = { login: "liixini", id: 1, created_at: "2015-01-01T00:00:00Z" };
const OWNER_ID = 1;
export const CONTRIBUTOR = { login: "contributor", id: 501, created_at: "2020-01-02T03:04:05Z" };
const BITS = 4;
const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
export { privateKey };

const freePort = () => new Promise(resolve => {
  const probe = createServer().listen(0, "127.0.0.1", () => {
    const { port } = probe.address();
    probe.close(() => resolve(port));
  });
});

export async function startBox(t, { files = FILES, pulls, fail, ...extra } = {}) {
  const clock = { now: Date.now() };
  const now = () => clock.now;
  const fake = await fakeGitHub({ files, pulls, fail, now });
  const logs = [];
  const port = await freePort();
  const url = `http://127.0.0.1:${port}`;
  const holdDir = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), "holds-"));
  const config = {
    ...DEFAULTS, repo: { owner: "liixini", name: "wiki" }, appId: "123", key: privateKey, secret: "s".repeat(32), origins: [ORIGIN], proxies: [],
    api: fake.url, oauth: fake.url, clientId: CLIENT.id, clientSecret: CLIENT.secret, publicUrl: url, holdDir, paused: false, ownerId: OWNER_ID, openPerSender: 50,
    now, log: line => logs.push(line), bits: BITS, ...extra,
  };
  const { server, sweep } = postbox(config);
  await new Promise(resolve => server.listen(port, "127.0.0.1", resolve));
  t.after(() => {
    server.close();
    server.closeAllConnections();
    fake.close();
  });
  const passFor = user => auth(config).issue(user).pass;
  const reviewFor = user => auth(config).issueReview(user).pass;
  return { url, fake, logs, clock, holdDir, sweep, passFor, reviewFor, config };
}

export const call = (url, path, { origin = ORIGIN, headers = {}, ...options } = {}) => fetch(url + path, { ...options, headers: { origin, ...headers } });

export async function challenge(url) {
  return (await call(url, "/challenge")).json();
}

export async function send(url, fields, { headers = {}, proof, pass } = {}) {
  const issued = proof ?? await challenge(url);
  const nonce = issued.nonce ?? await solve(issued);
  const response = await call(url, "/send", {
    method: "POST", headers: { "content-type": "application/json", ...(pass && { authorization: `Bearer ${pass}` }), ...headers },
    body: JSON.stringify({ challenge: issued.challenge, nonce, ...fields }),
  });
  return { status: response.status, body: await response.json() };
}

export const edit = extra => ({ kind: "edit", page: "picker", base: PICKER, text: PICKER.replace("title:", "title: Fresh"), ...extra });

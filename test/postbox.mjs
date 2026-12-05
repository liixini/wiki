import { test } from "node:test";
import assert from "node:assert/strict";
import { createVerify, createPublicKey } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { solve } from "../site/wikitext.js";
import { appJwt } from "../postbox/github.mjs";
import { DEFAULTS, fromEnv } from "../postbox/config.mjs";
import {
  startBox, call, challenge, send, edit, privateKey, ORIGIN, PICKER, NEW_PAGE, SECRET_WORDS,
} from "./fake/postbox.mjs";

const start = startBox;
const publicKey = createPublicKey(privateKey);

test("jwt shape", () => {
  const jwt = appJwt("123", privateKey, 1000);
  const [head, body, signature] = jwt.split(".");
  assert.deepEqual(JSON.parse(Buffer.from(head, "base64url")), { alg: "RS256", typ: "JWT" });
  assert.deepEqual(JSON.parse(Buffer.from(body, "base64url")), { iat: 940, exp: 1540, iss: "123" });
  assert.ok(createVerify("sha256").update(`${head}.${body}`).verify(publicKey, Buffer.from(signature, "base64url")));
});

test("token is cached", async t => {
  const box = await start(t);
  await send(box.url, edit());
  await send(box.url, edit());
  assert.equal(box.fake.state.tokens, 1);
  const app = box.fake.state.calls.filter(each => each.key.includes("/installation"));
  assert.ok(app.every(each => each.auth.split(".").length === 3));
  box.clock.now += DEFAULTS.challengeLife * 10;
  await send(box.url, edit());
  assert.equal(box.fake.state.tokens, 2);
});

test("challenge round trip", async t => {
  const box = await start(t);
  const issued = await challenge(box.url);
  assert.equal(issued.bits, 4);
  const nonce = await solve(issued);
  assert.equal((await send(box.url, edit(), { proof: { ...issued, nonce } })).status, 200);
  assert.match((await send(box.url, edit(), { proof: { ...issued, nonce } })).body.message, /used already/);
  const late = await challenge(box.url);
  const lateNonce = await solve(late);
  box.clock.now += DEFAULTS.challengeLife + 1;
  assert.match((await send(box.url, edit(), { proof: { ...late, nonce: lateNonce } })).body.message, /ran out of time/);
});

test("wrong or forged proof", async t => {
  const box = await start(t, { bits: 30 });
  const issued = await challenge(box.url);
  const wrong = await send(box.url, edit(), { proof: { ...issued, nonce: "1" } });
  assert.equal(wrong.status, 403);
  assert.match(wrong.body.message, /not solved/);
  const forged = await send(box.url, edit(), { proof: { challenge: issued.challenge.replace(/\.30\./, ".1."), nonce: "1" } });
  assert.match(forged.body.message, /did not come from/);
});

test("cors allowlist", async t => {
  const box = await start(t);
  const stranger = await call(box.url, "/challenge", { origin: "https://evil.example" });
  assert.equal(stranger.status, 403);
  assert.equal(stranger.headers.get("access-control-allow-origin"), null);
  const preflight = await call(box.url, "/send", { method: "OPTIONS" });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("access-control-allow-origin"), ORIGIN);
  assert.equal((await call(box.url, "/health", { origin: "" })).status, 200);
});

test("content type checked", async t => {
  const box = await start(t);
  const response = await call(box.url, "/send", { method: "POST", headers: { "content-type": "text/plain" }, body: "{}" });
  assert.equal(response.status, 415);
});

test("rate limit per ip", async t => {
  const box = await start(t, { sendsPerHour: 2, proxies: ["127.0.0.1"] });
  const from = ip => ({ headers: { "x-forwarded-for": `9.9.9.9, ${ip}` } });
  assert.equal((await send(box.url, edit(), from("1.1.1.1"))).status, 200);
  assert.equal((await send(box.url, edit(), from("1.1.1.1"))).status, 200);
  assert.equal((await send(box.url, edit(), from("1.1.1.1"))).status, 429);
  assert.equal((await send(box.url, edit(), from("2.2.2.2"))).status, 200);
  box.clock.now += DEFAULTS.challengeLife * 7;
  assert.equal((await send(box.url, edit(), from("1.1.1.1"))).status, 200);
});

test("untrusted forwarded header", async t => {
  const box = await start(t, { sendsPerHour: 1 });
  assert.equal((await send(box.url, edit(), { headers: { "x-forwarded-for": "1.1.1.1" } })).status, 200);
  assert.equal((await send(box.url, edit(), { headers: { "x-forwarded-for": "2.2.2.2" } })).status, 429);
});

test("body size cap", async t => {
  const box = await start(t, { bodyLimit: 1000 });
  const result = await send(box.url, edit({ text: "x".repeat(2000) }));
  assert.equal(result.status, 413);
  assert.match(result.body.message, /too big/);
  assert.equal(box.fake.state.calls.length, 0);
});

test("page name rules", async t => {
  const box = await start(t);
  const cases = [
    [{ kind: "new", page: "media", text: NEW_PAGE }, /uses this file name/],
    [{ kind: "new", page: "picker", text: NEW_PAGE }, /exists already/],
    [{ kind: "edit", page: "nowhere", text: NEW_PAGE }, /not on the wiki/],
    [{ kind: "new", page: "Bad Name", text: NEW_PAGE }, /lowercase words/],
  ];
  for (const [fields, message] of cases) {
    const result = await send(box.url, fields);
    assert.equal(result.status, 400);
    assert.match(result.body.message, message);
  }
});

test("credit name rules", async t => {
  const box = await start(t);
  for (const name of ["@someone", "two\nlines", "x".repeat(61), "a<b"]) assert.equal((await send(box.url, edit({ name }))).status, 400);
});

test("build problems pass through", async t => {
  const box = await start(t);
  const result = await send(box.url, { kind: "new", page: "broken", text: NEW_PAGE.replace("section: Help", "section: Nowhere") });
  assert.equal(result.status, 400);
  assert.match(result.body.message, /Line 3: section "Nowhere" is not one of/);
  const unclosed = await send(box.url, { kind: "new", page: "broken", text: `${NEW_PAGE}\n:::tab One\nx\n` });
  assert.match(unclosed.body.message, /never closed/);
});

test("stale edit answers 409", async t => {
  const box = await start(t);
  const result = await send(box.url, edit({ base: PICKER.replace("title:", "title: Older") }));
  assert.equal(result.status, 409);
  assert.equal(result.body.current, PICKER);
  assert.equal(box.fake.state.blobs.size, 0);
});

test("branch and pull request", async t => {
  const box = await start(t);
  const result = await send(box.url, edit({ name: "Ada Love_lace" }));
  const { refs, commits, made } = box.fake.state;
  assert.match(refs[0].ref, /^refs\/heads\/wiki\/picker-[0-9a-f]{6}$/);
  assert.deepEqual(commits[0].parents, ["c0ffee"]);
  assert.equal(commits[0].message, "Edit Fresh The picker and your library");
  assert.deepEqual(commits[0].author, { name: "Ada Love_lace", email: DEFAULTS.email });
  assert.equal(made[0].head, refs[0].ref.slice("refs/heads/".length));
  assert.equal(made[0].base, "main");
  assert.equal(made[0].title, commits[0].message);
  assert.match(made[0].body, /^Sent from the wiki editor\.\n\nPage title: `Fresh The picker and your library`\n\nThanks to Ada Love\\_lace\.\n\n<!-- wiki-postbox sender:ip-[0-9a-f]{16} -->$/);
  assert.deepEqual(result.body, { pr: "https://github.com/liixini/wiki/pull/41", number: 41, held: 0, reviewer: "the wiki team" });
});

test("anonymous author", async t => {
  const box = await start(t);
  await send(box.url, { kind: "new", page: "brand-new", text: NEW_PAGE });
  assert.equal(box.fake.state.commits[0].author.name, "Wiki contributor");
  assert.equal(box.fake.state.commits[0].message, "Add Brand new");
  assert.ok(!box.fake.state.made[0].body.includes("Thanks"));
});

test("open pull request cap", async t => {
  const mine = Array.from({ length: 3 }, (_, at) => ({ head: { ref: `wiki/page-${at}`, repo: { full_name: "liixini/wiki" } } }));
  const theirs = [{ head: { ref: "wiki/x", repo: { full_name: "someone/wiki" } } }, { head: { ref: "fix", repo: { full_name: "liixini/wiki" } } }];
  const box = await start(t, { openLimit: 3, pulls: [...mine, ...theirs] });
  const result = await send(box.url, edit());
  assert.equal(result.status, 503);
  assert.match(result.body.message, /queue/);
  assert.equal(box.fake.state.blobs.size, 0);
});

test("github failure is generic", async t => {
  const box = await start(t, { fail: "POST /repos/liixini/wiki/git/trees" });
  const result = await send(box.url, edit());
  assert.equal(result.status, 502);
  assert.deepEqual(Object.keys(result.body), ["message"]);
  assert.ok(box.logs.some(line => line.startsWith("github: 500")));
});

test("logs carry no text", async t => {
  const box = await start(t);
  await send(box.url, { kind: "new", page: "brand-new", name: "Secret Person", text: NEW_PAGE });
  await send(box.url, { kind: "new", page: "broken", name: "Secret Person", text: NEW_PAGE.replace("section: Help", "section: Nowhere") });
  const all = box.logs.join("\n");
  assert.ok(box.logs.some(line => line.startsWith("send: pr #41")));
  for (const secret of [SECRET_WORDS, "Secret Person", "Brand new", "Nowhere"]) assert.ok(!all.includes(secret), secret);
});

test("config from env", () => {
  const folder = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), "postbox-"));
  writeFileSync(join(folder, "key"), privateKey.export({ type: "pkcs8", format: "pem" }));
  writeFileSync(join(folder, "secret"), `${"k".repeat(40)}\n`);
  writeFileSync(join(folder, "client"), "client-secret\n");
  const env = {
    POSTBOX_REPO: "liixini/wiki", POSTBOX_APP_ID: "5", POSTBOX_KEY_FILE: join(folder, "key"), POSTBOX_SECRET_FILE: join(folder, "secret"), POSTBOX_ORIGINS: `${ORIGIN}, http://x`,
    POSTBOX_CLIENT_ID: "Iv1.x", POSTBOX_CLIENT_SECRET_FILE: join(folder, "client"), POSTBOX_PUBLIC_URL: "https://postbox.example/", POSTBOX_HOLD_DIR: folder,
    POSTBOX_OWNER_ID: "42",
  };
  const config = fromEnv(env);
  assert.deepEqual(config.repo, { owner: "liixini", name: "wiki" });
  assert.deepEqual(config.origins, [ORIGIN, "http://x"]);
  assert.equal(config.bodyLimit, 1536 * 1024);
  assert.equal(fromEnv({ ...env, POSTBOX_OPEN_LIMIT: "5" }).openLimit, 30);
  assert.equal(config.ownerId, 42);
  assert.equal(config.reviewer, "the wiki team");
  assert.equal(fromEnv({ ...env, POSTBOX_REVIEWER: "Liixini" }).reviewer, "Liixini");
  assert.equal(config.publicUrl, "https://postbox.example");
  assert.equal(config.clientSecret, "client-secret");
  assert.equal(config.paused, false);
  assert.equal(fromEnv({ ...env, POSTBOX_PAUSED: "1" }).paused, true);
  assert.ok(config.linkHosts.includes("github.com"));
  assert.throws(() => fromEnv({ ...env, POSTBOX_HOLD_DIR: "" }), /POSTBOX_HOLD_DIR/);
  assert.throws(() => fromEnv({ ...env, POSTBOX_ORIGINS: "" }), /POSTBOX_ORIGINS/);
  assert.throws(() => fromEnv({ ...env, POSTBOX_OWNER_ID: "liixini" }), /POSTBOX_OWNER_ID/);
  assert.throws(() => fromEnv({ ...env, POSTBOX_OWNER_ID: "" }), /POSTBOX_OWNER_ID/);
});

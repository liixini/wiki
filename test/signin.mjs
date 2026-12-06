import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { auth } from "../postbox/auth.mjs";
import { passMessage, signInUrl } from "../site/wikitext.js";
import { startBox, send, edit, ORIGIN, PICTURE_PAGE } from "./fake/postbox.mjs";

const USER = { login: "ada", id: 7, created_at: "2019-05-05T00:00:00Z" };
const MESSAGE = /const message = (\{.*?\});/;

async function begin(box, query = `origin=${encodeURIComponent(ORIGIN)}`) {
  const started = await fetch(`${box.url}/auth/start?${query}`, { redirect: "manual" });
  const cookie = started.headers.getSetCookie()[0]?.split(";")[0] ?? "";
  const authorize = started.headers.get("location");
  const back = authorize && await fetch(authorize, { redirect: "manual" });
  return { started, cookie, authorize, callback: back?.headers.get("location") };
}

const finish = (callback, cookie) => fetch(callback, { redirect: "manual", headers: { cookie } });

const signer = (now = () => 1000) => auth({
  secret: "s".repeat(32), clientId: "c", clientSecret: "x", oauth: "", api: "", publicUrl: "", origins: [], timeout: 1, passLife: 500, stateLife: 100, now,
});

test("sign-in round trip", async t => {
  const box = await startBox(t);
  box.fake.state.user = USER;
  const { started, cookie, authorize, callback } = await begin(box);
  assert.equal(started.status, 302);
  assert.match(started.headers.getSetCookie()[0], /^postbox_state=[\w-]+; Path=\/auth\/callback; Max-Age=600; HttpOnly; SameSite=Lax$/);
  const asked = new URL(authorize);
  assert.equal(asked.pathname, "/login/oauth/authorize");
  assert.equal(asked.searchParams.get("client_id"), "Iv1.fakeclient");
  assert.equal(asked.searchParams.get("redirect_uri"), `${box.url}/auth/callback`);
  const page = await finish(callback, cookie);
  assert.equal(page.status, 200);
  const csp = page.headers.get("content-security-policy");
  assert.match(csp, /default-src 'none'.*frame-ancestors 'none'.*script-src 'nonce-[\w-]+'/);
  const html = await page.text();
  assert.ok(html.includes(`window.opener.postMessage(message, "${ORIGIN}")`));
  const message = JSON.parse(MESSAGE.exec(html)[1]);
  assert.equal(message.login, "ada");
  assert.deepEqual(auth(box.config).verify(message.pass), { ...USER, exp: message.exp });
  assert.equal(box.fake.state.exchanges[0].client_secret, "fake-client-secret");
  assert.ok(!html.includes(box.fake.state.userToken));
  assert.ok(!box.logs.join("\n").includes(box.fake.state.userToken));
  assert.ok(!box.logs.join("\n").includes("ada"));
  assert.deepEqual(readdirSync(box.holdDir), []);
});

test("state is single use", async t => {
  const box = await startBox(t);
  const { cookie, callback } = await begin(box);
  assert.equal((await finish(callback, cookie)).status, 200);
  assert.equal((await finish(callback, cookie)).status, 400);
});

test("state needs its cookie", async t => {
  const box = await startBox(t);
  const { callback } = await begin(box);
  assert.equal((await finish(callback, "postbox_state=forged")).status, 400);
  assert.equal(box.fake.state.exchanges.length, 0);
});

test("state expires", async t => {
  const box = await startBox(t);
  const { cookie, callback } = await begin(box);
  box.clock.now += box.config.stateLife + 1;
  assert.equal((await finish(callback, cookie)).status, 400);
});

test("bad code fails cleanly", async t => {
  const box = await startBox(t);
  const { cookie, callback } = await begin(box);
  box.fake.state.codes.clear();
  const page = await finish(callback, cookie);
  assert.equal(page.status, 502);
  assert.match(await page.text(), /Sign-in did not work/);
});

test("unknown origin refused", async t => {
  const box = await startBox(t);
  const { started } = await begin(box, "origin=https%3A%2F%2Fevil.example");
  assert.equal(started.status, 400);
  assert.equal(started.headers.get("location"), null);
});

test("pass sign and verify", () => {
  const clock = { now: 1000 };
  const box = signer(() => clock.now);
  const { pass, exp } = box.issue(USER);
  assert.equal(exp, 1500);
  assert.deepEqual(box.verify(pass), { ...USER, exp });
  const [body, mark] = pass.split(".");
  const forged = Buffer.from(JSON.stringify({ ...USER, login: "liixini", exp })).toString("base64url");
  assert.equal(box.verify(`${forged}.${mark}`), null);
  assert.equal(box.verify(`${body}.${mark.slice(1)}x`), null);
  assert.equal(box.verify("junk"), null);
  clock.now = 1501;
  assert.equal(box.verify(pass), null);
});

test("pass keys differ", () => {
  const other = auth({ ...signer(), secret: "t".repeat(32), now: () => 1000 });
  assert.equal(signer().verify(other.issue(USER).pass), null);
});

test("bad pass is anonymous", async t => {
  const box = await startBox(t);
  const result = await send(box.url, { kind: "new", page: "brand-new", text: PICTURE_PAGE }, { pass: "nonsense.pass" });
  assert.equal(result.status, 403);
  assert.deepEqual(result.body, { message: "Pictures need a GitHub sign-in, so the team knows who sent them. Sign in below, or take the pictures out to send without an account.", signIn: true });
  box.clock.now += box.config.passLife + 1;
  const expired = await send(box.url, edit(), { pass: box.passFor(USER) });
  assert.equal(expired.status, 200);
});

test("signed-in author", async t => {
  const box = await startBox(t);
  await send(box.url, edit({ name: "Ignored Name" }), { pass: box.passFor(USER) });
  assert.deepEqual(box.fake.state.commits[0].author, { name: "ada", email: "7+ada@users.noreply.github.com" });
  assert.match(box.fake.state.made[0].body, /Sent by \[ada\]\(https:\/\/github\.com\/ada\)\./);
  assert.ok(!box.fake.state.made[0].body.includes("Ignored"));
});

test("message origin checked", () => {
  const data = { pass: "p.q", login: "ada", exp: 5 };
  assert.deepEqual(passMessage({ origin: "https://postbox.example", data }, "https://postbox.example"), data);
  assert.equal(passMessage({ origin: "https://evil.example", data }, "https://postbox.example"), null);
  assert.equal(passMessage({ origin: "https://postbox.example", data: "p.q" }, "https://postbox.example"), null);
  assert.equal(passMessage({ origin: "https://postbox.example", data: { pass: 1, login: "ada", exp: 5 } }, "https://postbox.example"), null);
  assert.equal(signInUrl("https://postbox.example", "https://wiki.example"), "https://postbox.example/auth/start?origin=https%3A%2F%2Fwiki.example");
});

test("editor checks the origin", () => {
  const editor = readFileSync(join("site", "editor.js"), "utf8");
  assert.ok(editor.includes("passMessage(event, new URL(postbox).origin)"));
});

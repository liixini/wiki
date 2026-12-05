import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { startBox, send, PICTURE_PAGE, PNG, PNG_NAME, OWNER, CONTRIBUTOR } from "./fake/postbox.mjs";

const TOKEN = /name="token" value="([^"]+)"/;
const DAY = 86_400_000;

async function held(t, extra) {
  const box = await startBox(t, extra);
  const result = await send(box.url, { kind: "new", page: "brand-new", text: PICTURE_PAGE }, { pass: box.passFor(CONTRIBUTOR) });
  const [id] = readdirSync(box.holdDir);
  return { box, result, id };
}

const visit = (box, path, user, options = {}) => fetch(`${box.url}${path}`, { redirect: "manual", ...options, headers: { ...(user && { cookie: `postbox_pass=${box.reviewFor(user)}` }), ...options.headers } });

async function decide(box, id, action, user = OWNER) {
  const page = await (await visit(box, `/review/${id}`, user)).text();
  const token = TOKEN.exec(page)[1];
  return visit(box, `/review/${id}/${action}`, user, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: box.url }, body: `token=${token}` });
}

test("pictures are held", async t => {
  const { box, result, id } = await held(t);
  assert.deepEqual(result.body, { pr: "https://github.com/liixini/wiki/pull/41", number: 41, held: 1, reviewer: "the wiki team" });
  assert.deepEqual(box.fake.state.trees[0].tree.map(entry => entry.path), ["pages/brand-new.md"]);
  const page = [...box.fake.state.blobs.values()][0].content;
  assert.ok(page.includes(`![Shot](../media/${PNG_NAME})`));
  const meta = JSON.parse(readFileSync(join(box.holdDir, id, "meta.json"), "utf8"));
  assert.equal(meta.login, "contributor");
  assert.equal(meta.number, 41);
  assert.match(meta.branch, /^wiki\/brand-new-[0-9a-f]{6}$/);
  assert.deepEqual(meta.pictures.map(({ name, bytes, width, height }) => [name, bytes, width, height]), [[PNG_NAME, PNG.length, 640, 360]]);
  assert.deepEqual(readFileSync(join(box.holdDir, id, "pictures", PNG_NAME)), PNG);
  assert.equal(readFileSync(join(box.holdDir, id, "page.md"), "utf8"), page);
  assert.ok(box.fake.state.made[0].body.includes(`1 picture waiting for approval: ${box.url}/review/${id}`));
  assert.ok(!readFileSync(join(box.holdDir, id, "meta.json"), "utf8").includes(box.fake.state.userToken));
});

test("hold count cap", async t => {
  const { box } = await held(t, { holdCount: 1 });
  const second = await send(box.url, { kind: "new", page: "other-page", text: PICTURE_PAGE }, { pass: box.passFor(CONTRIBUTOR) });
  assert.equal(second.status, 503);
  assert.match(second.body.message, /queue of pictures/);
  assert.equal(readdirSync(box.holdDir).length, 1);
});

test("hold bytes cap", async t => {
  const box = await startBox(t, { holdBytes: PNG.length - 1 });
  const result = await send(box.url, { kind: "new", page: "brand-new", text: PICTURE_PAGE }, { pass: box.passFor(CONTRIBUTOR) });
  assert.equal(result.status, 503);
  assert.equal(box.fake.state.made.length, 0);
});

test("failed pull drops hold", async t => {
  const box = await startBox(t, { fail: "POST /repos/liixini/wiki/pulls" });
  const result = await send(box.url, { kind: "new", page: "brand-new", text: PICTURE_PAGE }, { pass: box.passFor(CONTRIBUTOR) });
  assert.equal(result.status, 502);
  assert.deepEqual(readdirSync(box.holdDir), []);
});

test("review is owner only", async t => {
  const { box, id } = await held(t);
  const stranger = await visit(box, `/review/${id}`);
  assert.equal(stranger.status, 403);
  assert.match(await stranger.text(), new RegExp(`href="/auth/start\\?review=${id}"`));
  const other = await visit(box, `/review/${id}`, CONTRIBUTOR);
  assert.match(await other.text(), /signed in as contributor/);
  assert.equal((await visit(box, `/review/${id}/picture/${PNG_NAME}`, CONTRIBUTOR)).status, 403);
  const owner = await visit(box, `/review/${id}`, OWNER);
  assert.equal(owner.status, 200);
  assert.match(owner.headers.get("content-security-policy"), /default-src 'none'/);
  const page = await owner.text();
  assert.ok(page.includes(`${PNG_NAME}, 1 KB, 640 × 360 pixels`));
  assert.ok(page.includes("sent by contributor"));
});

test("review pictures served safely", async t => {
  const { box, id } = await held(t);
  const picture = await visit(box, `/review/${id}/picture/${PNG_NAME}`, OWNER);
  assert.equal(picture.headers.get("content-type"), "image/png");
  assert.equal(picture.headers.get("content-security-policy"), "default-src 'none'");
  assert.equal(picture.headers.get("x-content-type-options"), "nosniff");
  assert.equal(picture.headers.get("content-disposition"), "inline");
  assert.deepEqual(Buffer.from(await picture.arrayBuffer()), PNG);
  assert.equal((await visit(box, `/review/${id}/picture/..%2Fmeta.json`, OWNER)).status, 404);
});

test("review owner via sign-in", async t => {
  const { box, id } = await held(t);
  box.fake.state.user = OWNER;
  const started = await fetch(`${box.url}/auth/start?review=${id}`, { redirect: "manual" });
  const back = await fetch(started.headers.get("location"), { redirect: "manual" });
  const done = await fetch(back.headers.get("location"), { redirect: "manual", headers: { cookie: started.headers.getSetCookie()[0].split(";")[0] } });
  assert.equal(done.status, 303);
  assert.equal(done.headers.get("location"), `/review/${id}`);
  const pass = done.headers.getSetCookie().find(each => each.startsWith("postbox_pass="));
  assert.match(pass, /Path=\/review\/; Max-Age=28800; HttpOnly; SameSite=Lax/);
  const page = await fetch(`${box.url}/review/${id}`, { headers: { cookie: pass.split(";")[0] } });
  assert.equal(page.status, 200);
});

test("approve needs the token", async t => {
  const { box, id } = await held(t);
  const forged = await visit(box, `/review/${id}/approve`, OWNER, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "token=nope" });
  assert.equal(forged.status, 403);
  const page = await (await visit(box, `/review/${id}`, OWNER)).text();
  const token = TOKEN.exec(page)[1];
  const crossSite = await visit(box, `/review/${id}/approve`, OWNER, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://evil.example" }, body: `token=${token}` });
  assert.equal(crossSite.status, 403);
  assert.ok(existsSync(join(box.holdDir, id)));
  assert.equal(box.fake.state.moves.length, 0);
});

test("approve commits pictures", async t => {
  const { box, id } = await held(t);
  const branch = box.fake.state.refs[0].ref.slice("refs/heads/".length);
  const response = await decide(box, id, "approve");
  assert.equal(response.status, 200);
  const [, approval] = box.fake.state.commits;
  assert.deepEqual(approval.parents, ["commit-1"]);
  assert.equal(approval.message, "Add 1 approved picture");
  assert.deepEqual(approval.author, { name: "contributor", email: "501+contributor@users.noreply.github.com" });
  const [tree] = box.fake.state.trees.slice(-1);
  assert.equal(tree.base_tree, "tree-of-commit-1");
  assert.deepEqual(tree.tree.map(entry => entry.path), [`pages/media/${PNG_NAME}`]);
  assert.deepEqual(Buffer.from(box.fake.state.blobs.get(tree.tree[0].sha).content, "base64"), PNG);
  assert.deepEqual(box.fake.state.moves, [{ branch, sha: "commit-2" }]);
  assert.deepEqual(box.fake.state.comments, [{ number: 41, body: "Pictures approved." }]);
  assert.ok(!existsSync(join(box.holdDir, id)));
});

test("reject closes the pull", async t => {
  const { box, id } = await held(t);
  const branch = box.fake.state.refs[0].ref.slice("refs/heads/".length);
  await decide(box, id, "reject");
  assert.deepEqual(box.fake.state.closed, [41]);
  assert.deepEqual(box.fake.state.deleted, [branch]);
  assert.match(box.fake.state.comments[0].body, /not approved/);
  assert.ok(!existsSync(join(box.holdDir, id)));
});

test("sweep expires holds", async t => {
  const { box, id } = await held(t);
  await box.sweep();
  assert.ok(existsSync(join(box.holdDir, id)));
  box.clock.now += 15 * DAY;
  await box.sweep();
  assert.deepEqual(box.fake.state.closed, [41]);
  assert.match(box.fake.state.comments[0].body, /waited too long/);
  assert.ok(!existsSync(join(box.holdDir, id)));
});

test("sweep drops closed pulls", async t => {
  const { box, id } = await held(t);
  box.fake.state.pulls[0].state = "closed";
  await box.sweep();
  assert.ok(!existsSync(join(box.holdDir, id)));
  assert.deepEqual(box.fake.state.closed, []);
});

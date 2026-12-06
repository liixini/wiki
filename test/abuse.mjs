import { test } from "node:test";
import assert from "node:assert/strict";
import { startBox, send, call, edit, PICKER, NEW_PAGE, PICTURE_PAGE, CONTRIBUTOR, FILES } from "./fake/postbox.mjs";

const withLink = link => ({ kind: "new", page: "linked", text: `${NEW_PAGE}\n${link}\n` });

test("anonymous pictures refused", async t => {
  const box = await startBox(t);
  const result = await send(box.url, { kind: "new", page: "brand-new", text: PICTURE_PAGE });
  assert.equal(result.status, 403);
  assert.deepEqual(result.body, { message: "Pictures need a GitHub sign-in, so the team knows who sent them. Sign in below, or take the pictures out to send without an account.", signIn: true });
  assert.equal(box.fake.state.calls.length, 0);
});

test("anonymous allowed links", async t => {
  const box = await startBox(t, { sendsPerHour: 50 });
  const links = [
    "[Repo](https://github.com/liixini/skwd)", "[Gist](https://gist.GitHub.com/x)", "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "[Page](../picker/)",
    "<https://discord.gg/abc>", "www.wallpaperengine.io/en", "[Raw](https://raw.githubusercontent.com/a/b)",
  ];
  for (const link of links) assert.equal((await send(box.url, withLink(link))).status, 200, link);
});

test("anonymous outside links", async t => {
  const box = await startBox(t, { sendsPerHour: 50 });
  const links = [
    "[Shop](https://evil.example/x)", "https://evil.example/bare", "[Look](https://github.com.evil.example/)", "[P](https://xn--gthub-zsa.com/)",
    "[Proto](//evil.example/x)", "www.evil-site.com/page", "![Hot](https://evil.example/x.png)", "[Mail](mailto:me@evil.example)",
  ];
  for (const link of links) {
    const result = await send(box.url, withLink(link));
    assert.equal(result.status, 400, link);
    assert.deepEqual(result.body, { message: "Links to other sites need a GitHub sign-in, so the team knows who sent them. Without one you can link GitHub, YouTube, Discord, Steam and Wallpaper Engine. Sign in below, or take the other links out.", signIn: true }, link);
  }
});

test("existing links stay allowed", async t => {
  const page = PICKER.replace("- Change", "See [Arch](https://archlinux.org/).\n\n- Change");
  const box = await startBox(t, { files: { ...FILES, "pages/picker.md": page } });
  const result = await send(box.url, { kind: "edit", page: "picker", base: page, text: page.replace("title:", "title: Fresh") });
  assert.equal(result.status, 200);
});

test("signed-in links", async t => {
  const box = await startBox(t);
  const pass = box.passFor(CONTRIBUTOR);
  assert.equal((await send(box.url, withLink("[Shop](https://evil.example/x)"), { pass })).status, 200);
  const plain = await send(box.url, { ...withLink("[Old](http://evil.example/x)"), page: "linked-two" }, { pass });
  assert.equal(plain.status, 400);
  assert.equal(plain.body.message, "Links to other sites must start with https://.");
});

test("per-login limits", async t => {
  const box = await startBox(t, { loginPerHour: 2, loginPerDay: 3, sendsPerHour: 50 });
  const pass = box.passFor(CONTRIBUTOR);
  const other = box.passFor({ ...CONTRIBUTOR, login: "Other", id: 9 });
  assert.equal((await send(box.url, edit(), { pass })).status, 200);
  assert.equal((await send(box.url, edit(), { pass })).status, 200);
  const third = await send(box.url, edit(), { pass });
  assert.equal(third.status, 429);
  assert.match(third.body.message, /lately/);
  assert.equal((await send(box.url, edit(), { pass: other })).status, 200);
  box.clock.now += 3_600_001;
  assert.equal((await send(box.url, edit(), { pass })).status, 200);
  assert.equal((await send(box.url, edit(), { pass })).status, 429);
});

test("ipv6 shares a /64", async t => {
  const box = await startBox(t, { sendsPerHour: 1, proxies: ["127.0.0.1"] });
  const from = ip => ({ headers: { "x-forwarded-for": ip } });
  assert.equal((await send(box.url, edit(), from("2001:db8:1:2::1"))).status, 200);
  assert.equal((await send(box.url, edit(), from("2001:db8:1:2:ffff::9"))).status, 429);
  assert.equal((await send(box.url, edit(), from("2001:db8:1:3::1"))).status, 200);
});

test("global daily sends", async t => {
  const box = await startBox(t, { dailySends: 1 });
  assert.equal((await send(box.url, edit())).status, 200);
  const second = await send(box.url, edit());
  assert.equal(second.status, 503);
  assert.match(second.body.message, /all it can for today/);
  box.clock.now += 86_400_001;
  assert.equal((await send(box.url, edit())).status, 200);
});

test("global daily bytes", async t => {
  const box = await startBox(t, { dailyBytes: PICKER.length * 1.5 });
  assert.equal((await send(box.url, edit())).status, 200);
  assert.equal((await send(box.url, edit())).status, 503);
});

test("refusals do not count", async t => {
  const box = await startBox(t, { dailySends: 1 });
  assert.equal((await send(box.url, { kind: "new", page: "media", text: NEW_PAGE })).status, 400);
  assert.equal((await send(box.url, edit())).status, 200);
});

test("kill switch", async t => {
  const box = await startBox(t, { paused: true });
  const issued = await call(box.url, "/challenge");
  assert.equal(issued.status, 503);
  assert.deepEqual(await issued.json(), { message: "The postbox is closed for now." });
  const sent = await send(box.url, edit(), { proof: { challenge: "x", nonce: "1" } });
  assert.equal(sent.status, 503);
  assert.equal(box.fake.state.calls.length, 0);
});

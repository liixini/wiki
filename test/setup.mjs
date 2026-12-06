import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const run = promisify(execFile);
const SETUP = new URL("../postbox/setup.sh", import.meta.url).pathname;
const ENV_LINES = "POSTBOX_APP_ID=99\nPOSTBOX_CLIENT_ID=Iv1.postbox\nPOSTBOX_OWNER=liixini\nPOSTBOX_OWNER_ID=1\nPOSTBOX_PAUSED=1\n";
const OLD_SECRET = "postbox client secret\n";
const ID = "Ov23liSignIn";
const SECRET = "sign-in-secret";

function installed() {
  const root = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), "setup-"));
  const secrets = join(root, "secrets");
  mkdirSync(secrets);
  writeFileSync(join(secrets, "app-key.pem"), "postbox key\n");
  writeFileSync(join(secrets, "client-secret"), OLD_SECRET);
  chmodSync(join(secrets, "client-secret"), 0o400);
  chmodSync(secrets, 0o500);
  writeFileSync(join(root, "postbox.env"), ENV_LINES, { mode: 0o600 });
  return { root, secrets };
}

function setup(root, typed, ...args) {
  const env = { ...process.env, POSTBOX_SETUP_ROOT: root, POSTBOX_SETUP_DOCKER: "0" };
  const pending = run("bash", [SETUP, ...args], { env });
  pending.child.stdin.end(typed);
  return pending.catch(failed => failed);
}

const mode = folder => statSync(folder).mode & 0o777;

test("setup moves sign-in to the OAuth App", async () => {
  const { root, secrets } = installed();
  const result = await setup(root, ` ${SECRET}\r\n`, "signin", ID);
  assert.equal(result.code, undefined, result.stderr);
  assert.equal(readFileSync(join(secrets, "client-secret"), "utf8"), `${SECRET}\n`);
  assert.equal(readFileSync(join(secrets, "postbox-client-secret"), "utf8"), OLD_SECRET);
  assert.equal(readFileSync(join(secrets, "app-key.pem"), "utf8"), "postbox key\n");
  assert.equal(readFileSync(join(root, "postbox.env"), "utf8"), ENV_LINES.replace("Iv1.postbox", ID));
  assert.equal(mode(secrets), 0o500);
  assert.equal(statSync(join(root, "postbox.env")).mode & 0o777, 0o600);
  assert.doesNotMatch(result.stdout + result.stderr, new RegExp(SECRET));
  const again = await setup(root, "fixed-typo\n", "signin", ID);
  assert.equal(again.code, undefined, again.stderr);
  assert.equal(readFileSync(join(secrets, "client-secret"), "utf8"), "fixed-typo\n");
  assert.equal(readFileSync(join(secrets, "postbox-client-secret"), "utf8"), OLD_SECRET);
});

test("setup finishes a swap that stopped halfway", async () => {
  const { root, secrets } = installed();
  chmodSync(secrets, 0o700);
  renameSync(join(secrets, "client-secret"), join(secrets, "postbox-client-secret"));
  chmodSync(secrets, 0o500);
  const result = await setup(root, `${SECRET}\n`, "signin", ID);
  assert.equal(result.code, undefined, result.stderr);
  assert.equal(readFileSync(join(secrets, "client-secret"), "utf8"), `${SECRET}\n`);
  assert.equal(readFileSync(join(secrets, "postbox-client-secret"), "utf8"), OLD_SECRET);
});

test("setup writes nothing without a usable client id and secret", async () => {
  for (const [typed, id, said] of [["\n", ID, /No client secret/], [" \t\r\n", ID, /No client secret/], [`${SECRET}\n`, "x/y&z", /does not look like a client id/], [`${SECRET}\n`, "", /signin CLIENT_ID/]]) {
    const { root, secrets } = installed();
    const result = await setup(root, typed, "signin", id);
    assert.match(result.stderr, said);
    assert.equal(readFileSync(join(secrets, "client-secret"), "utf8"), OLD_SECRET);
    assert.equal(readFileSync(join(root, "postbox.env"), "utf8"), ENV_LINES);
    assert.equal(mode(secrets), 0o500);
  }
});

test("setup checks the install before it asks for the secret", async () => {
  const broken = [
    ({ secrets }) => {
      chmodSync(secrets, 0o700);
      rmSync(join(secrets, "client-secret"));
      chmodSync(secrets, 0o500);
    },
    ({ root }) => writeFileSync(join(root, "postbox.env"), "POSTBOX_APP_ID=99\n"),
  ];
  for (const breakIt of broken) {
    const install = installed();
    breakIt(install);
    const result = await setup(install.root, `${SECRET}\n`, "signin", ID);
    assert.match(result.stderr, /Set up the postbox App first/);
    assert.equal(mode(install.secrets), 0o500);
  }
});

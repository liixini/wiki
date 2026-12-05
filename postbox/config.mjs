import { readFileSync } from "node:fs";
import { createPrivateKey } from "node:crypto";
import { PICTURE_LIMITS, encodedBytes } from "../site/wikitext.js";
import { PROOF_BITS } from "./challenge.mjs";
import { LINK_HOSTS, hostList } from "./rules.mjs";
import { HOUR, DAY, COUNTER_SIZE } from "./limits.mjs";

const KIB = 1024;
const MIB = KIB * KIB;
const MINUTE = 60_000;
const ON = "1";
const TRAILING_SLASH = /\/+$/;
const SECRET_MIN = 32;
const REPO = /^([\w.-]+)\/([\w.-]+)$/;
const OWNER_ID = /^\d+$/;
const LIST = ",";
const ENV = {
  repo: "POSTBOX_REPO", appId: "POSTBOX_APP_ID", keyFile: "POSTBOX_KEY_FILE", secretFile: "POSTBOX_SECRET_FILE", origins: "POSTBOX_ORIGINS",
  clientId: "POSTBOX_CLIENT_ID", clientSecretFile: "POSTBOX_CLIENT_SECRET_FILE", publicUrl: "POSTBOX_PUBLIC_URL", holdDir: "POSTBOX_HOLD_DIR",
  owner: "POSTBOX_OWNER", ownerId: "POSTBOX_OWNER_ID", paused: "POSTBOX_PAUSED", reviewer: "POSTBOX_REVIEWER",
  port: "POSTBOX_PORT", proxies: "POSTBOX_TRUSTED_PROXY", api: "POSTBOX_API", oauth: "POSTBOX_OAUTH",
};
const REQUIRED = ["repo", "appId", "keyFile", "secretFile", "origins", "clientId", "clientSecretFile", "publicUrl", "holdDir", "ownerId"];

export const LIMITS = {
  bits: PROOF_BITS,
  bodyLimit: 512 * KIB + 2 * encodedBytes(PICTURE_LIMITS.total),
  sendsPerHour: 10,
  loginPerHour: 10,
  loginPerDay: 30,
  dailySends: 200,
  dailyBytes: 100 * MIB,
  openLimit: 30,
  openPerSender: 3,
  holdCount: 50,
  holdBytes: 200 * MIB,
  holdLife: 14 * DAY,
  authPerHour: 30,
  challengesPerHour: 60,
  stateLimit: 1000,
  spentLimit: 10_000,
  counterSize: COUNTER_SIZE,
  titleLimit: 120,
  slugLimit: 80,
  flagLimit: 20,
  timeout: 10_000,
  challengeLife: 10 * MINUTE,
  stateLife: 10 * MINUTE,
  passLife: 8 * HOUR,
  sweepEvery: HOUR,
};

export const DEFAULTS = {
  ...LIMITS, port: 8080, api: "https://api.github.com", oauth: "https://github.com", email: "wiki-postbox@noreply.invalid",
  owner: "liixini", reviewer: "the wiki team", linkHosts: hostList(LINK_HOSTS), paused: false,
};

const listOf = value => (value ?? "").split(LIST).map(item => item.trim()).filter(Boolean);

export function fromEnv(env) {
  const missing = REQUIRED.filter(key => !env[ENV[key]]).map(key => ENV[key]);
  if (missing.length) throw new Error(`postbox: set ${missing.join(", ")}`);
  const repo = env[ENV.repo].match(REPO);
  if (!repo) throw new Error(`postbox: ${ENV.repo} must look like owner/name`);
  if (!OWNER_ID.test(env[ENV.ownerId])) throw new Error(`postbox: ${ENV.ownerId} must be the owner's numeric GitHub id`);
  const port = env[ENV.port] ? Number(env[ENV.port]) : DEFAULTS.port;
  if (!Number.isInteger(port) || port <= 0) throw new Error(`postbox: ${ENV.port} must be a port number`);
  const secret = readFileSync(env[ENV.secretFile], "utf8").trim();
  if (secret.length < SECRET_MIN) throw new Error(`postbox: the secret file needs at least ${SECRET_MIN} characters`);
  return {
    ...DEFAULTS,
    port,
    repo: { owner: repo[1], name: repo[2] },
    appId: env[ENV.appId],
    key: createPrivateKey(readFileSync(env[ENV.keyFile], "utf8")),
    secret,
    clientId: env[ENV.clientId],
    clientSecret: readFileSync(env[ENV.clientSecretFile], "utf8").trim(),
    publicUrl: env[ENV.publicUrl].replace(TRAILING_SLASH, ""),
    holdDir: env[ENV.holdDir],
    owner: env[ENV.owner] || DEFAULTS.owner,
    ownerId: Number(env[ENV.ownerId]),
    paused: env[ENV.paused] === ON,
    reviewer: env[ENV.reviewer] || DEFAULTS.reviewer,
    origins: listOf(env[ENV.origins]),
    proxies: listOf(env[ENV.proxies]),
    api: env[ENV.api] || DEFAULTS.api,
    oauth: env[ENV.oauth] || DEFAULTS.oauth,
    now: Date.now,
    log: console.log,
  };
}

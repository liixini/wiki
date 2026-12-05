import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { POSTBOX_PATHS, AUTH_PATHS, STATUS, JSON_TYPE, pictureKind, escape } from "../site/wikitext.js";
import { github, GitHubFailure } from "./github.mjs";
import { challenges } from "./challenge.mjs";
import { proxies, clientIp, ipKey, windowCounter, HOUR, DAY, HIT } from "./limits.mjs";
import { sender, REVIEW_PATH } from "./send.mjs";
import { auth } from "./auth.mjs";
import { holds, HOLD_ID } from "./hold.mjs";
import { moderation } from "./review.mjs";
import { handoff, notice, signIn, reviewPage, STYLE_PATH } from "./pages.mjs";
import { SAY } from "./say.mjs";

const REQUEST_TIMEOUT = 60_000;
const FORM_LIMIT = 4096;
const NONCE_BYTES = 16;
const MS_PER_SECOND = 1000;
const PREFLIGHT_AGE = "600";
const STYLE = readFileSync(new URL("./postbox.css", import.meta.url));
const CORS = { methods: "GET, POST, OPTIONS", headers: "Content-Type, Authorization" };
const TYPES = { text: "text/plain; charset=utf-8", json: `${JSON_TYPE}; charset=utf-8`, html: "text/html; charset=utf-8", css: "text/css; charset=utf-8", form: "application/x-www-form-urlencoded" };
const QUERY = "?";
const SLASH = "/";
const BEARER = "Bearer ";
const COOKIES = { state: "postbox_state", pass: "postbox_pass" };
const COOKIE_FLAGS = ["HttpOnly", "SameSite=Lax"];
const SECURE_FLAG = "Secure";
const SECURE_SCHEME = "https:";
const PAGE_CSP = "default-src 'none'; style-src 'self'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";
const PICTURE_CSP = "default-src 'none'";
const IMAGE_TYPE = "image/";
const HEADER = {
  type: "content-type", length: "content-length", origin: "access-control-allow-origin", vary: "vary", connection: "connection",
  methods: "access-control-allow-methods", headers: "access-control-allow-headers", age: "access-control-max-age", csp: "content-security-policy",
  sniff: "x-content-type-options", frame: "x-frame-options", referrer: "referrer-policy", cache: "cache-control", location: "location",
  cookie: "set-cookie", disposition: "content-disposition",
};
const SAFE = { sniff: "nosniff", frame: "DENY", referrer: "same-origin", cache: "no-store", inline: "inline" };
const VARY_ORIGIN = "Origin";
const CLOSE = "close";
const PREFLIGHT = "OPTIONS";
const ACTIONS = { picture: "picture", approve: "approve", reject: "reject" };
const API = { [POSTBOX_PATHS.challenge]: "GET", [POSTBOX_PATHS.send]: "POST" };

function reply(response, status, body) {
  response.writeHead(status, { [HEADER.type]: TYPES.json });
  response.end(JSON.stringify(body));
}

function html(response, status, body, csp = PAGE_CSP, extra = {}) {
  response.writeHead(status, {
    [HEADER.type]: TYPES.html, [HEADER.csp]: csp, [HEADER.sniff]: SAFE.sniff, [HEADER.frame]: SAFE.frame, [HEADER.referrer]: SAFE.referrer, [HEADER.cache]: SAFE.cache, ...extra,
  });
  response.end(body);
}

function readBody(request, limit) {
  if (Number(request.headers[HEADER.length] ?? 0) > limit) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on("data", chunk => {
      size += chunk.length;
      if (size <= limit) chunks.push(chunk);
      else resolve(null);
    });
    request.on("end", () => resolve(Buffer.concat(chunks).toString()));
    request.on("error", reject);
  });
}

const parse = raw => {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

const cookieOf = (request, name) => (request.headers.cookie ?? "").split(";").map(part => part.trim()).find(part => part.startsWith(`${name}=`))?.slice(name.length + 1) ?? "";

export function postbox(config) {
  const { log, now } = config;
  const secure = config.publicUrl.startsWith(SECURE_SCHEME);
  const home = new URL(config.publicUrl).origin;
  const counter = (limit, span) => windowCounter({ limit, span, size: config.counterSize, now });
  const counters = {
    ip: counter(config.sendsPerHour, HOUR), loginHour: counter(config.loginPerHour, HOUR), loginDay: counter(config.loginPerDay, DAY),
    daySends: counter(config.dailySends, DAY), dayBytes: counter(config.dailyBytes, DAY),
    auth: counter(config.authPerHour, HOUR), challenge: counter(config.challengesPerHour, HOUR),
  };
  const proofs = challenges({ secret: config.secret, bits: config.bits, life: config.challengeLife, spentLimit: config.spentLimit, now });
  const trusted = proxies(config.proxies);
  const hub = github(config);
  const store = holds({ dir: config.holdDir, maxBytes: config.holdBytes, maxCount: config.holdCount, now });
  const signer = auth(config);
  const moderator = moderation({ github: hub, holds: store, secret: config.secret, owner: config.owner, ownerId: config.ownerId, holdLife: config.holdLife, now, log });
  const send = sender({
    github: hub, proofs, holds: store, counters, email: config.email, hosts: config.linkHosts, publicUrl: config.publicUrl, secret: config.secret,
    limits: config, reviewer: config.reviewer, log,
  });
  const addressOf = request => ipKey(clientIp(request, trusted));
  const tooMany = (status, respond) => respond(status === HIT.full ? STATUS.full : STATUS.busy, status === HIT.full ? SAY.crowded : SAY.busy);
  const cookie = (name, value, path, age) => [`${name}=${value}`, `Path=${path}`, `Max-Age=${Math.floor(age / MS_PER_SECOND)}`, ...COOKIE_FLAGS, ...(secure ? [SECURE_FLAG] : [])].join("; ");

  async function receive(request, response) {
    if (!request.headers[HEADER.type]?.startsWith(JSON_TYPE)) return reply(response, STATUS.type, { message: SAY.type });
    const address = addressOf(request);
    const allowed = counters.ip.hit(address);
    if (allowed !== HIT.ok) return tooMany(allowed, (status, message) => reply(response, status, { message }));
    const raw = await readBody(request, config.bodyLimit);
    if (raw === null) {
      response.setHeader(HEADER.connection, CLOSE);
      return reply(response, STATUS.tooBig, { message: SAY.tooBig });
    }
    const bearer = request.headers.authorization ?? "";
    const who = bearer.startsWith(BEARER) ? signer.verify(bearer.slice(BEARER.length)) : null;
    const answer = await send(parse(raw), who, address);
    log(`send: ${answer.status}${who ? ", signed in" : ""}`);
    return reply(response, answer.status, answer.body);
  }

  function startAuth(url, response) {
    const origin = url.searchParams.get("origin");
    const review = url.searchParams.get("review") ?? "";
    const mode = signer.allowedOrigin(origin) ? { origin } : HOLD_ID.test(review) ? { review } : null;
    if (!mode) return html(response, STATUS.bad, notice(SAY.web.authFailed, SAY.origin));
    const started = signer.start(mode);
    if (!started) return html(response, STATUS.full, notice(SAY.web.authFailed, SAY.crowded));
    const { nonce, location } = started;
    response.writeHead(STATUS.found, { [HEADER.location]: location, [HEADER.cookie]: cookie(COOKIES.state, nonce, AUTH_PATHS.callback, config.stateLife), [HEADER.cache]: SAFE.cache });
    return response.end();
  }

  async function finishAuth(request, url, response) {
    const forget = { [HEADER.cookie]: cookie(COOKIES.state, "", AUTH_PATHS.callback, 0) };
    const mode = signer.claim(url.searchParams.get("state") ?? "", cookieOf(request, COOKIES.state));
    if (!mode) return html(response, STATUS.bad, notice(SAY.web.authFailed, SAY.web.authAgain), PAGE_CSP, forget);
    const user = await signer.exchange(url.searchParams.get("code") ?? "").catch(error => {
      log(error.message);
      return null;
    });
    if (!user) return html(response, STATUS.upstream, notice(SAY.web.authFailed, SAY.web.authAgain), PAGE_CSP, forget);
    log("auth: signed in");
    if (mode.review) {
      const review = signer.issueReview(user).pass;
      response.writeHead(STATUS.seeOther, { [HEADER.location]: `${REVIEW_PATH}${mode.review}`, [HEADER.cookie]: [forget[HEADER.cookie], cookie(COOKIES.pass, review, REVIEW_PATH, config.passLife)], [HEADER.cache]: SAFE.cache });
      return response.end();
    }
    const { pass, exp } = signer.issue(user);
    const nonce = randomBytes(NONCE_BYTES).toString("base64url");
    return html(response, STATUS.ok, handoff({ message: { pass, login: user.login, exp }, origin: mode.origin, nonce }), `${PAGE_CSP}; script-src 'nonce-${nonce}'`, forget);
  }

  function picture(response, bytes) {
    response.writeHead(STATUS.ok, {
      [HEADER.type]: IMAGE_TYPE + pictureKind(bytes), [HEADER.csp]: PICTURE_CSP, [HEADER.sniff]: SAFE.sniff, [HEADER.disposition]: SAFE.inline, [HEADER.cache]: SAFE.cache,
    });
    response.end(bytes);
  }

  async function decide(request, response, meta, action, review) {
    const origin = request.headers.origin;
    const form = request.headers[HEADER.type]?.startsWith(TYPES.form) ? await readBody(request, FORM_LIMIT) : null;
    const token = form === null ? null : new URLSearchParams(form).get("token");
    if ((origin && origin !== home) || !moderator.tokenOk(meta.id, review, token)) return html(response, STATUS.forbidden, notice(SAY.web.reviewTitle, SAY.web.expiredText));
    const approving = action === ACTIONS.approve;
    const done = await (approving ? moderator.approve(meta) : moderator.reject(meta)).then(() => true, error => {
      log(error.message);
      return false;
    });
    if (!done) return html(response, STATUS.upstream, notice(SAY.web.reviewTitle, SAY.upstream));
    const link = `<p><a href="${escape(meta.pr)}">${escape(SAY.web.pull(meta.number))}</a></p>`;
    return html(response, STATUS.ok, approving ? notice(SAY.web.approvedTitle, SAY.web.approvedText, link) : notice(SAY.web.rejectedTitle, SAY.web.rejectedText, link));
  }

  async function reviewRoute(request, response, path) {
    const [id, action, name] = path.slice(REVIEW_PATH.length).split(SLASH);
    const gone = () => html(response, STATUS.missing, notice(SAY.web.goneTitle, SAY.web.goneText));
    if (!HOLD_ID.test(id)) return gone();
    const review = cookieOf(request, COOKIES.pass);
    const who = signer.verifyReview(review);
    if (!moderator.isOwner(who)) return html(response, STATUS.forbidden, signIn({ id, who }));
    const meta = await store.get(id);
    if (!meta?.number) return gone();
    if (request.method === "GET" && !action) return html(response, STATUS.ok, reviewPage({ meta, pr: meta.pr, token: moderator.token(id, review), base: REVIEW_PATH + id }));
    if (request.method === "GET" && action === ACTIONS.picture) {
      const bytes = await store.picture(id, name);
      return bytes ? picture(response, bytes) : gone();
    }
    if (request.method === "POST" && [ACTIONS.approve, ACTIONS.reject].includes(action)) return decide(request, response, meta, action, review);
    return html(response, STATUS.method, notice(SAY.web.goneTitle, SAY.method));
  }

  async function route(request, response) {
    const path = request.url.split(QUERY)[0];
    const url = new URL(request.url, home);
    if (path === POSTBOX_PATHS.health) {
      response.writeHead(STATUS.ok, { [HEADER.type]: TYPES.text });
      return response.end(SAY.ok);
    }
    if (path === STYLE_PATH) {
      response.writeHead(STATUS.ok, { [HEADER.type]: TYPES.css, [HEADER.sniff]: SAFE.sniff });
      return response.end(STYLE);
    }
    if (path === AUTH_PATHS.start || path === AUTH_PATHS.callback) {
      const allowed = counters.auth.hit(addressOf(request));
      if (allowed !== HIT.ok) return tooMany(allowed, (status, message) => html(response, status, notice(SAY.web.authFailed, message)));
      return path === AUTH_PATHS.start ? startAuth(url, response) : finishAuth(request, url, response);
    }
    if (path.startsWith(REVIEW_PATH)) return reviewRoute(request, response, path);
    if (!(path in API)) return reply(response, STATUS.missing, { message: SAY.missing });
    const { origin } = request.headers;
    if (!config.origins.includes(origin)) return reply(response, STATUS.forbidden, { message: SAY.origin });
    response.setHeader(HEADER.origin, origin);
    response.setHeader(HEADER.vary, VARY_ORIGIN);
    if (request.method === PREFLIGHT) {
      response.writeHead(STATUS.noContent, { [HEADER.methods]: CORS.methods, [HEADER.headers]: CORS.headers, [HEADER.age]: PREFLIGHT_AGE });
      return response.end();
    }
    if (request.method !== API[path]) return reply(response, STATUS.method, { message: SAY.method });
    if (config.paused) return reply(response, STATUS.full, { message: SAY.paused });
    if (path === POSTBOX_PATHS.challenge) {
      const allowed = counters.challenge.hit(addressOf(request));
      if (allowed !== HIT.ok) return tooMany(allowed, (status, message) => reply(response, status, { message }));
      return reply(response, STATUS.ok, proofs.issue());
    }
    return receive(request, response);
  }

  function failed(response, error) {
    const upstream = error instanceof GitHubFailure;
    log(upstream ? error.message : `postbox: ${error.name}`);
    if (response.headersSent) return response.destroy();
    return reply(response, upstream ? STATUS.upstream : STATUS.failed, { message: upstream ? SAY.upstream : SAY.failed });
  }

  const server = createServer((request, response) => route(request, response).catch(error => failed(response, error)));
  server.requestTimeout = REQUEST_TIMEOUT;
  return { server, sweep: moderator.sweep, tidy: store.tidy };
}

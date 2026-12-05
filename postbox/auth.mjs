import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { AUTH_PATHS, JSON_TYPE } from "../site/wikitext.js";
import { GitHubFailure, apiHeaders, AGENT_HEADER } from "./github.mjs";
import { pruneFront } from "./limits.mjs";

const HMAC = "sha256";
const LABELS = { pass: "skwd-wiki-postbox pass", review: "skwd-wiki-postbox review pass" };
const STATE_BYTES = 16;
const NONCE_BYTES = 24;
const GLUE = ".";
const PARTS = 2;
const AUTHORIZE = "/login/oauth/authorize";
const TOKEN = "/login/oauth/access_token";
const USER = "/user";

const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
const same = (given, wanted) => given.length === wanted.length && timingSafeEqual(Buffer.from(given), Buffer.from(wanted));

function identityOf(value) {
  const { login, id, created_at: created, exp } = value ?? {};
  if (typeof login !== "string" || !Number.isInteger(id) || typeof created !== "string" || !Number.isFinite(exp)) return null;
  return { login, id, created_at: created, exp };
}

function passes(secret, label, life, now) {
  const key = createHmac(HMAC, secret).update(label).digest();
  const mark = body => createHmac(HMAC, key).update(body).digest("base64url");
  function issue(user) {
    const exp = now() + life;
    const body = encode({ login: user.login, id: user.id, created_at: user.created_at, exp });
    return { pass: `${body}${GLUE}${mark(body)}`, exp };
  }
  function verify(pass) {
    const parts = typeof pass === "string" ? pass.split(GLUE) : [];
    if (parts.length !== PARTS || !same(parts[1], mark(parts[0]))) return null;
    try {
      const found = identityOf(JSON.parse(Buffer.from(parts[0], "base64url").toString()));
      return found && found.exp > now() ? found : null;
    } catch {
      return null;
    }
  }
  return { issue, verify };
}

export function auth({ secret, clientId, clientSecret, oauth, api, publicUrl, origins, timeout, passLife, stateLife, stateLimit, now }) {
  const sender = passes(secret, LABELS.pass, passLife, now);
  const reviewer = passes(secret, LABELS.review, passLife, now);
  const states = new Map();
  const redirect = publicUrl + AUTH_PATHS.callback;

  function start(mode) {
    pruneFront(states, entry => entry.until < now());
    if (states.size >= stateLimit) return null;
    const state = randomBytes(STATE_BYTES).toString("hex");
    const nonce = randomBytes(NONCE_BYTES).toString("base64url");
    states.set(state, { nonce, mode, until: now() + stateLife });
    const query = new URLSearchParams({ client_id: clientId, state, redirect_uri: redirect });
    return { nonce, location: `${oauth}${AUTHORIZE}?${query}` };
  }

  function claim(state, nonce) {
    const entry = states.get(state);
    states.delete(state);
    if (!entry || entry.until < now() || typeof nonce !== "string" || !same(nonce, entry.nonce)) return null;
    return entry.mode;
  }

  async function exchange(code) {
    const signal = AbortSignal.timeout(timeout);
    const traded = await fetch(oauth + TOKEN, {
      method: "POST", signal, headers: { ...AGENT_HEADER, accept: JSON_TYPE, "content-type": JSON_TYPE },
      body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code, redirect_uri: redirect }),
    }).catch(() => null);
    const token = traded?.ok ? (await traded.json()).access_token : null;
    if (typeof token !== "string") throw new GitHubFailure(traded?.status ?? 0, `POST ${TOKEN}`);
    const answer = await fetch(api + USER, { headers: apiHeaders(token), signal: AbortSignal.timeout(timeout) }).catch(() => null);
    if (!answer?.ok) throw new GitHubFailure(answer?.status ?? 0, `GET ${USER}`);
    const user = await answer.json();
    if (!identityOf({ ...user, exp: 0 })) throw new GitHubFailure(answer.status, `GET ${USER}`);
    return user;
  }

  const allowedOrigin = origin => origins.includes(origin);

  return { issue: sender.issue, verify: sender.verify, issueReview: reviewer.issue, verifyReview: reviewer.verify, start, claim, exchange, allowedOrigin };
}

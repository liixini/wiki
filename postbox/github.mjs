import { sign } from "node:crypto";
import { JSON_TYPE } from "../site/wikitext.js";

const JWT_HEADER = { alg: "RS256", typ: "JWT" };
const JWT_SKEW = 60;
const JWT_LIFE = 540;
const TOKEN_MARGIN = 300_000;
const MS_PER_SECOND = 1000;
const SIGNING = "sha256";
const API_VERSION = "2022-11-28";
const AGENT = "skwd-wiki-postbox";
const API_TYPE = "application/vnd.github+json";
const RAW_TYPE = "application/vnd.github.raw+json";
const BRANCH_PREFIX = "wiki/";
const MAIN = "main";
const FILE_MODE = "100644";
const PAGE_SIZE = 100;
const PAGE_LIMIT = 10;
export const CLOSED = "closed";
const MISSING = 404;
const UNPROCESSABLE = 422;
const GRAPHQL = "/graphql";
const MERGE_METHOD = "MERGE";
const AUTO_MERGE = "mutation($id: ID!, $method: PullRequestMergeMethod!) { enablePullRequestAutoMerge(input: { pullRequestId: $id, mergeMethod: $method }) { clientMutationId } }";
const TOKEN_ACCESS = { contents: "write", pull_requests: "write", metadata: "read" };

export class GitHubFailure extends Error {
  constructor(status, route) {
    super(`github: ${status} on ${route}`);
    this.status = status;
  }
}

export const apiHeaders = (auth, accept = API_TYPE) => ({ authorization: `Bearer ${auth}`, accept, "x-github-api-version": API_VERSION, "user-agent": AGENT });
export const AGENT_HEADER = { "user-agent": AGENT };

const base64url = value => Buffer.from(typeof value === "string" ? value : JSON.stringify(value)).toString("base64url");

export function appJwt(appId, key, seconds) {
  const unsigned = `${base64url(JWT_HEADER)}.${base64url({ iat: seconds - JWT_SKEW, exp: seconds + JWT_LIFE, iss: String(appId) })}`;
  return `${unsigned}.${sign(SIGNING, Buffer.from(unsigned), key).toString("base64url")}`;
}

export function github({ api, repo, appId, key, timeout, now }) {
  const root = `/repos/${repo.owner}/${repo.name}`;
  let installation = null;
  let token = null;

  async function call(method, path, { auth, body, accept = API_TYPE, allow = [], empty = false } = {}) {
    const headers = apiHeaders(auth, accept);
    if (body) headers["content-type"] = JSON_TYPE;
    const response = await fetch(api + path, { method, headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(timeout) })
      .catch(() => { throw new GitHubFailure(0, `${method} ${path}`); });
    if (allow.includes(response.status)) return null;
    if (!response.ok) throw new GitHubFailure(response.status, `${method} ${path}`);
    if (empty) return null;
    return accept === RAW_TYPE ? response.text() : response.json();
  }

  async function accessToken() {
    if (token && token.until > now()) return token.value;
    const jwt = appJwt(appId, key, Math.floor(now() / MS_PER_SECOND));
    installation ??= (await call("GET", `${root}/installation`, { auth: jwt })).id;
    const made = await call("POST", `/app/installations/${installation}/access_tokens`, {
      auth: jwt, body: { repositories: [repo.name], permissions: TOKEN_ACCESS },
    });
    token = { value: made.token, until: Date.parse(made.expires_at) - TOKEN_MARGIN };
    return token.value;
  }

  const request = async (method, path, options = {}) => call(method, root + path, { ...options, auth: await accessToken() });

  const owned = name => {
    if (!name.startsWith(BRANCH_PREFIX)) throw new GitHubFailure(0, `branch outside ${BRANCH_PREFIX}`);
    return `/git/refs/heads/${name}`;
  };

  async function branchHead(name) {
    const ref = await request("GET", `/git/ref/heads/${name}`);
    const commit = await request("GET", `/git/commits/${ref.object.sha}`);
    return { commit: ref.object.sha, tree: commit.tree.sha };
  }

  const head = () => branchHead(MAIN);

  const file = (path, ref) => request("GET", `/contents/${path}?ref=${ref}`, { accept: RAW_TYPE, allow: [MISSING] });

  async function blob(content, encoding) {
    return (await request("POST", "/git/blobs", { body: { content, encoding } })).sha;
  }

  async function commit({ head: on, files, message, author }) {
    const tree = await request("POST", "/git/trees", {
      body: { base_tree: on.tree, tree: files.map(entry => ({ path: entry.path, mode: FILE_MODE, type: "blob", sha: entry.sha })) },
    });
    return (await request("POST", "/git/commits", { body: { message, tree: tree.sha, parents: [on.commit], author } })).sha;
  }

  async function branch(name, sha) {
    owned(name);
    await request("POST", "/git/refs", { body: { ref: `refs/heads/${name}`, sha } });
  }

  const moveBranch = (name, sha) => request("PATCH", owned(name), { body: { sha } });
  const deleteBranch = name => request("DELETE", owned(name), { empty: true, allow: [MISSING, UNPROCESSABLE] });
  const comment = (number, body) => request("POST", `/issues/${number}/comments`, { body: { body } });
  const closePull = number => request("PATCH", `/pulls/${number}`, { body: { state: CLOSED } });
  const pullState = async number => (await request("GET", `/pulls/${number}`)).state;

  const pull = ({ title, head: from, body }) => request("POST", "/pulls", { body: { title, head: from, base: MAIN, body } });

  async function autoMerge(nodeId) {
    const answer = await call("POST", GRAPHQL, { auth: await accessToken(), body: { query: AUTO_MERGE, variables: { id: nodeId, method: MERGE_METHOD } } });
    if (answer?.errors?.length) throw new GitHubFailure(UNPROCESSABLE, GRAPHQL);
  }

  async function openPulls() {
    const mine = [];
    for (let page = 1; page <= PAGE_LIMIT; page++) {
      const found = await request("GET", `/pulls?state=open&per_page=${PAGE_SIZE}&page=${page}`);
      for (const each of found) {
        if (each.head?.ref?.startsWith(BRANCH_PREFIX) && each.head?.repo?.full_name === `${repo.owner}/${repo.name}`) mine.push({ ref: each.head.ref, body: each.body ?? "" });
      }
      if (found.length < PAGE_SIZE) break;
    }
    return mine;
  }

  return {
    head, branchHead, file, blob, commit, branch, moveBranch, deleteBranch, pull, autoMerge, comment, closePull, pullState, openPulls, prefix: BRANCH_PREFIX,
  };
}

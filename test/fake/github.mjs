import { createServer } from "node:http";
import { createHash } from "node:crypto";

const INSTALLATION = 7;
const MAIN_SHA = "c0ffee";
const TREE_SHA = "7ree";
const TOKEN_LIFE = 3_600_000;
const FIRST_PULL = 41;
const RAW = "application/vnd.github.raw+json";
const PAGE_SIZE = 100;
const USER_TOKEN = "gho_fake_user_token";
export const CLIENT = { id: "Iv1.fakeclient", secret: "fake-client-secret" };

const sha = text => createHash("sha1").update(text).digest("hex");

function reader(request) {
  return new Promise(resolve => {
    const chunks = [];
    request.on("data", chunk => chunks.push(chunk));
    request.on("end", () => {
      const raw = Buffer.concat(chunks).toString();
      try {
        resolve(raw ? JSON.parse(raw) : null);
      } catch {
        resolve(raw);
      }
    });
  });
}

export async function fakeGitHub({ owner = "liixini", name = "wiki", files = {}, pulls = [], fail = null, now = Date.now } = {}) {
  const repo = `/repos/${owner}/${name}`;
  const state = {
    files: { ...files }, pulls: [...pulls], blobs: new Map(), trees: [], commits: [], refs: [], made: [], calls: [], tokens: 0,
    branches: new Map([["main", MAIN_SHA]]), moves: [], deleted: [], comments: [], closed: [], codes: new Map(), exchanges: [],
    user: { login: "contributor", id: 501, created_at: "2020-01-02T03:04:05Z" }, userToken: USER_TOKEN,
    appKey: "-----BEGIN PRIVATE KEY-----\nfake\n-----END PRIVATE KEY-----\n",
  };
  const pullOf = number => state.pulls.find(each => each.number === number);

  const routes = [
    ["GET", `${repo}/installation`, () => ({ id: INSTALLATION })],
    ["POST", /^\/app-manifests\/([\w-]+)\/conversions$/, (body, match) => (match[1] === "good-code"
      ? { id: 123456, client_id: CLIENT.id, client_secret: CLIENT.secret, webhook_secret: "unused-webhook-secret", pem: state.appKey, owner: { login: "liixini", id: 1 } }
      : [404, { message: "Not Found" }])],
    ["POST", `/app/installations/${INSTALLATION}/access_tokens`, () => ({ token: `token-${++state.tokens}`, expires_at: new Date(now() + TOKEN_LIFE).toISOString() })],
    ["GET", /^\/user$/, (body, match, request) => (request.headers.authorization === `Bearer ${USER_TOKEN}` ? state.user : [401, { message: "Bad credentials" }])],
    ["POST", "/login/oauth/access_token", body => {
      state.exchanges.push(body);
      const known = state.codes.get(body.code);
      state.codes.delete(body.code);
      if (!known || body.client_secret !== CLIENT.secret || body.client_id !== CLIENT.id) return { error: "bad_verification_code" };
      return { access_token: USER_TOKEN, token_type: "bearer" };
    }],
    ["GET", new RegExp(`^${repo}/git/ref/heads/(.+)$`), (body, match) => (state.branches.has(match[1]) ? { object: { sha: state.branches.get(match[1]) } } : [404, { message: "Not Found" }])],
    ["GET", new RegExp(`^${repo}/git/commits/(.+)$`), (body, match) => ({ tree: { sha: match[1] === MAIN_SHA ? TREE_SHA : `tree-of-${match[1]}` } })],
    ["POST", `${repo}/git/blobs`, body => {
      const id = sha(body.content);
      state.blobs.set(id, body);
      return { sha: id };
    }],
    ["POST", `${repo}/git/trees`, body => {
      state.trees.push(body);
      return { sha: `tree-${state.trees.length}` };
    }],
    ["POST", `${repo}/git/commits`, body => {
      state.commits.push(body);
      return { sha: `commit-${state.commits.length}` };
    }],
    ["POST", `${repo}/git/refs`, body => {
      state.refs.push(body);
      state.branches.set(body.ref.slice("refs/heads/".length), body.sha);
      return { ref: body.ref };
    }],
    ["PATCH", new RegExp(`^${repo}/git/refs/heads/(.+)$`), (body, match) => {
      state.moves.push({ branch: match[1], sha: body.sha });
      state.branches.set(match[1], body.sha);
      return { ref: `refs/heads/${match[1]}` };
    }],
    ["DELETE", new RegExp(`^${repo}/git/refs/heads/(.+)$`), (body, match) => {
      if (!state.branches.has(match[1])) return [422, { message: "Reference does not exist" }];
      state.deleted.push(match[1]);
      state.branches.delete(match[1]);
      return [204, ""];
    }],
    ["POST", new RegExp(`^${repo}/issues/(\\d+)/comments$`), (body, match) => {
      state.comments.push({ number: Number(match[1]), body: body.body });
      return { id: state.comments.length };
    }],
    ["PATCH", new RegExp(`^${repo}/pulls/(\\d+)$`), (body, match) => {
      state.closed.push(Number(match[1]));
      const found = pullOf(Number(match[1]));
      if (found) found.state = body.state;
      return { state: body.state };
    }],
    ["GET", new RegExp(`^${repo}/pulls/(\\d+)$`), (body, match) => ({ state: pullOf(Number(match[1]))?.state ?? "open" })],
    ["POST", `${repo}/pulls`, body => {
      const number = FIRST_PULL + state.made.length;
      state.made.push(body);
      state.pulls.push({ number, state: "open", body: body.body, head: { ref: body.head, repo: { full_name: `${owner}/${name}` } } });
      return { number, node_id: `PR_${number}`, html_url: `https://github.com/${owner}/${name}/pull/${number}` };
    }],
    ["POST", "/graphql", body => {
      state.autoMerged = [...(state.autoMerged ?? []), body.variables];
      return { data: { enablePullRequestAutoMerge: { clientMutationId: null } } };
    }],
  ];

  const server = createServer(async (request, response) => {
    const url = new URL(request.url, "http://fake");
    const key = `${request.method} ${url.pathname}`;
    const body = await reader(request);
    state.calls.push({ key, auth: request.headers.authorization, accept: request.headers.accept, body });
    const send = (status, value) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(typeof value === "string" ? value : JSON.stringify(value));
    };
    if (fail && key.startsWith(fail)) return send(500, { message: "boom" });
    if (request.method === "GET" && url.pathname === "/login/oauth/authorize" && state.holdAuthorize) {
      response.writeHead(200, { "content-type": "text/html" });
      return response.end("<p>Authorize?</p>");
    }
    if (request.method === "GET" && url.pathname === "/login/oauth/authorize") {
      const code = `code-${state.codes.size + state.exchanges.length + 1}`;
      state.codes.set(code, url.searchParams.get("client_id"));
      const back = new URL(url.searchParams.get("redirect_uri"));
      back.searchParams.set("code", code);
      back.searchParams.set("state", url.searchParams.get("state"));
      response.writeHead(302, { location: back.href });
      return response.end();
    }
    const content = url.pathname.startsWith(`${repo}/contents/`) && url.pathname.slice(`${repo}/contents/`.length);
    if (request.method === "GET" && content) {
      if (!(content in state.files)) return send(404, { message: "Not Found" });
      response.writeHead(200, { "content-type": request.headers.accept === RAW ? "application/vnd.github.raw" : "application/json" });
      return response.end(state.files[content]);
    }
    if (request.method === "GET" && url.pathname === `${repo}/pulls`) {
      const page = Number(url.searchParams.get("page"));
      return send(200, state.pulls.filter(each => each.state !== "closed").slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE));
    }
    for (const [method, path, handle] of routes) {
      const match = typeof path === "string" ? (url.pathname === path ? [path] : null) : url.pathname.match(path);
      if (method !== request.method || !match) continue;
      const result = handle(body, match, request);
      return Array.isArray(result) ? send(...result) : send(200, result);
    }
    return send(404, { message: "Not Found" });
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  return {
    state, url: `http://127.0.0.1:${server.address().port}`, close: () => {
      server.close();
      server.closeAllConnections();
    },
  };
}

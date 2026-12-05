import { escape, AUTH_PATHS } from "../site/wikitext.js";
import { SAY } from "./say.mjs";

export const STYLE_PATH = "/postbox.css";
const KIB = 1024;
const SCRIPT_UNSAFE = /</g;
const SCRIPT_SAFE = "\\u003c";

const shell = (title, body, script = "") => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title><link rel="stylesheet" href="${STYLE_PATH}"></head>
<body><main>${body}</main>${script}</body></html>`;

const inScript = value => JSON.stringify(value).replace(SCRIPT_UNSAFE, SCRIPT_SAFE);
const link = (href, words, kind = "") => `<a${kind ? ` class="${kind}"` : ""} href="${escape(href)}">${escape(words)}</a>`;

export function handoff({ message, origin, nonce }) {
  const script = `<script nonce="${nonce}">const message = ${inScript(message)};if (window.opener) window.opener.postMessage(message, ${inScript(origin)});window.close();</script>`;
  return shell(SAY.web.signedInTitle, `<h1>${SAY.web.signedInTitle}</h1><p>${escape(SAY.web.handoff(message.login))}</p>`, script);
}

export const notice = (title, words, extra = "") => shell(title, `<h1>${escape(title)}</h1><p>${escape(words)}</p>${extra}`);

export function signIn({ id, who }) {
  const other = who ? `<p>${escape(SAY.web.notOwner(who.login))}</p>` : "";
  return notice(SAY.web.reviewTitle, SAY.web.ownerOnly, `${other}<p>${link(`${AUTH_PATHS.start}?review=${id}`, SAY.web.signIn, "button")}</p>`);
}

const kib = bytes => `${Math.ceil(bytes / KIB)} KB`;

export function reviewPage({ meta, pr, token, base }) {
  const pictures = meta.pictures.map(each => `<li><img src="${base}/picture/${escape(each.name)}" alt="" width="${each.width}" height="${each.height}">`
    + `<p>${escape(SAY.web.pictureLine({ ...each, size: kib(each.bytes) }))}</p></li>`).join("");
  const form = (action, words, kind) => `<form method="post" action="${base}/${action}"><input type="hidden" name="token" value="${escape(token)}"><button class="${kind}">${escape(words)}</button></form>`;
  const body = `<h1>${escape(SAY.web.reviewTitle)}</h1><p>${escape(SAY.web.sentBy(meta))} ${link(pr, SAY.web.pull(meta.number))}</p>`
    + `<ul class="pictures">${pictures}</ul><div class="actions">${form("approve", SAY.web.approve, "button")}${form("reject", SAY.web.reject, "button quiet")}</div>`;
  return shell(SAY.web.reviewTitle, body);
}

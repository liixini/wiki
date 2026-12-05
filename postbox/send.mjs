import { randomBytes, createHmac } from "node:crypto";
import MarkdownIt from "markdown-it";
import container from "markdown-it-container";
import {
  fields, lines, list, lf, markdown, readPage, nameProblem, creditProblem, plainMarkdown, findPictures, pageTextBytes, values, header,
  SEND_KINDS, STATUS, CREDIT_SAY, PAGE_TEXT_LIMIT, PICTURE_LIMITS, PICTURE_SAY, encodedBytes,
} from "../site/wikitext.js";
import { GitHubFailure } from "./github.mjs";
import { holdId } from "./hold.mjs";
import { HIT } from "./limits.mjs";
import { newOutside, insecure } from "./rules.mjs";
import { newFlags, FLAG_SAY } from "./flags.mjs";
import { noreply } from "./review.mjs";
import { SAY } from "./say.mjs";

const PAGES = "pages";
const SITE_FILE = "site.txt";
const BRANCH_BYTES = 3;
const RAW_TEXT_LIMIT = PAGE_TEXT_LIMIT + encodedBytes(PICTURE_LIMITS.total) * 2;
const MARKER = sender => `<!-- wiki-postbox sender:${sender} -->`;
const SENDER = { label: "skwd-wiki-postbox sender", signedIn: "gh-", address: "ip-", digits: 16 };
const NEW_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TICK = "`";
const SPAN_UNSAFE = /[`\r\n]/g;
const LOOKALIKE = { "#": "\uFF03", "@": "\uFF20" };
const REFERENCE = /[#@]/g;
const REQUIRED = ["kind", "page", "text", "challenge", "nonce"];
const OPTIONAL = ["name", "base"];
const PARAGRAPH = "\n\n";
const LINE = "\n";
const ENCODING = { text: "utf-8", bytes: "base64" };
const EVERYONE = "all";
const FULL = "full";
export const REVIEW_PATH = "/review/";

const md = markdown(MarkdownIt, container);
const answer = (status, body) => ({ status, body });
const refuse = (status, message) => answer(status, { message });
const needsSignIn = (status, message) => answer(status, { message, signIn: true });

const wellFormed = body => Boolean(body) && typeof body === "object"
  && REQUIRED.every(key => typeof body[key] === "string")
  && OPTIONAL.every(key => body[key] === undefined || typeof body[key] === "string")
  && Object.values(SEND_KINDS).includes(body.kind);

function siteOf(text) {
  const found = fields(lines(text), 1, () => {});
  return { sections: list(found.sections?.value), doors: list(found.doors?.value) };
}

async function checked(text, site) {
  const found = [];
  const page = await readPage(text, site, md, (line, message) => found.push({ line, message }));
  return { page, found };
}

function staleOrMissing(body, current) {
  const editing = body.kind === SEND_KINDS.edit;
  if (editing && current === null) return refuse(STATUS.bad, SAY.page.gone);
  if (!editing && current !== null) return refuse(STATUS.bad, SAY.page.exists);
  if (!editing) return null;
  if (body.base !== undefined && lf(body.base) !== lf(current)) return answer(STATUS.stale, { message: SAY.stale, current: lf(current) });
  if (lf(body.text) === lf(current)) return refuse(STATUS.bad, SAY.page.same);
  return null;
}

const codeSpan = text => TICK + String(text).replace(SPAN_UNSAFE, "") + TICK;
export const plainTitle = title => title.replace(REFERENCE, char => LOOKALIKE[char]);

function slugRule(body, slugLimit) {
  const slug = nameProblem(body.page, []);
  if (slug) return refuse(STATUS.bad, SAY.page[slug]);
  if (body.kind !== SEND_KINDS.new) return null;
  if (body.page.length > slugLimit) return refuse(STATUS.bad, SAY.page.long(slugLimit));
  return NEW_SLUG.test(body.page) ? null : refuse(STATUS.bad, SAY.page.ascii);
}

function linkRule(body, current, who, hosts) {
  const outside = newOutside(md, body.text, current, hosts);
  if (!who && outside.length) return needsSignIn(STATUS.bad, SAY.links);
  if (insecure(outside).length) return refuse(STATUS.bad, SAY.insecure);
  return null;
}

function pullBody({ who, name, title, held, review, found, flagLimit, sender }) {
  const credit = who ? SAY.sentBy(who.login) : name && SAY.thanks(plainMarkdown(name));
  const waiting = held && `${SAY.held(held, review)} ${SAY.heldCheck}`;
  const listed = found.slice(0, flagLimit).map(flag => SAY.flag(flag.line, FLAG_SAY[flag.kind]({ detail: codeSpan(flag.detail) })));
  const more = found.length > flagLimit ? [SAY.more(found.length - flagLimit)] : [];
  const check = found.length && [SAY.check, ...listed, ...more].join(LINE);
  return [SAY.sentFrom, SAY.pageTitle(codeSpan(title)), credit, waiting, check, MARKER(sender)].filter(Boolean).join(PARAGRAPH);
}

function serial() {
  let tail = Promise.resolve();
  return run => {
    const result = tail.then(run);
    tail = result.catch(() => {});
    return result;
  };
}

export function sender({ github, proofs, holds, counters, email, hosts, publicUrl, secret, limits, reviewer, log }) {
  const allowedToday = bytes => counters.daySends.allows(EVERYONE) && counters.dayBytes.allows(EVERYONE, bytes);
  const senderKey = createHmac("sha256", secret).update(SENDER.label).digest();
  const senderOf = (who, address) => (who ? SENDER.signedIn + who.id : SENDER.address + createHmac("sha256", senderKey).update(address).digest("hex").slice(0, SENDER.digits));
  const locked = serial();

  async function commit({ body, page, head, name, who, current, sender }) {
    const unique = [...new Map(page.files.map(file => [file.name, file])).values()];
    const id = unique.length ? holdId() : null;
    const title = SAY.title[body.kind](plainTitle(page.title));
    let branch = null;
    if (id) await holds.put(id, { text: page.text, files: unique, login: who.login, userId: who.id, kind: body.kind, page: body.page });
    try {
      const sha = await github.commit({
        head, files: [{ path: `${PAGES}/${body.page}.md`, sha: await github.blob(page.text, ENCODING.text) }],
        message: title, author: who ? { name: who.login, email: noreply(who) } : { name: name || SAY.author, email },
      });
      const fresh = `${github.prefix}${body.page}-${randomBytes(BRANCH_BYTES).toString("hex")}`;
      await github.branch(fresh, sha);
      branch = fresh;
      const found = newFlags(md, body.text, current, hosts);
      const made = await github.pull({
        title, head: branch,
        body: pullBody({ who, name, title: page.title, held: unique.length, review: `${publicUrl}${REVIEW_PATH}${id}`, found, flagLimit: limits.flagLimit, sender }),
      });
      if (id) await holds.update(id, { number: made.number, branch, pr: made.html_url });
      await github.autoMerge(made.node_id).catch(failure => log(`send: auto-merge not enabled, ${failure.message}`));
      log(`send: pr #${made.number}, ${body.kind}, ${unique.length} pictures held, ${found.length} flags, ${Buffer.byteLength(page.text)} bytes`);
      return answer(STATUS.ok, { pr: made.html_url, number: made.number, held: unique.length, reviewer });
    } catch (error) {
      if (id) await holds.drop(id);
      if (branch) await github.deleteBranch(branch).catch(failure => log(failure.message));
      throw error;
    }
  }

  async function queued({ body, who, name, bytes, address }) {
    if (!allowedToday(bytes)) return refuse(STATUS.full, SAY.daily);
    const head = await github.head();
    const [siteText, current] = await Promise.all([github.file(SITE_FILE, head.commit), github.file(`${PAGES}/${body.page}.md`, head.commit)]);
    if (siteText === null) throw new GitHubFailure(STATUS.missing, SITE_FILE);
    const early = staleOrMissing(body, current) ?? linkRule(body, current, who, hosts);
    if (early) return early;
    const { page, found } = await checked(body.text, siteOf(siteText));
    if (found.length) return refuse(STATUS.bad, SAY.problem(found[0].line, found[0].message, found.length - 1));
    const open = await github.openPulls();
    if (open.length >= limits.openLimit) return refuse(STATUS.full, SAY.full);
    const sender = senderOf(who, address);
    if (open.filter(pull => pull.body.trimEnd().endsWith(MARKER(sender))).length >= limits.openPerSender) return refuse(STATUS.busy, SAY.yours(limits.openPerSender));
    if (page.files.length && !(await holds.room(page.files.reduce((sum, file) => sum + file.bytes.length, 0)))) return refuse(STATUS.full, SAY.queue);
    const sent = await commit({ body, page, head, name, who, current, sender });
    counters.daySends.add(EVERYONE);
    counters.dayBytes.add(EVERYONE, bytes);
    return sent;
  }

  return async function send(raw, who, address) {
    if (!wellFormed(raw)) return refuse(STATUS.bad, SAY.shape);
    const body = { ...raw, text: lf(raw.text), ...(raw.base !== undefined && { base: lf(raw.base) }) };
    const proof = proofs.check(body.challenge, body.nonce);
    if (proof) return refuse(proof === FULL ? STATUS.full : STATUS.forbidden, SAY.proof[proof]);
    if (pageTextBytes(body.text) > PAGE_TEXT_LIMIT || Buffer.byteLength(body.text) > RAW_TEXT_LIMIT) return refuse(STATUS.tooBig, SAY.textTooBig);
    const broken = findPictures(body.text).find(item => item.malformed);
    if (broken) return refuse(STATUS.bad, PICTURE_SAY.form(broken));
    if (who && ![counters.loginHour, counters.loginDay].every(counter => counter.hit(who.login.toLowerCase()) === HIT.ok)) return refuse(STATUS.busy, SAY.busyLogin);
    const name = who ? "" : body.name?.trim() ?? "";
    const credit = creditProblem(name);
    if (credit) return refuse(STATUS.bad, CREDIT_SAY[credit]);
    const slug = slugRule(body, limits.slugLimit);
    if (slug) return slug;
    if ([...(values(header(body.text).head).title ?? "")].length > limits.titleLimit) return refuse(STATUS.bad, SAY.longTitle(limits.titleLimit));
    if (!who && findPictures(body.text).length) return needsSignIn(STATUS.forbidden, SAY.pictures);
    return locked(() => queued({ body, who, name, bytes: Buffer.byteLength(body.text), address }));
  };
}

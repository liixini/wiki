import { createHmac, timingSafeEqual } from "node:crypto";
import { MEDIA } from "../site/wikitext.js";
import { CLOSED } from "./github.mjs";
import { SAY } from "./say.mjs";

const HMAC = "sha256";
const TOKEN_LABEL = "skwd-wiki-postbox review";
const PAGES = "pages";
const ENCODING = "base64";
const ORPHAN_LIFE = 3_600_000;

export const noreply = who => `${who.id}+${who.login}@users.noreply.github.com`;

export function moderation({ github, holds, secret, owner, ownerId, holdLife, now, log }) {
  const tokenKey = createHmac(HMAC, secret).update(TOKEN_LABEL).digest();
  const token = (id, review) => createHmac(HMAC, tokenKey).update(`${id}.${review}`).digest("base64url");
  const tokenOk = (id, review, given) => {
    const wanted = token(id, review);
    return typeof given === "string" && given.length === wanted.length && timingSafeEqual(Buffer.from(given), Buffer.from(wanted));
  };
  const isOwner = who => Boolean(who) && who.id === ownerId && who.login.toLowerCase() === owner.toLowerCase();

  async function approve(meta) {
    const head = await github.branchHead(meta.branch);
    const files = await Promise.all(meta.pictures.map(async each => ({
      path: `${PAGES}/${MEDIA}/${each.name}`, sha: await github.blob((await holds.picture(meta.id, each.name)).toString(ENCODING), ENCODING),
    })));
    const author = { name: meta.login, email: noreply({ id: meta.userId, login: meta.login }) };
    const sha = await github.commit({ head, files, message: SAY.approvedCommit(files.length), author });
    await github.moveBranch(meta.branch, sha);
    await github.comment(meta.number, SAY.approved);
    await holds.drop(meta.id);
    log(`review: approved #${meta.number}, ${files.length} pictures`);
  }

  async function reject(meta, note = SAY.rejected) {
    await github.comment(meta.number, note);
    await github.closePull(meta.number);
    await github.deleteBranch(meta.branch);
    await holds.drop(meta.id);
    log(`review: closed #${meta.number}`);
  }

  async function sweepOne(meta) {
    if (!meta.number) {
      if (now() - meta.created > ORPHAN_LIFE) await holds.drop(meta.id);
      return;
    }
    if ((await github.pullState(meta.number)) === CLOSED) {
      await holds.drop(meta.id);
      log(`review: #${meta.number} was closed, hold removed`);
      return;
    }
    if (now() - meta.created > holdLife) await reject(meta, SAY.expired);
  }

  async function sweep() {
    for (const meta of await holds.list()) await sweepOne(meta).catch(error => log(error.message));
  }

  return { token, tokenOk, isOwner, approve, reject, sweep };
}

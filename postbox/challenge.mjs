import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { zeroBits, proofInput } from "../site/wikitext.js";
import { pruneFront } from "./limits.mjs";

export const PROOF_BITS = 18;
const SALT_BYTES = 16;
const GLUE = ".";
const PARTS = 4;
const NONCE = /^\d{1,16}$/;
const HMAC = "sha256";
const DIGEST = "sha256";

export function challenges({ secret, bits, life, spentLimit, now }) {
  const spent = new Map();
  const sign = body => createHmac(HMAC, secret).update(body).digest("base64url");
  const same = (given, wanted) => given.length === wanted.length && timingSafeEqual(Buffer.from(given), Buffer.from(wanted));

  function issue() {
    const salt = randomBytes(SALT_BYTES).toString("hex");
    const body = [salt, bits, now() + life].join(GLUE);
    return { challenge: `${body}${GLUE}${sign(body)}`, salt, bits };
  }

  function check(challenge, nonce) {
    const parts = challenge.split(GLUE);
    if (parts.length !== PARTS) return "forged";
    const [salt, need, until, signature] = parts;
    if (!same(signature, sign(parts.slice(0, -1).join(GLUE)))) return "forged";
    if (Number(until) < now()) return "expired";
    pruneFront(spent, expiry => expiry < now());
    if (spent.has(salt)) return "spent";
    if (spent.size >= spentLimit) return "full";
    if (!NONCE.test(nonce) || zeroBits(createHash(DIGEST).update(proofInput(salt, nonce)).digest()) < Number(need)) return "wrong";
    spent.set(salt, Number(until));
    return "";
  }

  return { issue, check };
}

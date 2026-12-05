import { allowedHost, hostOf, header, lineCount, lf } from "../site/wikitext.js";
import { placedLinks } from "./rules.mjs";

const LOOKS_LIKE_URL = /^(?:https?:\/\/)?(?:[\p{L}\p{N}-]+\.)+[\p{L}]{2,}(?:[/:?#]\S*)?$/u;
const SCHEME = /^[a-z]+:\/\//i;
const PUNYCODE = "xn--";
const LABEL = ".";
const INVISIBLE = /[​-‏‪-‮⁠-⁤⁦-⁩﻿]/gu;
const CODE_URL = /https?:\/\/[^\s'"`)<>|]{1,500}/g;
const CODE_LINE_LIMIT = 1000;
const CODE_BLOCK_LIMIT = 50;
const WORDS_LIMIT = 200;
const LINE = "\n";
const CODE_TOKENS = ["fence", "code_block"];
const CODE_INLINE = "code_inline";
const UNICODE = "U+";
const HEX_RADIX = 16;
const CODE_DIGITS = 4;
const COMMANDS = [
  { label: "a download piped into a shell", test: /\b(?:curl|wget)\b[^|]{0,500}\|\s{0,20}(?:sudo\s{1,20})?(?:ba|z|da)?sh\b/ },
  { label: "rm -rf", test: /\brm\s{1,20}-[a-z]{0,20}(?:r[a-z]{0,20}f|f[a-z]{0,20}r)/i },
  { label: "sudo", test: /\bsudo\b/ },
  { label: "base64 -d", test: /\bbase64\s{1,20}(?:-d|--decode)\b/ },
  { label: "chmod +x", test: /\bchmod\s{1,20}\+x\b/ },
];
export const FLAG_SAY = {
  outside: ({ detail }) => `links to ${detail}, which is not on the list of known sites`,
  disguised: ({ detail }) => `has link text that looks like ${detail} but goes somewhere else`,
  punycode: ({ detail }) => `links to ${detail}, a punycode or mixed-script address`,
  hidden: ({ detail }) => `has an invisible ${detail} character`,
  command: ({ detail }) => `has a command to check: ${detail}`,
  fetches: ({ detail }) => `has a command that reaches ${detail}`,
  long: () => "has a code line too long to check",
  crowded: () => "has more code than can be checked",
};

const codeOf = char => `${UNICODE}${char.codePointAt(0).toString(HEX_RADIX).toUpperCase().padStart(CODE_DIGITS, "0")}`;

function linkFlags(md, text, hosts) {
  return placedLinks(md, text).flatMap(link => {
    const found = [];
    if (!allowedHost(link.host, hosts)) found.push({ kind: "outside", line: link.line, detail: link.host });
    if (link.host.split(LABEL).some(label => label.startsWith(PUNYCODE))) found.push({ kind: "punycode", line: link.line, detail: link.host });
    const words = link.words.trim();
    const shown = words.length <= WORDS_LIMIT && LOOKS_LIKE_URL.test(words) && hostOf(SCHEME.test(words) ? words : `https://${words}`)?.host;
    if (shown && shown !== link.host) found.push({ kind: "disguised", line: link.line, detail: shown });
    return found;
  });
}

function hiddenFlags(text) {
  return lf(text).split(LINE).flatMap((row, at) => [...new Set(row.match(INVISIBLE) ?? [])].map(char => ({ kind: "hidden", line: at + 1, detail: codeOf(char) })));
}

function codeBlocks(md, text) {
  const { head, body } = header(lf(text));
  const offset = lineCount(head);
  return md.parse(body, {}).flatMap(token => {
    const line = offset + (token.map?.[0] ?? 0) + 1;
    if (CODE_TOKENS.includes(token.type)) return [{ code: token.content, line }];
    return (token.children ?? []).filter(child => child.type === CODE_INLINE).map(child => ({ code: child.content, line }));
  });
}

function lineFlags(row, line, hosts) {
  if (row.length > CODE_LINE_LIMIT) return [{ kind: "long", line, detail: "" }];
  return [
    ...COMMANDS.filter(command => command.test.test(row)).map(command => ({ kind: "command", line, detail: command.label })),
    ...(row.match(CODE_URL) ?? []).map(url => hostOf(url)?.host).filter(host => host && !allowedHost(host, hosts)).map(host => ({ kind: "fetches", line, detail: host })),
  ];
}

function commandFlags(md, text, hosts) {
  const blocks = codeBlocks(md, text);
  const crowded = blocks.length > CODE_BLOCK_LIMIT ? [{ kind: "crowded", line: blocks[CODE_BLOCK_LIMIT].line, detail: "" }] : [];
  const checked = blocks.slice(0, CODE_BLOCK_LIMIT).flatMap(({ code, line }) => {
    const found = code.split(LINE).flatMap(row => lineFlags(row, line, hosts));
    return found.filter((flag, at) => found.findIndex(each => each.kind === flag.kind && each.detail === flag.detail) === at);
  });
  return [...checked, ...crowded];
}

export const flags = (md, text, hosts) => [...linkFlags(md, text, hosts), ...hiddenFlags(text), ...commandFlags(md, text, hosts)].sort((a, b) => a.line - b.line);

const flagKey = flag => `${flag.kind}:${flag.detail}`;

export function newFlags(md, text, previous, hosts) {
  const old = new Set(flags(md, previous ?? "", hosts).map(flagKey));
  const seen = new Set();
  return flags(md, text, hosts).filter(flag => {
    const key = `${flagKey(flag)}:${flag.line}`;
    if (old.has(flagKey(flag)) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

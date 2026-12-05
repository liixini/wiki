import { BlockList, isIPv6 } from "node:net";

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
const GAP = "::";
const GROUP = ":";
const ZERO = "0";
const V6_GROUPS = 8;
const PREFIX_GROUPS = 4;
const GROUP_DIGITS = 4;
const PREFIX = "::/64";
const MAPPED = "::ffff:";
const CIDR = "/";
const FORWARDED = "x-forwarded-for";
const LIST = ",";
const FAMILY = { v4: "ipv4", v6: "ipv6" };

const plain = address => (address.startsWith(MAPPED) ? address.slice(MAPPED.length) : address);
const family = address => (isIPv6(address) ? FAMILY.v6 : FAMILY.v4);

export function proxies(list) {
  const trusted = new BlockList();
  for (const entry of list) {
    const [address, prefix] = entry.split(CIDR);
    if (prefix === undefined) trusted.addAddress(address, family(address));
    else trusted.addSubnet(address, Number(prefix), family(address));
  }
  return trusted;
}

export function clientIp(request, trusted) {
  const remote = plain(request.socket.remoteAddress ?? "");
  const forwarded = request.headers[FORWARDED];
  if (!forwarded || !remote || !trusted.check(remote, family(remote))) return remote;
  return plain(forwarded.split(LIST).at(-1).trim());
}

export function ipKey(address) {
  if (!isIPv6(address)) return address;
  const [left, right] = address.toLowerCase().split(GAP);
  const head = left ? left.split(GROUP) : [];
  const tail = right ? right.split(GROUP) : [];
  const groups = right === undefined ? head : [...head, ...Array(V6_GROUPS - head.length - tail.length).fill(ZERO), ...tail];
  return `${groups.slice(0, PREFIX_GROUPS).map(group => group.padStart(GROUP_DIGITS, ZERO)).join(GROUP)}${PREFIX}`;
}

export const HIT = { ok: "ok", over: "over", full: "full" };
export const COUNTER_SIZE = 10_000;

export function pruneFront(map, expired) {
  for (const [key, entry] of map) {
    if (!expired(entry)) return;
    map.delete(key);
  }
}

export function windowCounter({ limit, span, size = COUNTER_SIZE, now }) {
  const seen = new Map();
  const entryOf = key => {
    pruneFront(seen, entry => entry.until <= now());
    return seen.get(key);
  };
  const add = (key, weight = 1) => {
    const entry = entryOf(key);
    if (entry) entry.count += weight;
    else if (seen.size >= size) return false;
    else seen.set(key, { count: weight, until: now() + span });
    return true;
  };
  const allows = (key, weight = 1) => (entryOf(key)?.count ?? 0) + weight <= limit;
  const hit = key => {
    if (!add(key)) return HIT.full;
    return entryOf(key).count <= limit ? HIT.ok : HIT.over;
  };
  return { add, allows, hit };
}

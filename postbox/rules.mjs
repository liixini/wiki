import { linkTargets, hostOf, allowedHost, normalHost, SECURE } from "../site/wikitext.js";

export const LINK_HOSTS = [
  "github.com", "githubusercontent.com", "youtube.com", "youtu.be", "youtube-nocookie.com", "discord.gg", "discord.com",
  "steamcommunity.com", "store.steampowered.com", "wallpaperengine.io", "wiki.liixini.com", "liixini.com",
];

const DATA = "data:";

export const hostList = entries => entries.map(normalHost);

export function placedLinks(md, text) {
  return linkTargets(md, text).flatMap(link => {
    const where = hostOf(link.href);
    return where && where.scheme !== DATA ? [{ ...link, ...where }] : [];
  });
}

export function newOutside(md, text, previous, hosts) {
  const before = new Set(linkTargets(md, previous ?? "").map(link => link.href));
  return placedLinks(md, text).filter(link => !before.has(link.href) && !allowedHost(link.host, hosts));
}

export const insecure = links => links.filter(link => link.scheme !== SECURE);

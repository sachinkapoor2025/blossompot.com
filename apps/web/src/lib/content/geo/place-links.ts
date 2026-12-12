import { locationPublicPath } from "../seo-data";
import { allGeoLocations, assertGeoLocationComplete, isGeoPublished, type GeoLocation } from "./locations";

const CITY_LIST_PREFIX = /^(?:send flowers to|gifts to)\s+/i;
const BETWEEN_PLACES = /^\s*(?:,\s*(?:and\s+)?|and\s+)$/i;

type PlaceHit = { name: string; href: string };

let publishedByName: Map<string, PlaceHit> | null = null;
let placeNamePattern: RegExp | null = null;

function indexPublishedPlaces(): Map<string, PlaceHit> {
  if (publishedByName) return publishedByName;
  const grouped = new Map<string, GeoLocation[]>();
  for (const geo of allGeoLocations()) {
    if (!isGeoPublished(geo) && !assertGeoLocationComplete(geo)) continue;
    const key = geo.name.trim().toLowerCase();
    const list = grouped.get(key) ?? [];
    list.push(geo);
    grouped.set(key, list);
  }
  const index = new Map<string, PlaceHit>();
  for (const [key, matches] of grouped) {
    if (matches.length !== 1) continue;
    const geo = matches[0]!;
    index.set(key, { name: geo.name, href: locationPublicPath(geo.slug) });
  }
  publishedByName = index;
  return index;
}

/** Public page for an exact place name, when that name maps to one published location. */
export function hrefForPlaceName(name: string): string | null {
  return indexPublishedPlaces().get(name.trim().toLowerCase())?.href ?? null;
}

/**
 * A bullet that is only a city or state name, optionally prefixed with
 * "Send flowers to" or "Gifts to".
 */
export function cityListItemHref(text: string): string | null {
  const plain = text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim();
  if (!plain || plain.length > 48 || /[.!?]/.test(plain)) return null;
  const name = plain.replace(CITY_LIST_PREFIX, "").trim();
  if (!name || name.split(/\s+/).length > 4) return null;
  return hrefForPlaceName(name);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function placePattern(): RegExp | null {
  if (placeNamePattern) return placeNamePattern;
  const names = [...indexPublishedPlaces().values()].map((place) => place.name).sort((a, b) => b.length - a.length);
  if (names.length === 0) return null;
  placeNamePattern = new RegExp(`\\b(?:${names.map(escapeRegExp).join("|")})\\b`, "gi");
  return placeNamePattern;
}

/** Turn a comma-separated run of place names into markdown links. */
export function linkListedPlaceNames(text: string): string {
  const nameRe = placePattern();
  if (!nameRe) return text;

  return text
    .split(/(\[[^\]]+\]\([^)]+\))/g)
    .map((part, partIndex) => (partIndex % 2 === 1 ? part : linkPlainPlaceRun(part, nameRe)))
    .join("");
}

function linkPlainPlaceRun(text: string, nameRe: RegExp): string {
  nameRe.lastIndex = 0;
  const matches = [...text.matchAll(nameRe)];
  if (matches.length < 2) return text;

  const groups: RegExpMatchArray[][] = [];
  let current: RegExpMatchArray[] = [];
  const flush = () => {
    if (current.length >= 2) groups.push(current);
    current = [];
  };
  for (const match of matches) {
    if (current.length === 0) {
      current.push(match);
      continue;
    }
    const previous = current[current.length - 1]!;
    const between = text.slice((previous.index ?? 0) + previous[0].length, match.index ?? 0);
    if (BETWEEN_PLACES.test(between)) current.push(match);
    else {
      flush();
      current.push(match);
    }
  }
  flush();
  if (groups.length === 0) return text;

  let out = text;
  for (const group of groups.reverse()) {
    for (const match of [...group].reverse()) {
      const href = hrefForPlaceName(match[0]);
      if (!href) continue;
      const start = match.index ?? 0;
      out = `${out.slice(0, start)}[${match[0]}](${href})${out.slice(start + match[0].length)}`;
    }
  }
  return out;
}

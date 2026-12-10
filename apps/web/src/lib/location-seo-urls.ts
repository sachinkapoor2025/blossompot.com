import { getDeliveryCountry, SHOPPING_COUNTRY_ISO } from "@blossompot/shared";
import { CATEGORY_PUBLIC_SLUG, categoryHref } from "./category-urls";
import { specialDayIdFromPublicSlug } from "./special-day-slugs";

/** Pretty country slugs for category URLs (`/flowers-to-usa`). ISO-2 lowercase is the fallback. */
const ISO_TO_SLUG: Record<string, string> = {
  US: "usa",
  GB: "uk",
  AE: "uae",
  CA: "canada",
  AU: "australia",
  IN: "india",
  NZ: "new-zealand",
  IE: "ireland",
  SG: "singapore",
  DE: "germany",
  FR: "france",
  IT: "italy",
  ES: "spain",
  NL: "netherlands",
  PK: "pakistan",
  BD: "bangladesh",
  NP: "nepal",
  LK: "sri-lanka",
  ZA: "south-africa",
  MX: "mexico",
  BR: "brazil",
  JP: "japan",
  PH: "philippines",
  MY: "malaysia",
  HK: "hong-kong",
  NG: "nigeria",
  KE: "kenya",
  SA: "saudi-arabia",
  QA: "qatar",
  KW: "kuwait",
  OM: "oman",
  BH: "bahrain",
};

const SLUG_TO_ISO: Record<string, string> = {
  usa: "US",
  us: "US",
  "united-states": "US",
  uk: "GB",
  gb: "GB",
  "united-kingdom": "GB",
  "great-britain": "GB",
  uae: "AE",
  ae: "AE",
  "united-arab-emirates": "AE",
  canada: "CA",
  ca: "CA",
  australia: "AU",
  au: "AU",
  india: "IN",
  "new-zealand": "NZ",
  ireland: "IE",
  singapore: "SG",
  germany: "DE",
  france: "FR",
  italy: "IT",
  spain: "ES",
  netherlands: "NL",
  pakistan: "PK",
  bangladesh: "BD",
  nepal: "NP",
  "sri-lanka": "LK",
  "south-africa": "ZA",
  mexico: "MX",
  brazil: "BR",
  japan: "JP",
  philippines: "PH",
  malaysia: "MY",
  "hong-kong": "HK",
  nigeria: "NG",
  kenya: "KE",
  "saudi-arabia": "SA",
  qatar: "QA",
  kuwait: "KW",
  oman: "OM",
  bahrain: "BH",
};

for (const [iso, slug] of Object.entries(ISO_TO_SLUG)) {
  SLUG_TO_ISO[slug] = iso;
}

/**
 * Country slugs that may use `/gifts-to-{slug}` for the shop catalog.
 * All other `/gifts-to-*` paths stay as existing city/state SEO pages.
 */
const GIFTS_CATALOG_COUNTRY_SLUGS = new Set([
  "usa",
  "us",
  "united-states",
  "uk",
  "gb",
  "united-kingdom",
  "great-britain",
  "uae",
  "ae",
  "united-arab-emirates",
  "canada",
  "australia",
  "india",
  "new-zealand",
  "ireland",
  "singapore",
  "germany",
  "france",
  "italy",
  "spain",
  "netherlands",
  "pakistan",
  "bangladesh",
  "nepal",
  "sri-lanka",
  "south-africa",
  "mexico",
  "brazil",
  "japan",
  "philippines",
  "malaysia",
  "hong-kong",
  "nigeria",
  "kenya",
  "saudi-arabia",
  "qatar",
  "kuwait",
  "oman",
  "bahrain",
]);

/** Public stem in `/hampers-to-usa` (not always the same as `categoryHref`). */
export const CATEGORY_LOCATION_STEM: Record<string, string> = {
  flowers: "flowers",
  "flower-bouquets": "bouquets",
  cakes: "cakes",
  "birthday-gifts": "birthday-gifts",
  "anniversary-gifts": "anniversary-gifts",
  christmas: "christmas-gifts",
  "new-year": "new-year-gifts",
  "valentines-day-gifts": "valentines-day-gifts",
  "mothers-day-gifts": "mothers-day-gifts",
  "wedding-gifts": "wedding-gifts",
  "personalized-gifts": "personalized-gifts",
  "gift-hampers": "hampers",
  "same-day-gifts": "same-day-delivery",
  "celebration-gifts": "celebration-gifts",
};

const STEM_TO_INTERNAL: Record<string, string> = {
  hampers: "gift-hampers",
  "gift-hampers": "gift-hampers",
  bouquets: "flower-bouquets",
  "flower-bouquets": "flower-bouquets",
  "same-day-delivery": "same-day-gifts",
  "same-day-gifts": "same-day-gifts",
};

for (const [internal, pub] of Object.entries(CATEGORY_PUBLIC_SLUG)) {
  if (!STEM_TO_INTERNAL[pub]) STEM_TO_INTERNAL[pub] = internal;
  if (!STEM_TO_INTERNAL[internal]) STEM_TO_INTERNAL[internal] = internal;
}
// Retired stems. Live country URLs use the gift stems above.
delete STEM_TO_INTERNAL["christmas"];
delete STEM_TO_INTERNAL["new-year"];

export const LOCATION_SEO_HEADER = "x-bp-seo-path";
/** Forwarded by middleware so SSR listings match the selected delivery country. */
export const STOREFRONT_COUNTRY_HEADER = "x-blossompot-country";

export function normalizePathname(pathname: string): string {
  if (!pathname) return "/";
  const trimmed = pathname.replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed;
}

export function countrySeoSlug(countryIso: string): string {
  const iso = countryIso.trim().toUpperCase();
  return ISO_TO_SLUG[iso] ?? iso.toLowerCase();
}

export function isoFromCountrySeoSlug(slug: string): string | null {
  const key = slug.trim().toLowerCase();
  if (!key) return null;
  if (SLUG_TO_ISO[key]) return SLUG_TO_ISO[key];
  if (/^[a-z]{2}$/.test(key)) return key.toUpperCase();
  return null;
}

export function isExistingGiftsToSeoPage(locationSlug: string): boolean {
  const slug = locationSlug.trim().toLowerCase();
  if (!slug) return false;
  if (GIFTS_CATALOG_COUNTRY_SLUGS.has(slug)) return false;
  if (/^[a-z]{2}$/.test(slug) && isoFromCountrySeoSlug(slug)) return false;
  return true;
}

export type ParsedLocationShopPath =
  | { kind: "category"; internalSlug: string; countryIso: string; stem: string }
  | { kind: "gifts-catalog"; countryIso: string; stem: "gifts" };

export function parseLocationShopPath(pathname: string): ParsedLocationShopPath | null {
  const p = normalizePathname(pathname);
  const match = p.match(/^\/([a-z0-9-]+)-to-([a-z0-9-]+)$/);
  if (!match) return null;
  const stem = match[1];
  const locSlug = match[2];
  const countryIso = isoFromCountrySeoSlug(locSlug);
  if (!countryIso) return null;

  if (stem === "gifts") {
    if (isExistingGiftsToSeoPage(locSlug)) return null;
    return { kind: "gifts-catalog", countryIso, stem: "gifts" };
  }

  const internalSlug = STEM_TO_INTERNAL[stem];
  if (!internalSlug) return null;
  return { kind: "category", internalSlug, countryIso, stem };
}

const FLOWER_DELIVERY_PATH_ISO: Record<string, string> = {
  "/flower-delivery-usa": "US",
  "/flower-delivery-uk": "GB",
  "/flower-delivery-canada": "CA",
  "/flower-delivery-australia": "AU",
  "/flower-delivery-uae": "AE",
};

const FLOWER_DELIVERY_ISO_PATH: Record<string, string> = Object.fromEntries(
  Object.entries(FLOWER_DELIVERY_PATH_ISO).map(([path, iso]) => [iso, path])
);

/** Existing flower-delivery page for an ISO, or null when that country has no such page. */
export function flowerDeliveryPathForIso(countryIso: string): string | null {
  return FLOWER_DELIVERY_ISO_PATH[countryIso.trim().toUpperCase()] ?? null;
}

/**
 * Published location guide for a country whose flower-delivery page is not a live
 * shopping destination. UAE has no separate guide, so that URL stays unavailable.
 */
const FLOWER_DELIVERY_ORIGIN_GUIDE: Record<string, string> = {
  GB: "/flower-delivery-usa",
  CA: "/flower-delivery-usa",
  AU: "/flower-delivery-usa",
  AE: "/flower-delivery-usa",
};

/**
 * Public flower-delivery link. Delivery is USA-only, so every country resolves to the USA page.
 * Returns null when the USA page itself is not in the enabled set.
 */
export function publicFlowerDeliveryHref(
  countryIso: string,
  enabledCodes: readonly string[] | null
): string | null {
  const iso = countryIso.trim().toUpperCase();
  if (!flowerDeliveryPathForIso(iso)) return null;
  const enabled = new Set((enabledCodes ?? []).map((code) => code.trim().toUpperCase()));
  return enabled.has("US") ? "/flower-delivery-usa" : null;
}

/** Permanent replacement for a non-USA flower-delivery URL, or null for the USA page. */
export function disabledFlowerDeliveryRedirect(pathname: string): string | null {
  const iso = FLOWER_DELIVERY_PATH_ISO[normalizePathname(pathname)];
  if (!iso || iso === "US") return null;
  return FLOWER_DELIVERY_ORIGIN_GUIDE[iso] ?? "/flower-delivery-usa";
}

/**
 * One-hop USA destination for international delivery URLs.
 * USA state and city pages under `/locations/united-states/*` are left for their own gift-page redirects.
 */
export function usaOnlyDeliveryRedirect(pathname: string): string | null {
  const path = normalizePathname(pathname);
  const flower = disabledFlowerDeliveryRedirect(path);
  if (flower) return flower;

  if (path === "/locations" || path === "/locations/united-states") return "/flower-delivery-usa";
  if (path.startsWith("/locations/") && !path.startsWith("/locations/united-states")) {
    return "/flower-delivery-usa";
  }

  const shop = parseLocationShopPath(path);
  if (shop && shop.countryIso !== "US") {
    return shop.kind === "gifts-catalog"
      ? giftsCatalogLocationHref("US")
      : categoryLocationHref(shop.internalSlug, "US");
  }

  const special = path.match(/^\/([a-z0-9-]+)-to-([a-z0-9-]+)$/);
  if (special && specialDayIdFromPublicSlug(special[1])) {
    const iso = isoFromCountrySeoSlug(special[2]);
    if (iso && iso !== "US") return `/${special[1]}-to-usa`;
  }
  return null;
}

/**
 * Country named by a shopping SEO URL (`/flowers-to-uk`, `/gifts-to-uk`, `/flower-delivery-uk`).
 * International ordering guides and USA city/state pages are not shopping URLs.
 */
export function explicitShoppingSeoCountry(pathname: string): string | null {
  const path = normalizePathname(pathname);
  if (FLOWER_DELIVERY_PATH_ISO[path]) return FLOWER_DELIVERY_PATH_ISO[path];
  const match = path.match(/^\/([a-z0-9-]+)-to-([a-z0-9-]+)$/);
  if (match && specialDayIdFromPublicSlug(match[1])) {
    const iso = isoFromCountrySeoSlug(match[2]);
    if (iso) return iso;
  }
  return parseLocationShopPath(path)?.countryIso ?? null;
}

/** A shopping SEO URL is available only when its country is globally enabled. */
export function shoppingSeoCountryStatus(
  pathname: string,
  enabledCodes: readonly string[] | null
): "not-shopping" | "enabled" | "unavailable" {
  const iso = explicitShoppingSeoCountry(pathname);
  if (!iso) return "not-shopping";
  const enabled = new Set((enabledCodes ?? []).map((code) => code.trim().toUpperCase()));
  return enabled.has(iso) ? "enabled" : "unavailable";
}

/** Category, catalog, and flower-delivery paths for countries that are enabled now. */
export function shoppingCountrySitemapPaths(
  enabledIsos: readonly string[],
  categorySlugs: readonly string[]
): string[] {
  const enabled = [
    ...new Set(enabledIsos.map((iso) => iso.trim().toUpperCase()).filter((iso) => /^[A-Z]{2}$/.test(iso))),
  ];
  const paths: string[] = [];
  for (const iso of enabled) {
    for (const slug of categorySlugs) paths.push(categoryLocationHref(slug, iso));
    paths.push(giftsCatalogLocationHref(iso));
    const flower = flowerDeliveryPathForIso(iso);
    if (flower) paths.push(flower);
  }
  return paths;
}

/** Country of a country landing, location hub, or shop URL. */
export function countryIsoFromPathname(pathname: string, searchCountry?: string | null): string | null {
  const path = normalizePathname(pathname);
  if (FLOWER_DELIVERY_PATH_ISO[path]) return FLOWER_DELIVERY_PATH_ISO[path];

  const shop = parseLocationShopPath(path);
  if (shop) return shop.countryIso;

  if (path.startsWith("/locations/europe/united-kingdom")) return "GB";
  if (path.startsWith("/locations/europe/ireland")) return "IE";
  if (path.startsWith("/locations/europe/germany")) return "DE";
  if (path.startsWith("/locations/europe/france")) return "FR";
  if (path.startsWith("/locations/europe/netherlands")) return "NL";
  if (path.startsWith("/locations/europe/belgium")) return "BE";
  if (path.startsWith("/locations/canada")) return "CA";
  if (path.startsWith("/locations/australia")) return "AU";
  if (path.startsWith("/locations/united-states")) return "US";

  const fromQuery = searchCountry?.trim().toUpperCase();
  if (fromQuery && /^[A-Z]{2}$/.test(fromQuery)) return fromQuery;
  return null;
}

function normalizeIso2(raw?: string | null): string | null {
  const iso = (raw ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(iso) ? iso : null;
}

/** Path (country page / shop URL) wins, then ?country=, then the delivery cookie. Unknown codes fall back to the USA. */
export function resolveStorefrontCountryIso(input: {
  pathname: string;
  searchCountry?: string | null;
  cookieCountry?: string | null;
}): string | null {
  const resolved =
    countryIsoFromPathname(input.pathname, input.searchCountry) ??
    normalizeIso2(input.cookieCountry);
  if (!resolved) return null;
  return SHOPPING_COUNTRY_ISO;
}

export function withCountryQuery(href: string, country: string | null | undefined): string {
  const iso = normalizeIso2(country ?? null);
  if (!iso) return href;
  const shopping = SHOPPING_COUNTRY_ISO;
  const qIndex = href.indexOf("?");
  const path = qIndex >= 0 ? href.slice(0, qIndex) : href;
  const params = new URLSearchParams(qIndex >= 0 ? href.slice(qIndex + 1) : "");
  params.set("country", shopping);
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

/**
 * Internal rewrite target. USA canonical URLs such as `/flowers-to-usa` rewrite here.
 * `/categories/:slug` is not a next.config redirect for those categories, so this is not a loop.
 */
export function locationShopRewritePath(parsed: ParsedLocationShopPath): string {
  if (parsed.kind === "gifts-catalog") return "/products";
  return `/categories/${parsed.internalSlug}`;
}

export function categoryLocationHref(internalSlug: string, countryIso: string): string {
  const stem = CATEGORY_LOCATION_STEM[internalSlug] ?? CATEGORY_PUBLIC_SLUG[internalSlug];
  if (!stem) return withCountryQuery(categoryHref(internalSlug), countryIso);
  return `/${stem}-to-${countrySeoSlug(countryIso)}`;
}

export function giftsCatalogLocationHref(countryIso: string): string {
  return `/gifts-to-${countrySeoSlug(countryIso)}`;
}

export function internalSlugFromCategoryPath(pathname: string): string | null {
  const p = normalizePathname(pathname);
  for (const [internal, pub] of Object.entries(CATEGORY_PUBLIC_SLUG)) {
    if (p === `/${pub}` || p === `/${internal}`) return internal;
  }
  return null;
}

const ISO_DISPLAY_NAME: Record<string, string> = {
  US: "USA",
  GB: "UK",
  AE: "UAE",
  CA: "Canada",
  AU: "Australia",
  IN: "India",
  NZ: "New Zealand",
  IE: "Ireland",
  SG: "Singapore",
  DE: "Germany",
  FR: "France",
  IT: "Italy",
  ES: "Spain",
  NL: "Netherlands",
  PK: "Pakistan",
  BD: "Bangladesh",
  NP: "Nepal",
  LK: "Sri Lanka",
  ZA: "South Africa",
  MX: "Mexico",
  BR: "Brazil",
  JP: "Japan",
  PH: "Philippines",
  MY: "Malaysia",
  HK: "Hong Kong",
  NG: "Nigeria",
  KE: "Kenya",
  SA: "Saudi Arabia",
  QA: "Qatar",
  KW: "Kuwait",
  OM: "Oman",
  BH: "Bahrain",
};

export function countryDisplayName(countryIso: string): string {
  const iso = countryIso.trim().toUpperCase();
  if (ISO_DISPLAY_NAME[iso]) return ISO_DISPLAY_NAME[iso];
  return countrySeoSlug(iso)
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/**
 * Name used in delivery copy. Known storefront countries use the site label
 * (USA, UK, UAE). Other destinations use the same catalog name as the header.
 */
export function deliveryDestinationName(countryIso: string | null | undefined, catalogName?: string | null): string {
  const iso = (countryIso ?? "").trim().toUpperCase();
  const resolved = /^[A-Z]{2}$/.test(iso) ? iso : "US";
  const known = countryDisplayName(resolved);
  if (known.toUpperCase() !== resolved) return known;
  const catalog = catalogName?.trim();
  if (catalog) return catalog;
  return resolved;
}

export function localizeCopyForCountry(text: string, countryIso: string): string {
  return rewriteWorldwideCopy(text, countryDisplayName(countryIso));
}

function rewriteWorldwideCopy(value: string, country: string): string {
  return value
    .replace(/Worldwide Delivery/g, `Delivery to ${country}`)
    .replace(/worldwide delivery/g, `delivery to ${country}`)
    .replace(/Worldwide/g, country)
    .replace(/worldwide/g, country);
}

function shoppingCopyName(countryIso: string): string {
  return countryDisplayName(countryIso);
}

export function localizeShopText(path: string, text: string): string {
  const parsed = parseLocationShopPath(path);
  if (!parsed) return text;
  return rewriteWorldwideCopy(text, shoppingCopyName(parsed.countryIso));
}

/** Keep location shop pages unique vs generic worldwide copy. Canonical path is unchanged. */
export function localizeShopCopy(
  path: string,
  copy: { title: string; description: string; h1?: string }
): { title: string; description: string; h1?: string } {
  const parsed = parseLocationShopPath(path);
  if (!parsed) return copy;
  const country = shoppingCopyName(parsed.countryIso);
  return {
    title: rewriteWorldwideCopy(copy.title, country),
    description: rewriteWorldwideCopy(copy.description, country),
    h1: copy.h1 ? rewriteWorldwideCopy(copy.h1, country) : copy.h1,
  };
}

export function locationShopHeading(path: string, heading: string): string {
  const parsed = parseLocationShopPath(path);
  if (!parsed) return heading;
  const country = shoppingCopyName(parsed.countryIso);
  const rewritten = rewriteWorldwideCopy(heading, country);
  if (rewritten !== heading) return rewritten;
  if (heading.toLowerCase().includes(country.toLowerCase())) return heading;
  return `${heading} to ${country}`;
}

export function isLocationUrlExemptPath(pathname: string): boolean {
  const p = normalizePathname(pathname);
  if (p === "/") return true;
  if (p === "/remember" || p.startsWith("/remember/")) return true;
  if (p === "/locations" || p.startsWith("/locations/")) return true;
  if (p === "/delivery-locations" || p.startsWith("/delivery-locations/")) return true;
  if (p.startsWith("/flower-delivery-")) return true;
  if (p === "/gift-catalog" || p === "/flower-cake-combos-to-usa") return true;
  if (p === "/cities" || p.startsWith("/cities/")) return true;
  if (p === "/countries" || p.startsWith("/countries/")) return true;
  const giftsTo = p.match(/^\/gifts-to-([a-z0-9-]+)$/);
  if (giftsTo && isExistingGiftsToSeoPage(giftsTo[1])) return true;
  return false;
}

/** Map the current shop path to the USA location URL. A missing country stays on the plain path. */
export function shopPathForLocation(pathname: string, countryIso: string | null): string {
  const p = normalizePathname(pathname);
  if (FLOWER_DELIVERY_PATH_ISO[p]) return "/flower-delivery-usa";
  if (isLocationUrlExemptPath(p)) return p;
  const shoppingIso = countryIso ? "US" : null;

  const parsed = parseLocationShopPath(p);
  if (parsed?.kind === "category") {
    return shoppingIso ? categoryLocationHref(parsed.internalSlug, shoppingIso) : categoryHref(parsed.internalSlug);
  }
  if (parsed?.kind === "gifts-catalog") {
    return shoppingIso ? giftsCatalogLocationHref(shoppingIso) : "/products";
  }

  const internal = internalSlugFromCategoryPath(p);
  if (internal) {
    return shoppingIso ? categoryLocationHref(internal, shoppingIso) : categoryHref(internal);
  }

  if (p === "/products") {
    return shoppingIso ? giftsCatalogLocationHref(shoppingIso) : "/products";
  }

  return p;
}

export function preserveShopQuery(path: string, search: string): string {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  params.delete("country");
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

export const PRIMARY_LOCATION_SITEMAP_ISOS = ["US", "GB", "CA", "AU", "AE"] as const;

/** Request header middleware sets after reading enabled countries. Not trusted from the client. */
export const ENABLED_SHOPPING_COUNTRIES_HEADER = "x-bp-enabled-countries";

/** Country ISO if `/gifts-to-{slug}` is a shop catalog URL, not a city/state SEO page. */
export function giftsCatalogCountryIso(locationSlug: string): string | null {
  const parsed = parseLocationShopPath(`/gifts-to-${locationSlug.trim().toLowerCase()}`);
  return parsed?.kind === "gifts-catalog" ? parsed.countryIso : null;
}

/**
 * Specific `/gifts-to-{country}` rewrites must run before the generic city rewrite
 * (`/gifts-to-:slug` → `/locations/:slug`) so Shop All Gifts / All Products do not 500.
 */
export function giftsCatalogCountryRewrites(): { source: string; destination: string }[] {
  const seen = new Set<string>();
  const rules: { source: string; destination: string }[] = [];
  const add = (slug: string) => {
    const key = slug.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    rules.push({
      source: `/gifts-to-${key}`,
      destination: `/products?country=${isoFromCountrySeoSlug(key) ?? SHOPPING_COUNTRY_ISO}`,
    });
  };
  for (const slug of Object.values(ISO_TO_SLUG)) add(slug);
  for (const slug of GIFTS_CATALOG_COUNTRY_SLUGS) add(slug);
  return rules;
}

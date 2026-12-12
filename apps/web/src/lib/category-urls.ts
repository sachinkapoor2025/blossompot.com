/**
 * Public SEO category URLs for BlossomPot (root-level, no /categories/ prefix).
 */
export const CATEGORY_PUBLIC_SLUG: Record<string, string> = {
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
  "gift-hampers": "gift-hampers",
  "same-day-gifts": "same-day-delivery",
  "celebration-gifts": "celebration-gifts",
};

const PUBLIC_TO_INTERNAL = Object.fromEntries(
  Object.entries(CATEGORY_PUBLIC_SLUG).map(([internal, pub]) => [pub, internal])
) as Record<string, string>;

/**
 * Canonical USA category paths. Old short URLs 301 here.
 * Internal rewrites still land on `/categories/:slug` so these paths are not redirect loops.
 */
export const USA_CATEGORY_CANONICAL: Record<string, string> = {
  flowers: "/flowers-to-usa",
  "flower-bouquets": "/bouquets-to-usa",
  cakes: "/cakes-to-usa",
  "gift-hampers": "/hampers-to-usa",
  "flower-cake-combos": "/flower-cake-combos-to-usa",
};

export function categoryHref(slug: string): string {
  if (USA_CATEGORY_CANONICAL[slug]) return USA_CATEGORY_CANONICAL[slug];
  const pub = CATEGORY_PUBLIC_SLUG[slug];
  return pub ? `/${pub}` : `/categories/${slug}`;
}

export function categorySlugFromPublicSlug(publicSlug: string): string | undefined {
  if (PUBLIC_TO_INTERNAL[publicSlug]) return PUBLIC_TO_INTERNAL[publicSlug];
  if (publicSlug in CATEGORY_PUBLIC_SLUG) return publicSlug;
  return undefined;
}

export function categoriesMissingToUsaSuffix(): string[] {
  return [];
}

export function categoryRedirectRules(): {
  source: string;
  destination: string;
  statusCode: 301;
}[] {
  const rules: { source: string; destination: string; statusCode: 301 }[] = [];
  for (const [internal, pub] of Object.entries(CATEGORY_PUBLIC_SLUG)) {
    const canonical = USA_CATEGORY_CANONICAL[internal];
    const dest = canonical ?? `/${pub}`;
    for (const prefix of ["/categories", "/product-category"]) {
      // `/categories/:slug` is the internal rewrite target for USA canonical URLs.
      // Redirecting it in next.config would loop with the location-shop rewrite.
      if (prefix === "/categories" && canonical) continue;
      if (`${prefix}/${internal}` === dest) continue;
      rules.push({ source: `${prefix}/${internal}`, destination: dest, statusCode: 301 });
      rules.push({ source: `${prefix}/${internal}/`, destination: dest, statusCode: 301 });
    }
    if (`/${internal}` !== dest) {
      rules.push({ source: `/${internal}`, destination: dest, statusCode: 301 });
      rules.push({ source: `/${internal}/`, destination: dest, statusCode: 301 });
    }
    if (pub !== internal && `/${pub}` !== dest) {
      rules.push({ source: `/${pub}`, destination: dest, statusCode: 301 });
      rules.push({ source: `/${pub}/`, destination: dest, statusCode: 301 });
    }
  }
  return rules;
}

export function categoryRewriteRules(): { source: string; destination: string }[] {
  return Object.entries(CATEGORY_PUBLIC_SLUG).flatMap(([internal, pub]) => {
    // These public paths 301 to the USA canonical URL. Rewriting the same source would clash.
    if (USA_CATEGORY_CANONICAL[internal]) return [];
    return [
      { source: `/${pub}`, destination: `/categories/${internal}` },
      { source: `/${pub}/`, destination: `/categories/${internal}` },
    ];
  });
}

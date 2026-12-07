import { normalizePathname, shoppingSeoCountryStatus } from "./location-seo-urls";

/**
 * Search Console not-found URLs.
 * Static paths always 301 to a live page.
 * Shopping paths 301 only while that country is disabled, so turning the country on serves the page again.
 */
export const RETIRED_STATIC_REDIRECTS: Record<string, string> = {
  "/plants-to-be": "/products",
  "/blog/cake-delivery-birmingham": "/blog/online-cake-delivery-usa",
  "/blog/flowers-and-cake-combos-for-every-celebration": "/blog/anniversary-flowers-and-cake-combo",
  "/plants-to-netherlands": "/products",
  "/blog/best-flowers-to-send-uk": "/blog/best-flowers-to-send-for-birthday",
  "/blog/best-flower-delivery-service-uk": "/blog/flower-delivery-usa",
  "/blog/mothers-day-flowers-uk": "/blog/mothers-day-flower-delivery-online",
  "/blog/send-mothers-day-flowers-to-mom": "/blog/mothers-day-flower-delivery-online",
  "/blog/gift-hampers-delivery-dubai": "/blog/gift-hampers-delivery-usa",
  "/blog/gift-hampers-delivery-uk": "/blog/gift-hampers-delivery-usa",
  "/blog/send-flowers-online-uk": "/blog/send-flowers-online-usa",
  "/blog/same-day-flower-delivery-near-me-blossompot": "/blog/same-day-flower-delivery-near-me",
  "/blog/cake-delivery-dubai": "/blog/online-cake-delivery-usa",
  "/blog/same-day-flower-delivery-new-york": "/blog/same-day-flower-delivery-near-me",
  "/blog/next-day-flower-delivery-uk": "/blog/flower-delivery-usa",
  "/blog/cake-delivery-uk": "/blog/online-cake-delivery-usa",
  "/blog/shipping-cakes-safely": "/blog/online-cake-delivery-usa",
  "/blog/send-flowers-online-uae": "/blog/send-flowers-online-usa",
  "/blog/birthday-flowers-delivery-dubai": "/blog/birthday-flowers-delivery",
  "/blog/cake-delivery-texas": "/blog/online-cake-delivery-usa",
  "/gift-hampers-2": "/gift-hampers",
  "/flower-guide/flower-meanings-1": "/flower-guide/flower-meanings",
  "/flower-guide/rose-2": "/flower-guide/rose",
  "/bouquets-1": "/bouquets",
  "/bouquets-0": "/bouquets",
  "/blog/same-day-flower-delivery-dubai": "/blog/same-day-flower-delivery-near-me",
  "/flower-delivery-usa-0": "/flower-delivery-usa",
  "/delivery-locations-0": "/delivery-locations",
  "/flowers-0": "/flowers",
  "/birthday-gifts-2": "/birthday-gifts",
  "/anniversary-gifts-3": "/anniversary-gifts",
  "/robots.txt-Robots.txt": "/robots.txt",
  "/same-day-delivery-1": "/products",
  "/mothers-day-gifts-3": "/mothers-day-gifts",
  "/flowers-3": "/flowers",
  "/press-0": "/press",
  "/flowers-2": "/flowers",
  "/flower-guide/flower-care-0": "/flower-guide/flower-care",
  "/gifts-3": "/gifts",
  "/valentines-day-gifts-4": "/valentines-day-gifts",
  "/birthday-gifts-Birthday": "/birthday-gifts",
  "/valentines-day-gifts-1": "/valentines-day-gifts",
  "/blog/flower-delivery-dubai": "/blog/flower-delivery-usa",
  "/blog/flower-delivery-london": "/blog/flower-delivery-usa",
  "/blog/what-to-put-in-a-luxury-gift-hamper": "/blog/how-to-choose-a-gift-hamper-for-someone",
  "/blog/flower-delivery-in-california": "/blog/flower-delivery-usa",
  "/blog/flower-delivery-manchester": "/blog/flower-delivery-usa",
  "/blog/mothers-day-flowers-uk-2026": "/blog/mothers-day-flower-delivery-online",
  "/blog/flower-delivery-etiquette-uk": "/blog/flower-delivery-usa",
  "/blog/cheap-flower-delivery-uk": "/blog/flower-delivery-usa",
  "/blog/cheap-flower-delivery-usa": "/blog/flower-delivery-usa",
  "/blog/flower-delivery-australia": "/blog/flower-delivery-usa",
  "/blog/flower-delivery-abu-dhabi": "/blog/flower-delivery-usa",
  "/blog/flower-delivery-uk": "/blog/flower-delivery-usa",
  "/blog/thanksgiving-gift-ideas": "/blog/last-minute-gift-ideas-usa",
  "/blog/flowers-and-cake-combo-dubai": "/blog/anniversary-flowers-and-cake-combo",
  "/blog/flower-delivery-uae": "/blog/flower-delivery-usa",
  "/same-day-delivery-3": "/products",
  "/flower-guide/rose-0": "/flower-guide/rose",
  "/gifts-2": "/gifts",
  "/sitemap.xml-Sitemap": "/sitemap.xml",
  "/valentines-day-gifts-Valentine's": "/valentines-day-gifts",
  "/contact-1": "/contact",
  "/products-0": "/products",
  "/gifts-0": "/gifts",
  "/personalized-gifts-0": "/personalized-gifts",
  "/contact-Contact": "/contact",
  "/blog/what-to-write-in-a-gift-message-0": "/blog/what-to-write-in-a-gift-message",
  "/flower-delivery-usa-2": "/flower-delivery-usa",
  "/cakes-Cakes": "/cakes",
  "/anniversary-gifts-Anniversary": "/anniversary-gifts",
  "/flowers-Flowers": "/flowers",
  "/gift-hampers-3": "/gift-hampers",
  "/cakes-2": "/cakes",
  "/mothers-day-gifts-0": "/mothers-day-gifts",
  "/celebration-gifts-0": "/celebration-gifts",
  "/valentines-day-gifts-0": "/valentines-day-gifts",
  "/bouquets-2": "/bouquets",
  "/mothers-day-gifts-1": "/mothers-day-gifts",
  "/gifts-to-": "/products",
  "/$": "/",
  "/anniversary-gifts-1": "/anniversary-gifts",
  "/cakes-1": "/cakes",
  "/flower-guide/flower-meanings-0": "/flower-guide/flower-meanings",
  "/gift-hampers-0": "/gift-hampers",
  "/flower-delivery-uk-0": "/flower-delivery-uk",
  "/gift-hampers-1": "/gift-hampers",
  "/anniversary-gifts-0": "/anniversary-gifts",
};

export const RETIRED_SHOPPING_REDIRECTS: Record<string, string> = {
  "/personalized-gifts-to-be": "/personalized-gifts",
  "/wedding-gifts-to-netherlands": "/wedding-gifts",
  "/hampers-to-australia": "/gift-hampers",
  "/flowers-to-uae": "/flowers",
  "/cakes-to-australia": "/cakes",
  "/birthday-gifts-to-uae": "/birthday-gifts",
  "/valentines-day-gifts-to-uae": "/valentines-day-gifts",
  "/celebration-gifts-to-australia": "/celebration-gifts",
  "/anniversary-gifts-to-australia": "/anniversary-gifts",
  "/personalized-gifts-to-netherlands": "/personalized-gifts",
  "/celebration-gifts-to-france": "/celebration-gifts",
  "/gifts-to-be": "/products",
  "/same-day-delivery-to-australia": "/products",
  "/mothers-day-gifts-to-netherlands": "/mothers-day-gifts",
  "/birthday-gifts-to-germany": "/birthday-gifts",
  "/hampers-to-canada": "/gift-hampers",
  "/personalized-gifts-to-france": "/personalized-gifts",
  "/hampers-to-germany": "/gift-hampers",
  "/valentines-day-gifts-to-france": "/valentines-day-gifts",
  "/celebration-gifts-to-canada": "/celebration-gifts",
  "/birthday-gifts-to-france": "/birthday-gifts",
  "/valentines-day-gifts-to-netherlands": "/valentines-day-gifts",
  "/gifts-to-france": "/products",
  "/birthday-gifts-to-netherlands": "/birthday-gifts",
  "/bouquets-to-be": "/bouquets",
  "/valentines-day-gifts-to-australia": "/valentines-day-gifts",
  "/flowers-to-australia": "/flowers",
  "/flowers-to-be": "/flowers",
  "/mothers-day-gifts-to-australia": "/mothers-day-gifts",
  "/hampers-to-netherlands": "/gift-hampers",
  "/flowers-to-canada": "/flowers",
  "/cakes-to-ireland": "/cakes",
  "/personalized-gifts-to-germany": "/personalized-gifts",
  "/valentines-day-gifts-to-germany": "/valentines-day-gifts",
  "/wedding-gifts-to-be": "/wedding-gifts",
  "/anniversary-gifts-to-be": "/anniversary-gifts",
  "/mothers-day-gifts-to-be": "/mothers-day-gifts",
  "/birthday-gifts-to-canada": "/birthday-gifts",
  "/anniversary-gifts-to-germany": "/anniversary-gifts",
  "/celebration-gifts-to-netherlands": "/celebration-gifts",
  "/bouquets-to-australia": "/bouquets",
  "/hampers-to-ireland": "/gift-hampers",
  "/flowers-to-ireland": "/flowers",
  "/anniversary-gifts-to-ireland": "/anniversary-gifts",
  "/valentines-day-gifts-to-be": "/valentines-day-gifts",
  "/cakes-to-be": "/cakes",
  "/birthday-gifts-to-australia": "/birthday-gifts",
  "/gifts-to-ireland": "/products",
  "/valentines-day-gifts-to-ireland": "/valentines-day-gifts",
  "/same-day-delivery-to-uae": "/products",
};

export function retiredStaticRedirectRules(): {
  source: string;
  destination: string;
  statusCode: 301;
}[] {
  const rules: { source: string; destination: string; statusCode: 301 }[] = [];
  for (const [source, destination] of Object.entries(RETIRED_STATIC_REDIRECTS)) {
    rules.push({ source, destination, statusCode: 301 });
    if (!source.endsWith("/")) rules.push({ source: `${source}/`, destination, statusCode: 301 });
  }
  rules.push({ source: "/products/sample-:slug", destination: "/products", statusCode: 301 });
  rules.push({ source: "/products/sample-:slug/", destination: "/products", statusCode: 301 });
  return rules;
}

/** Replacement for a crawled shopping URL, or null when that country is open or the path is not retired. */
export function retiredShoppingRedirect(
  pathname: string,
  enabledCodes: readonly string[] | null
): string | null {
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    path = pathname;
  }
  path = normalizePathname(path);
  const destination = RETIRED_SHOPPING_REDIRECTS[path];
  if (!destination) return null;
  if (shoppingSeoCountryStatus(path, enabledCodes) === "enabled") return null;
  return destination;
}

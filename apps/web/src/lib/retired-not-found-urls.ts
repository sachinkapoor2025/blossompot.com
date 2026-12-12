import { normalizePathname, shoppingSeoCountryStatus } from "./location-seo-urls";

/**
 * Search Console not-found URLs.
 * Confirmed invalid paths 301 to the homepage.
 * Shopping paths 301 only while that country is disabled, so turning the country on serves the page again.
 */
export const RETIRED_STATIC_REDIRECTS: Record<string, string> = {
  "/plants-to-be": "/",
  "/blog/cake-delivery-birmingham": "/",
  "/blog/flowers-and-cake-combos-for-every-celebration": "/",
  "/plants-to-netherlands": "/",
  "/blog/best-flowers-to-send-uk": "/",
  "/blog/best-flower-delivery-service-uk": "/",
  "/blog/mothers-day-flowers-uk": "/",
  "/blog/send-mothers-day-flowers-to-mom": "/",
  "/blog/gift-hampers-delivery-dubai": "/",
  "/blog/gift-hampers-delivery-uk": "/",
  "/blog/send-flowers-online-uk": "/",
  "/blog/same-day-flower-delivery-near-me-blossompot": "/",
  "/blog/cake-delivery-dubai": "/",
  "/blog/same-day-flower-delivery-new-york": "/",
  "/blog/next-day-flower-delivery-uk": "/",
  "/blog/cake-delivery-uk": "/",
  "/blog/shipping-cakes-safely": "/",
  "/blog/send-flowers-online-uae": "/",
  "/blog/birthday-flowers-delivery-dubai": "/",
  "/blog/cake-delivery-texas": "/",
  "/gift-hampers-2": "/",
  "/flower-guide/flower-meanings-1": "/",
  "/flower-guide/rose-2": "/",
  "/bouquets-1": "/",
  "/bouquets-0": "/",
  "/blog/same-day-flower-delivery-dubai": "/",
  "/flower-delivery-usa-0": "/",
  "/delivery-locations-0": "/",
  "/flowers-0": "/",
  "/birthday-gifts-2": "/",
  "/anniversary-gifts-3": "/",
  "/robots.txt-Robots.txt": "/",
  "/same-day-delivery-1": "/",
  "/mothers-day-gifts-3": "/",
  "/flowers-3": "/",
  "/press-0": "/",
  "/flowers-2": "/",
  "/flower-guide/flower-care-0": "/",
  "/gifts-3": "/",
  "/valentines-day-gifts-4": "/",
  "/birthday-gifts-Birthday": "/",
  "/valentines-day-gifts-1": "/",
  "/blog/flower-delivery-dubai": "/",
  "/blog/flower-delivery-london": "/",
  "/blog/what-to-put-in-a-luxury-gift-hamper": "/",
  "/blog/flower-delivery-in-california": "/",
  "/blog/flower-delivery-manchester": "/",
  "/blog/mothers-day-flowers-uk-2026": "/",
  "/blog/flower-delivery-etiquette-uk": "/",
  "/blog/cheap-flower-delivery-uk": "/",
  "/blog/cheap-flower-delivery-usa": "/",
  "/blog/flower-delivery-australia": "/",
  "/blog/flower-delivery-abu-dhabi": "/",
  "/blog/flower-delivery-uk": "/",
  "/blog/thanksgiving-gift-ideas": "/",
  "/blog/flowers-and-cake-combo-dubai": "/",
  "/blog/flower-delivery-uae": "/",
  "/same-day-delivery-3": "/",
  "/flower-guide/rose-0": "/",
  "/gifts-2": "/",
  "/sitemap.xml-Sitemap": "/",
  "/valentines-day-gifts-Valentine's": "/",
  "/contact-1": "/",
  "/products-0": "/",
  "/gifts-0": "/",
  "/personalized-gifts-0": "/",
  "/contact-Contact": "/",
  "/blog/what-to-write-in-a-gift-message-0": "/",
  "/flower-delivery-usa-2": "/",
  "/cakes-Cakes": "/",
  "/anniversary-gifts-Anniversary": "/",
  "/flowers-Flowers": "/",
  "/gift-hampers-3": "/",
  "/cakes-2": "/",
  "/mothers-day-gifts-0": "/",
  "/celebration-gifts-0": "/",
  "/valentines-day-gifts-0": "/",
  "/bouquets-2": "/",
  "/mothers-day-gifts-1": "/",
  "/gifts-to-": "/",
  "/$": "/",
  "/anniversary-gifts-1": "/",
  "/cakes-1": "/",
  "/flower-guide/flower-meanings-0": "/",
  "/gift-hampers-0": "/",
  "/flower-delivery-uk-0": "/",
  "/gift-hampers-1": "/",
  "/anniversary-gifts-0": "/",
};

export const RETIRED_SHOPPING_REDIRECTS: Record<string, string> = {
  "/personalized-gifts-to-be": "/",
  "/wedding-gifts-to-netherlands": "/",
  "/hampers-to-australia": "/",
  "/flowers-to-uae": "/",
  "/cakes-to-australia": "/",
  "/birthday-gifts-to-uae": "/",
  "/valentines-day-gifts-to-uae": "/",
  "/celebration-gifts-to-australia": "/",
  "/anniversary-gifts-to-australia": "/",
  "/personalized-gifts-to-netherlands": "/",
  "/celebration-gifts-to-france": "/",
  "/gifts-to-be": "/",
  "/same-day-delivery-to-australia": "/",
  "/mothers-day-gifts-to-netherlands": "/",
  "/birthday-gifts-to-germany": "/",
  "/hampers-to-canada": "/",
  "/personalized-gifts-to-france": "/",
  "/hampers-to-germany": "/",
  "/valentines-day-gifts-to-france": "/",
  "/celebration-gifts-to-canada": "/",
  "/birthday-gifts-to-france": "/",
  "/valentines-day-gifts-to-netherlands": "/",
  "/gifts-to-france": "/",
  "/birthday-gifts-to-netherlands": "/",
  "/bouquets-to-be": "/",
  "/valentines-day-gifts-to-australia": "/",
  "/flowers-to-australia": "/",
  "/flowers-to-be": "/",
  "/mothers-day-gifts-to-australia": "/",
  "/hampers-to-netherlands": "/",
  "/flowers-to-canada": "/",
  "/cakes-to-ireland": "/",
  "/personalized-gifts-to-germany": "/",
  "/valentines-day-gifts-to-germany": "/",
  "/wedding-gifts-to-be": "/",
  "/anniversary-gifts-to-be": "/",
  "/mothers-day-gifts-to-be": "/",
  "/birthday-gifts-to-canada": "/",
  "/anniversary-gifts-to-germany": "/",
  "/celebration-gifts-to-netherlands": "/",
  "/bouquets-to-australia": "/",
  "/hampers-to-ireland": "/",
  "/flowers-to-ireland": "/",
  "/anniversary-gifts-to-ireland": "/",
  "/valentines-day-gifts-to-be": "/",
  "/cakes-to-be": "/",
  "/birthday-gifts-to-australia": "/",
  "/gifts-to-ireland": "/",
  "/valentines-day-gifts-to-ireland": "/",
  "/same-day-delivery-to-uae": "/",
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
  rules.push({ source: "/products/sample-:slug", destination: "/", statusCode: 301 });
  rules.push({ source: "/products/sample-:slug/", destination: "/", statusCode: 301 });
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

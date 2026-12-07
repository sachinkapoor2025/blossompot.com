import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { describe, it } from "node:test";
import { legacyRedirectRules } from "./legacy-urls";
import { explicitShoppingSeoCountry } from "./location-seo-urls";
import {
  RETIRED_SHOPPING_REDIRECTS,
  RETIRED_STATIC_REDIRECTS,
  retiredShoppingRedirect,
  retiredStaticRedirectRules,
} from "./retired-not-found-urls";

const { match } = createRequire(import.meta.url)(
  "../../../../node_modules/next/dist/compiled/path-to-regexp/index.js"
) as { match: (source: string) => (path: string) => false | object };

/** URLs from the Search Console not-found export. */
const NOT_FOUND_PATHS = [
  "/plants-to-be",
  "/personalized-gifts-to-be",
  "/blog/cake-delivery-birmingham",
  "/wedding-gifts-to-netherlands",
  "/hampers-to-australia",
  "/blog/flowers-and-cake-combos-for-every-celebration",
  "/plants-to-netherlands",
  "/flowers-to-uae",
  "/cakes-to-australia",
  "/birthday-gifts-to-uae",
  "/blog/best-flowers-to-send-uk",
  "/blog/best-flower-delivery-service-uk",
  "/blog/mothers-day-flowers-uk",
  "/valentines-day-gifts-to-uae",
  "/celebration-gifts-to-australia",
  "/anniversary-gifts-to-australia",
  "/personalized-gifts-to-netherlands",
  "/blog/send-mothers-day-flowers-to-mom",
  "/celebration-gifts-to-france",
  "/blog/gift-hampers-delivery-dubai",
  "/gifts-to-be",
  "/same-day-delivery-to-australia",
  "/blog/gift-hampers-delivery-uk",
  "/mothers-day-gifts-to-netherlands",
  "/birthday-gifts-to-germany",
  "/hampers-to-canada",
  "/personalized-gifts-to-france",
  "/hampers-to-germany",
  "/valentines-day-gifts-to-france",
  "/celebration-gifts-to-canada",
  "/birthday-gifts-to-france",
  "/valentines-day-gifts-to-netherlands",
  "/gifts-to-france",
  "/blog/send-flowers-online-uk",
  "/birthday-gifts-to-netherlands",
  "/blog/same-day-flower-delivery-near-me-blossompot",
  "/bouquets-to-be",
  "/valentines-day-gifts-to-australia",
  "/flowers-to-australia",
  "/flowers-to-be",
  "/blog/cake-delivery-dubai",
  "/blog/same-day-flower-delivery-new-york",
  "/mothers-day-gifts-to-australia",
  "/hampers-to-netherlands",
  "/flowers-to-canada",
  "/cakes-to-ireland",
  "/personalized-gifts-to-germany",
  "/valentines-day-gifts-to-germany",
  "/blog/next-day-flower-delivery-uk",
  "/wedding-gifts-to-be",
  "/blog/cake-delivery-uk",
  "/blog/shipping-cakes-safely",
  "/anniversary-gifts-to-be",
  "/blog/send-flowers-online-uae",
  "/blog/birthday-flowers-delivery-dubai",
  "/mothers-day-gifts-to-be",
  "/birthday-gifts-to-canada",
  "/anniversary-gifts-to-germany",
  "/celebration-gifts-to-netherlands",
  "/blog/cake-delivery-texas",
  "/bouquets-to-australia",
  "/hampers-to-ireland",
  "/gift-hampers-2",
  "/flower-guide/flower-meanings-1",
  "/flower-guide/rose-2",
  "/bouquets-1",
  "/flowers-to-ireland",
  "/bouquets-0",
  "/blog/same-day-flower-delivery-dubai",
  "/flower-delivery-usa-0",
  "/delivery-locations-0",
  "/flowers-0",
  "/birthday-gifts-2",
  "/anniversary-gifts-to-ireland",
  "/valentines-day-gifts-to-be",
  "/anniversary-gifts-3",
  "/cakes-to-be",
  "/robots.txt-Robots.txt",
  "/same-day-delivery-1",
  "/mothers-day-gifts-3",
  "/flowers-3",
  "/press-0",
  "/flowers-2",
  "/flower-guide/flower-care-0",
  "/gifts-3",
  "/valentines-day-gifts-4",
  "/birthday-gifts-Birthday",
  "/flower-delivery-canada",
  "/valentines-day-gifts-1",
  "/birthday-gifts-to-australia",
  "/gifts-to-ireland",
  "/blog/flower-delivery-dubai",
  "/blog/flower-delivery-london",
  "/blog/what-to-put-in-a-luxury-gift-hamper",
  "/blog/flower-delivery-in-california",
  "/blog/flower-delivery-manchester",
  "/blog/mothers-day-flowers-uk-2026",
  "/blog/flower-delivery-etiquette-uk",
  "/blog/cheap-flower-delivery-uk",
  "/blog/cheap-flower-delivery-usa",
  "/valentines-day-gifts-to-ireland",
  "/blog/flower-delivery-australia",
  "/blog/flower-delivery-abu-dhabi",
  "/blog/flower-delivery-uk",
  "/blog/thanksgiving-gift-ideas",
  "/blog/flowers-and-cake-combo-dubai",
  "/blog/flower-delivery-uae",
  "/same-day-delivery-to-uae",
  "/same-day-delivery-3",
  "/flower-guide/rose-0",
  "/gifts-2",
  "/sitemap.xml-Sitemap",
  "/valentines-day-gifts-Valentine's",
  "/contact-1",
  "/products-0",
  "/gifts-0",
  "/personalized-gifts-0",
  "/contact-Contact",
  "/blog/what-to-write-in-a-gift-message-0",
  "/flower-delivery-usa-2",
  "/cakes-Cakes",
  "/anniversary-gifts-Anniversary",
  "/flowers-Flowers",
  "/gift-hampers-3",
  "/cakes-2",
  "/mothers-day-gifts-0",
  "/celebration-gifts-0",
  "/valentines-day-gifts-0",
  "/bouquets-2",
  "/mothers-day-gifts-1",
  "/overseas-gifts-to-france",
  "/gifts-to-",
  "/$",
  "/anniversary-gifts-1",
  "/overseas-gifts-to-netherlands",
  "/cakes-1",
  "/flower-guide/flower-meanings-0",
  "/overseas-gifts-to-germany",
  "/overseas-gifts-to-canada",
  "/gift-hampers-0",
  "/flower-delivery-uk-0",
  "/products/sample-artisan-anniversary-combo",
  "/products/sample-romantic-gourmet-gift-box",
  "/products/sample-classic-helium-balloon-bouquet",
  "/products/sample-classic-white-roses-wrapped-hand-tied",
  "/gift-hampers-1",
  "/products/sample-signature-personalized-mug-set",
  "/anniversary-gifts-0",
  "/products/sample-radiant-pink-roses-wrapped-hand-tied",
];

const ALREADY_REDIRECTED = new Set([
  "/flower-delivery-canada",
  "/overseas-gifts-to-france",
  "/overseas-gifts-to-netherlands",
  "/overseas-gifts-to-germany",
  "/overseas-gifts-to-canada",
]);

describe("retired not-found URLs", () => {
  it("sends every crawled 404 to a live path", () => {
    const rules = legacyRedirectRules();
    const sourceList = rules.map((rule) => rule.source);
    const sources = new Set(sourceList);
    assert.equal(sources.size, sourceList.length);
    const sample = match("/products/sample-:slug");

    for (const path of NOT_FOUND_PATHS) {
      if (ALREADY_REDIRECTED.has(path)) {
        assert.equal(sources.has(path), false, path);
        continue;
      }
      if (path.startsWith("/products/sample-")) {
        assert.notEqual(sample(path), false, path);
        assert.equal(RETIRED_STATIC_REDIRECTS[path], undefined);
        assert.equal(RETIRED_SHOPPING_REDIRECTS[path], undefined);
        continue;
      }
      const staticDest = RETIRED_STATIC_REDIRECTS[path];
      const shoppingDest = RETIRED_SHOPPING_REDIRECTS[path];
      assert.equal(Boolean(staticDest) !== Boolean(shoppingDest), true, path);
      const destination = staticDest ?? shoppingDest;
      assert.equal(destination?.startsWith("/"), true, path);
      assert.equal(NOT_FOUND_PATHS.includes(destination!), false, path);
      if (staticDest) {
        assert.equal(sources.has(path), true, path);
        assert.notEqual(match(path)(path), false, path);
      } else {
        assert.equal(retiredShoppingRedirect(path, ["US"]), destination, path);
        assert.notEqual(explicitShoppingSeoCountry(path), null, path);
      }
    }
  });

  it("keeps a retired shopping URL when that country is enabled", () => {
    assert.equal(retiredShoppingRedirect("/flowers-to-uae", ["US", "AE"]), null);
    assert.equal(retiredShoppingRedirect("/hampers-to-australia/", ["AU"]), null);
    assert.equal(retiredShoppingRedirect("/flowers-to-uae", ["US"]), "/flowers");
    assert.equal(retiredShoppingRedirect("/gifts-to-be", ["US"]), "/products");
    assert.equal(retiredShoppingRedirect("/cakes-to-uk", ["US"]), null);
  });

  it("redirects sample products and broken crawler URLs", () => {
    const rules = retiredStaticRedirectRules();
    assert.equal(rules.some((rule) => rule.source === "/products/sample-:slug" && rule.destination === "/products"), true);
    assert.equal(RETIRED_STATIC_REDIRECTS["/robots.txt-Robots.txt"], "/robots.txt");
    assert.equal(RETIRED_STATIC_REDIRECTS["/sitemap.xml-Sitemap"], "/sitemap.xml");
    assert.equal(RETIRED_STATIC_REDIRECTS["/$"], "/");
    assert.equal(RETIRED_STATIC_REDIRECTS["/gifts-to-"], "/products");
    assert.equal(RETIRED_STATIC_REDIRECTS["/cakes-Cakes"], "/cakes");
    assert.equal(RETIRED_STATIC_REDIRECTS["/blog/cake-delivery-birmingham"], "/blog/online-cake-delivery-usa");
  });
});

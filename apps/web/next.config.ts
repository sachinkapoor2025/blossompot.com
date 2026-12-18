import type { NextConfig } from "next";
import { categoryRedirectRules, categoryRewriteRules } from "./src/lib/category-urls";
import { specialDayRewriteRules } from "./src/lib/special-day-slugs";
import { giftsCatalogCountryRewrites } from "./src/lib/location-seo-urls";
import { legacyRedirectRules } from "./src/lib/legacy-urls";
import { STOREFRONT_CSP, STOREFRONT_SECURITY_HEADERS } from "./src/lib/security-headers";
import { imageRemotePatterns } from "./src/lib/storefront-image";

/** Amplify's standard builder has 8 GB. Limit static workers only when the build sets these. */
function positiveInt(value: string | undefined): number | undefined {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

const staticCpus = positiveInt(process.env.NEXT_STATIC_CPUS);
const staticConcurrency = positiveInt(process.env.NEXT_STATIC_CONCURRENCY);

const nextConfig: NextConfig = {
  transpilePackages: ["@blossompot/shared"],
  experimental: {
    ...(staticCpus ? { cpus: staticCpus } : {}),
    ...(staticConcurrency ? { staticGenerationMaxConcurrency: staticConcurrency } : {}),
  },
  expireTime: 300,
  async redirects() {
    const usaDelivery = "/flower-delivery-usa";
    const toUsa = (source: string) => [
      { source, destination: usaDelivery, statusCode: 301 as const },
      { source: source.endsWith("/") ? source : `${source}/`, destination: usaDelivery, statusCode: 301 as const },
    ];
    return [
      // USA state/city aliases stay on their own gift pages. Everything else under /locations is not a delivery destination.
      { source: "/locations/united-states/:state/:city", destination: "/gifts-to-:city", statusCode: 301 },
      { source: "/locations/united-states/:state/:city/", destination: "/gifts-to-:city", statusCode: 301 },
      { source: "/locations/united-states/:state", destination: "/gifts-to-:state", statusCode: 301 },
      { source: "/locations/united-states/:state/", destination: "/gifts-to-:state", statusCode: 301 },
      ...toUsa("/locations/united-states"),
      ...toUsa("/locations"),
      ...toUsa("/locations/canada"),
      { source: "/locations/canada/:path*", destination: usaDelivery, statusCode: 301 },
      ...toUsa("/locations/australia"),
      { source: "/locations/australia/:path*", destination: usaDelivery, statusCode: 301 },
      ...toUsa("/locations/europe"),
      { source: "/locations/europe/:path*", destination: usaDelivery, statusCode: 301 },
      ...toUsa("/flower-delivery-uk"),
      ...toUsa("/flower-delivery-canada"),
      ...toUsa("/flower-delivery-australia"),
      ...toUsa("/flower-delivery-uae"),
      ...categoryRedirectRules(),
      ...legacyRedirectRules(),
      { source: "/cities/:slug", destination: "/gifts-to-:slug", statusCode: 301 },
      { source: "/cities/:slug/", destination: "/gifts-to-:slug", statusCode: 301 },
      { source: "/send-rakhi-to-:city", destination: "/gifts-to-:city", statusCode: 301 },
      { source: "/send-rakhi-to-:city/", destination: "/gifts-to-:city", statusCode: 301 },
      { source: "/raksha-bandhan", destination: "/flowers-to-usa", statusCode: 301 },
      { source: "/raksha-bandhan/", destination: "/flowers-to-usa", statusCode: 301 },
      { source: "/send-rakhi-from-india", destination: "/", statusCode: 301 },
      { source: "/send-rakhi-from-india/", destination: "/", statusCode: 301 },
      { source: "/rakhi-from-canada", destination: "/flowers-to-usa", statusCode: 301 },
      { source: "/rakhi-from-canada/", destination: "/flowers-to-usa", statusCode: 301 },
      { source: "/rakhi-from-uk", destination: "/flowers-to-usa", statusCode: 301 },
      { source: "/rakhi-from-uk/", destination: "/flowers-to-usa", statusCode: 301 },
      // Legacy Rakhi category SEO URLs → flower/gift shop
      { source: "/single-rakhi-to-usa", destination: "/flowers-to-usa", statusCode: 301 },
      { source: "/single-rakhi-to-usa/", destination: "/flowers-to-usa", statusCode: 301 },
      { source: "/2-set-rakhi-to-usa", destination: "/gifts-to-usa", statusCode: 301 },
      { source: "/2-set-rakhi-to-usa/", destination: "/gifts-to-usa", statusCode: 301 },
      { source: "/3-set-rakhi-to-usa", destination: "/gifts-to-usa", statusCode: 301 },
      { source: "/3-set-rakhi-to-usa/", destination: "/gifts-to-usa", statusCode: 301 },
      { source: "/4-set-rakhi-to-usa", destination: "/gifts-to-usa", statusCode: 301 },
      { source: "/4-set-rakhi-to-usa/", destination: "/gifts-to-usa", statusCode: 301 },
      { source: "/bhaiya-bhabhi-rakhi-to-usa", destination: "/gifts-to-usa", statusCode: 301 },
      { source: "/bhaiya-bhabhi-rakhi-to-usa/", destination: "/gifts-to-usa", statusCode: 301 },
      { source: "/kids-rakhi-to-usa", destination: "/gifts-to-usa", statusCode: 301 },
      { source: "/kids-rakhi-to-usa/", destination: "/gifts-to-usa", statusCode: 301 },
      { source: "/lumba-rakhi-to-usa", destination: "/gifts-to-usa", statusCode: 301 },
      { source: "/lumba-rakhi-to-usa/", destination: "/gifts-to-usa", statusCode: 301 },
      { source: "/rakhi-combo-to-usa", destination: "/hampers-to-usa", statusCode: 301 },
      { source: "/rakhi-combo-to-usa/", destination: "/hampers-to-usa", statusCode: 301 },
      { source: "/rakhi-hampers-to-usa", destination: "/hampers-to-usa", statusCode: 301 },
      { source: "/rakhi-hampers-to-usa/", destination: "/hampers-to-usa", statusCode: 301 },
      // path-to-regexp (Next 15.5+) forbids `:slug*` without a `/` delimiter before it
      { source: "/collections/rakhi-:slug", destination: "/flowers-to-usa", statusCode: 301 },
      { source: "/collections/rakhi-:slug/", destination: "/flowers-to-usa", statusCode: 301 },
      { source: "/sitemap.rss", destination: "/sitemap.xml", statusCode: 301 },
      { source: "/logo.svg", destination: "/logo.png", statusCode: 301 },
      { source: "/logo.svg/", destination: "/logo.png", statusCode: 301 },
      { source: "/same-day-delivery", destination: "/gifts-to-usa", statusCode: 301 },
      { source: "/same-day-delivery/", destination: "/gifts-to-usa", statusCode: 301 },
      { source: "/same-day-gifts", destination: "/gifts-to-usa", statusCode: 301 },
      { source: "/same-day-gifts/", destination: "/gifts-to-usa", statusCode: 301 },
      { source: "/collections/same-day-gifts", destination: "/gifts-to-usa", statusCode: 301 },
      { source: "/collections/same-day-gifts/", destination: "/gifts-to-usa", statusCode: 301 },
      { source: "/christmas-to-:country", destination: "/christmas-gifts-to-:country", statusCode: 301 },
      { source: "/christmas-to-:country/", destination: "/christmas-gifts-to-:country", statusCode: 301 },
      { source: "/new-year-to-:country", destination: "/new-year-gifts-to-:country", statusCode: 301 },
      { source: "/new-year-to-:country/", destination: "/new-year-gifts-to-:country", statusCode: 301 },
      { source: "/gift-catalog", destination: "/flower-cake-combos-to-usa", statusCode: 301 },
      { source: "/gift-catalog/", destination: "/flower-cake-combos-to-usa", statusCode: 301 },
      { source: "/hampers", destination: "/hampers-to-usa", statusCode: 301 },
      { source: "/hampers/", destination: "/hampers-to-usa", statusCode: 301 },
      { source: "/products/two-dozens-wild-rainbow-roses", destination: "/", statusCode: 301 },
      { source: "/products/luxury-bloom-vase-hamper-not-real", destination: "/", statusCode: 301 },
      { source: "/products/sample-velvet-chocolate-wedding-cake", destination: "/", statusCode: 301 },
      { source: "/products/sample-classic-vanilla-anniversary-cake", destination: "/", statusCode: 301 },
      { source: "/products/sample-boutique-flowers-cake", destination: "/", statusCode: 301 },
      { source: "/products/crystal-skull", destination: "/", statusCode: 301 },
      { source: "/products/personalised-culinary-treat", destination: "/", statusCode: 301 },
      { source: "/products/personalized-culinary-treat", destination: "/", statusCode: 301 },
      { source: "/products/valentines-special-personalised-gift-set", destination: "/", statusCode: 301 },
      { source: "/products/personalised-couple-chef-gift-set", destination: "/", statusCode: 301 },
      { source: "/products/personalised-tempting-chocolate-sheet-cake", destination: "/", statusCode: 301 },
      { source: "/products/personalised-2-layer-vanilla-cake", destination: "/", statusCode: 301 },
      { source: "/products/personalised-love-affair", destination: "/", statusCode: 301 },
      { source: "/products/set-of-2-personalised-water-bottles", destination: "/", statusCode: 301 },
      { source: "/products/queen-of-hearts-personalised-mug", destination: "/", statusCode: 301 },
      { source: "/products/little-book-of-ideas-personalised-notebook-n-pen-set", destination: "/", statusCode: 301 },
      { source: "/products/class-year-personalised-notebook", destination: "/", statusCode: 301 },
      { source: "/products/birthday-boy-personalised-mug", destination: "/", statusCode: 301 },
      { source: "/products/big-hug-personalised-cushions", destination: "/", statusCode: 301 },
      { source: "/products/personalised-family-cushion", destination: "/", statusCode: 301 },
      { source: "/products/personalised-red-velvet-sheet-cake", destination: "/", statusCode: 301 },
      { source: "/products/personalised-black-magic-mug-with-essentials", destination: "/", statusCode: 301 },
      { source: "/products/set-of-2-white-personalised-water-bottles-hand-delivery", destination: "/", statusCode: 301 },
      { source: "/products/head-chef-personalised-gift-set", destination: "/", statusCode: 301 },
      { source: "/products/personalised-2-photo-ceramic-mug", destination: "/", statusCode: 301 },
      { source: "/products/personalised-led-cushion-n-diya-gift-set", destination: "/", statusCode: 301 },
      { source: "/products/personalised-red-velvet-chocolate-cake", destination: "/", statusCode: 301 },
      { source: "/products/personalised-best-mom-in-the-world-mug", destination: "/", statusCode: 301 },
      { source: "/products/personalised-carrot-cream-cake", destination: "/", statusCode: 301 },
      { source: "/products/floral-personalised-bottle", destination: "/", statusCode: 301 },
      { source: "/products/personalised-brown-notebook-n-pen-gift-set", destination: "/", statusCode: 301 },
      { source: "/products/personalised-valentine-gift", destination: "/", statusCode: 301 },
      { source: "/products/personalised-chocolate-chip-sheet-cake", destination: "/", statusCode: 301 },
      { source: "/products/personalised-3-layer-vanilla-sheet-cake", destination: "/", statusCode: 301 },
      { source: "/products/motivating-quote-personalised-bottle-hand-delivery", destination: "/", statusCode: 301 },
    ];
  },
  async rewrites() {
    return [
      ...specialDayRewriteRules(),
      ...categoryRewriteRules(),
      ...giftsCatalogCountryRewrites(),
      { source: "/flower-cake-combos-to-usa", destination: "/gift-catalog" },
      { source: "/flower-cake-combos-to-usa/", destination: "/gift-catalog" },
      { source: "/gifts-to-:slug", destination: "/locations/:slug" },
    ];
  },
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24,
    remotePatterns: imageRemotePatterns(),
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          ...STOREFRONT_SECURITY_HEADERS,
          { key: "Content-Security-Policy-Report-Only", value: STOREFRONT_CSP },
        ],
      },
    ];
  },
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_RAZORPAY_KEY_ID: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    NEXT_PUBLIC_COGNITO_USER_POOL_ID: process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID,
    NEXT_PUBLIC_COGNITO_CLIENT_ID: process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID,
    NEXT_PUBLIC_COGNITO_REGION: process.env.NEXT_PUBLIC_COGNITO_REGION,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_CDN_URL: process.env.NEXT_PUBLIC_CDN_URL,
  },
};

export default nextConfig;

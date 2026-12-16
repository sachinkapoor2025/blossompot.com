const PLACEHOLDER_IMAGE_RE =
  /(?:^|\/)(?:logo(?:-og)?|icon-\d+|placeholder|blossompot-logo)(?:\.(?:png|jpe?g|webp|svg))?$/i;

/** True when a gallery URL is the site logo or a generic placeholder, not a product photo. */
export function isPlaceholderProductImage(url: string | undefined | null): boolean {
  const value = String(url ?? "").trim();
  if (!value) return true;
  const path = value.split("?")[0]?.split("#")[0] ?? value;
  return PLACEHOLDER_IMAGE_RE.test(path) || path.includes("/editorial/blossompot-logo");
}

export function productGalleryNeedsCatalogPhotos(images?: string[] | null): boolean {
  const urls = (images ?? []).map((u) => u.trim()).filter(Boolean);
  if (urls.length === 0) return true;
  return urls.every((url) => isPlaceholderProductImage(url));
}

/** Prefer real catalog photos when Dynamo/API only has the logo or an empty gallery. */
export function coalesceProductImages(
  primary?: string[] | null,
  catalog?: string[] | null
): string[] {
  const catalogUrls = (catalog ?? []).map((u) => u.trim()).filter(Boolean);
  if (productGalleryNeedsCatalogPhotos(primary) && catalogUrls.length > 0) {
    return catalogUrls;
  }
  return (primary ?? []).map((u) => u.trim()).filter(Boolean);
}

/** Normalize image URLs for deduplication (path-only, case-insensitive). */
export function normalizeProductImageKey(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    return decodeURIComponent(parsed.pathname).toLowerCase();
  } catch {
    return trimmed.toLowerCase();
  }
}

/** Admin portal uploads are stored under S3/CloudFront `products/<uuid>.<ext>`. */
export function isAdminUploadedProductImage(url: string): boolean {
  return /\/products\//i.test(url);
}

/**
 * Merge catalog/import images with existing DB images.
 * Import order first, then preserve admin uploads and any extra images already stored.
 */
export function mergeProductImages(imported: string[], existing: string[] = []): string[] {
  const seen = new Set<string>();
  const merged: string[] = [];

  const add = (url: string) => {
    const key = normalizeProductImageKey(url);
    if (!key || seen.has(key)) return;
    seen.add(key);
    merged.push(url.trim());
  };

  for (const url of imported) add(url);
  for (const url of existing) add(url);

  return merged;
}

export type ResolveProductImagesForUpsertOptions = {
  /**
   * When true, replace the gallery with `incoming` (may shrink).
   * Default false — peak-season safe: merge and never drop existing gallery images.
   */
  allowShrink?: boolean;
};

/**
 * Safe image write helper for imports / product upserts.
 *
 * Default behavior (peak season):
 * - Merge incoming + existing URLs
 * - Never write fewer images than already stored
 * - Empty incoming keeps existing gallery
 *
 * Pass `{ allowShrink: true }` only for intentional full gallery replace.
 */
export function resolveProductImagesForUpsert(
  incoming: string[] | undefined,
  existing: string[] | undefined,
  options: ResolveProductImagesForUpsertOptions = {}
): { images: string[]; preservedExisting: boolean } {
  const incomingList = (Array.isArray(incoming) ? incoming : []).map((u) => u.trim()).filter(Boolean);
  const existingList = (Array.isArray(existing) ? existing : []).map((u) => u.trim()).filter(Boolean);

  if (options.allowShrink) {
    if (incomingList.length === 0) {
      return { images: existingList, preservedExisting: true };
    }
    return { images: incomingList, preservedExisting: false };
  }

  if (incomingList.length === 0 && existingList.length > 0) {
    return { images: existingList, preservedExisting: true };
  }

  const merged = mergeProductImages(incomingList, existingList);
  if (existingList.length > merged.length) {
    return { images: existingList, preservedExisting: true };
  }
  return { images: merged, preservedExisting: false };
}

/**
 * Drop vendor thumbnail assets (often 100×100) that get upscaled on listing cards / PDP.
 * Keep the largest frame(s) when the whole set is uniformly tiny.
 */
export const PRODUCT_IMAGE_MIN_EDGE_PX = 250;

export type SizedProductImage = {
  url: string;
  width: number;
  height: number;
};

export function shortEdge(width: number, height: number): number {
  if (!width || !height) return 0;
  return Math.min(width, height);
}

/** Prefer sharp gallery frames; fall back to the largest frame if all are tiny. */
export function selectDisplayableProductImages(entries: SizedProductImage[]): string[] {
  const valid = entries.filter((e) => e.url && e.width > 0 && e.height > 0);
  if (valid.length === 0) return [];

  const sharp = valid.filter((e) => shortEdge(e.width, e.height) >= PRODUCT_IMAGE_MIN_EDGE_PX);
  if (sharp.length > 0) return sharp.map((e) => e.url);

  let best = 0;
  for (const e of valid) best = Math.max(best, e.width * e.height);
  return valid.filter((e) => e.width * e.height === best).map((e) => e.url);
}

/**
 * Gallery fallback: prefer image[0]…[n], then any remaining URLs, then category placeholder.
 * Listing pages should still only request the primary URL for cards.
 */
export function resolveProductGalleryWithFallback(
  images: string[] | undefined,
  categoryFallbackUrl?: string
): string[] {
  const cleaned = (images ?? []).map((u) => u.trim()).filter(Boolean);
  if (cleaned.length >= 3) return cleaned;
  if (cleaned.length > 0 && categoryFallbackUrl && !cleaned.includes(categoryFallbackUrl)) {
    return [...cleaned, categoryFallbackUrl];
  }
  if (cleaned.length > 0) return cleaned;
  return categoryFallbackUrl ? [categoryFallbackUrl] : [];
}

function usesDemoStockPhotos(images?: string[] | null): boolean {
  return (images ?? []).some((url) => {
    const value = String(url ?? "").toLowerCase();
    return value.includes("unsplash.com") || value.includes("picsum.photos");
  });
}

function isLiveInventorySku(sku?: string | null, tags?: string[]): boolean {
  if ((tags ?? []).includes("tf-usa")) return true;
  if ((tags ?? []).includes("fnp-usa-import")) return true;
  const value = (sku ?? "").trim();
  if (!value) return false;
  const upper = value.toUpperCase();
  if (upper.startsWith("SMP-") || upper.startsWith("SAMPLE-")) return false;
  if (upper.startsWith("GBO:")) return true;
  if (/^TF[A-Z0-9]/i.test(value)) return true;
  return true;
}

/** True when a product is part of the temporary sample / Unsplash demo catalog. */
export function isSampleCatalogProduct(product: {
  isSampleProduct?: boolean;
  tags?: string[];
  vendorSlug?: string | null;
  fulfilledByName?: string | null;
  sku?: string | null;
  slug?: string | null;
  images?: string[] | null;
}): boolean {
  if (product.isSampleProduct === true) return true;
  if ((product.tags ?? []).includes("sample-product")) return true;
  const vendor = (product.vendorSlug ?? "").toLowerCase();
  if (vendor.startsWith("sample-")) return true;
  if ((product.fulfilledByName ?? "").includes("SAMPLE VENDOR")) return true;
  const sku = (product.sku ?? "").toUpperCase();
  if (sku.startsWith("SMP-") || sku.startsWith("SAMPLE-")) return true;
  const slug = (product.slug ?? "").toLowerCase();
  if (slug.startsWith("sample-")) return true;
  if (isLiveInventorySku(product.sku, product.tags)) return false;
  if (usesDemoStockPhotos(product.images)) return true;
  return false;
}

/**
 * When false (default), sample products stay out of sitemaps, public listings,
 * and search-engine indexes until real inventory replaces them.
 * Set SAMPLE_PRODUCT_INDEXABLE=1 only on demo environments that intentionally want samples indexed.
 */
export function sampleProductsAreIndexable(): boolean {
  const v = (typeof process !== "undefined" ? process.env?.SAMPLE_PRODUCT_INDEXABLE : undefined) ?? "";
  return v === "1" || v.toLowerCase() === "true";
}

const BLOCKED_STOREFRONT_SLUGS = new Set([
  "two-dozens-wild-rainbow-roses",
  "luxury-bloom-vase-hamper-not-real",
  "sample-velvet-chocolate-wedding-cake",
  "sample-classic-vanilla-anniversary-cake",
  "sample-boutique-flowers-cake",
  "crystal-skull",
  "personalised-culinary-treat",
  "personalized-culinary-treat",
  "valentines-special-personalised-gift-set",
  "personalised-couple-chef-gift-set",
  "personalised-tempting-chocolate-sheet-cake",
  "personalised-2-layer-vanilla-cake",
  "personalised-love-affair",
  "set-of-2-personalised-water-bottles",
  "queen-of-hearts-personalised-mug",
  "little-book-of-ideas-personalised-notebook-n-pen-set",
  "class-year-personalised-notebook",
  "birthday-boy-personalised-mug",
  "big-hug-personalised-cushions",
  "personalised-family-cushion",
  "personalised-red-velvet-sheet-cake",
  "personalised-black-magic-mug-with-essentials",
  "set-of-2-white-personalised-water-bottles-hand-delivery",
  "head-chef-personalised-gift-set",
  "personalised-2-photo-ceramic-mug",
  "personalised-led-cushion-n-diya-gift-set",
  "personalised-red-velvet-chocolate-cake",
  "personalised-best-mom-in-the-world-mug",
  "personalised-carrot-cream-cake",
  "floral-personalised-bottle",
  "personalised-brown-notebook-n-pen-gift-set",
  "personalised-valentine-gift",
  "personalised-chocolate-chip-sheet-cake",
  "personalised-3-layer-vanilla-sheet-cake",
  "motivating-quote-personalised-bottle-hand-delivery",
]);

/** Sample, test, and explicitly retired SKUs must not be sold or indexed. */
export function isBlockedStorefrontProduct(product: {
  slug?: string | null;
  name?: string | null;
  sku?: string | null;
}): boolean {
  const slug = (product.slug ?? "").trim().toLowerCase();
  const sku = (product.sku ?? "").trim().toLowerCase();
  const name = (product.name ?? "").trim().toLowerCase();
  if (BLOCKED_STOREFRONT_SLUGS.has(slug) || BLOCKED_STOREFRONT_SLUGS.has(sku)) return true;
  if (slug.startsWith("sample-") || sku.startsWith("sample-") || slug.startsWith("test-")) return true;
  if (slug.includes("crystal-skull") || sku.includes("crystal-skull") || name.includes("crystal skull")) return true;
  if (/\bnot[- ]real\b/.test(slug) || /\bnot[- ]real\b/.test(name)) return true;
  if (/\btest product\b/.test(name)) return true;
  return false;
}

/** Whether a product should appear in sitemaps / Google / AI catalog feeds. */
export function isProductSearchIndexable(product: {
  isSampleProduct?: boolean;
  tags?: string[];
  indexable?: boolean;
  published?: boolean;
  vendorSlug?: string | null;
  fulfilledByName?: string | null;
  sku?: string | null;
  slug?: string | null;
  name?: string | null;
  images?: string[] | null;
}): boolean {
  if (product.published === false) return false;
  if (product.indexable === false) return false;
  if (isBlockedStorefrontProduct(product)) return false;
  if (isSampleCatalogProduct(product) && !sampleProductsAreIndexable()) return false;
  return true;
}

/** Published products shoppers can open. Sample catalog SKUs stay off the storefront. */
export function isProductStorefrontVisible(product: {
  published?: boolean;
  isSampleProduct?: boolean;
  tags?: string[];
  vendorSlug?: string | null;
  fulfilledByName?: string | null;
  sku?: string | null;
  slug?: string | null;
  name?: string | null;
  images?: string[] | null;
}): boolean {
  if (product.published === false) return false;
  if (isBlockedStorefrontProduct(product)) return false;
  if (isSampleCatalogProduct(product)) return false;
  return true;
}

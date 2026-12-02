import { VENDOR_ORANGE_COUNTY } from "../constants";

const ORANGE_COUNTY_CATEGORY = "rakhi-hampers";
const PLANT_CATEGORY = "plants";

/** Indian sweets from the USA Rakhi / FNP lists. These names do not always say “rakhi”. */
const INDIAN_SWEET_MARKERS = [
  "kaju",
  "katli",
  "barfi",
  "soan",
  "papdi",
  "laddoo",
  "ladoo",
  "gulab",
  "rasgulla",
  "mithai",
  "dry fruit",
  "dry-fruit",
  "dryfruit",
  "besan",
] as const;

/** BlossomPot storefront hides legacy Rakhi / Raksha Bandhan catalog text. */
export function isRakhiRelatedText(...parts: Array<string | null | undefined>): boolean {
  const blob = parts.filter(Boolean).join(" ").toLowerCase();
  if (!blob) return false;
  return (
    /\brakhi\b/.test(blob) ||
    /\braksha\b/.test(blob) ||
    /\bbandhan\b/.test(blob) ||
    /\broli\b/.test(blob) ||
    /\bchawal\b/.test(blob) ||
    /\blumba\b/.test(blob) ||
    /\bbhaiya\b/.test(blob) ||
    /\bbhabhi\b/.test(blob)
  );
}

const SEASONAL_STOREFRONT_CATEGORIES = new Set(["christmas", "new-year"]);

function isSeasonalStorefrontProduct(product: { additionalCategorySlugs?: string[] }): boolean {
  return (product.additionalCategorySlugs ?? []).some((slug) =>
    SEASONAL_STOREFRONT_CATEGORIES.has(slug.trim())
  );
}

function isPlantListing(product: {
  categorySlug?: string;
  additionalCategorySlugs?: string[];
}): boolean {
  if (isSeasonalStorefrontProduct(product)) return false;
  if ((product.categorySlug ?? "").trim() === PLANT_CATEGORY) return true;
  return (product.additionalCategorySlugs ?? []).some((slug) => slug.trim() === PLANT_CATEGORY);
}

/** Kaju katli, barfi, soan papdi, and the other Indian sweets that stayed visible. */
export function isIndianSweetText(...parts: Array<string | null | undefined>): boolean {
  const blob = parts.filter(Boolean).join(" ").toLowerCase();
  if (!blob) return false;
  return INDIAN_SWEET_MARKERS.some((marker) => blob.includes(marker));
}

/**
 * True when a public product should leave the storefront.
 * Orange County hampers stay, including responses that no longer carry vendorSlug.
 * Desk-plant listings and Indian sweets stay off too, even when a database row remains.
 * A plant that is also filed under Christmas or New Year stays available.
 */
export function isRakhiRelatedProduct(product: {
  name?: string;
  slug?: string;
  categorySlug?: string;
  description?: string;
  tags?: string[];
  additionalCategorySlugs?: string[];
  seoTitle?: string;
  vendorSlug?: string | null;
}): boolean {
  if ((product.vendorSlug ?? "").trim() === VENDOR_ORANGE_COUNTY) return false;
  if ((product.categorySlug ?? "").trim() === ORANGE_COUNTY_CATEGORY) return false;
  if (isPlantListing(product)) return true;
  const parts = [
    product.name,
    product.slug,
    product.categorySlug,
    product.description,
    product.seoTitle,
    ...(product.tags ?? []),
    ...(product.additionalCategorySlugs ?? []),
  ];
  return isIndianSweetText(...parts) || isRakhiRelatedText(...parts);
}

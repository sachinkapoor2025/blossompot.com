import { isPhotographedFlowerCakeCombo } from "@blossompot/shared";

type PlacementProduct = {
  name?: string | null;
  slug?: string | null;
  categorySlug?: string | null;
  tags?: string[] | null;
  additionalCategorySlugs?: string[] | null;
  price?: number;
  images?: readonly string[] | null;
  published?: boolean;
};

const PRIMARY_SHOP_PAGES = new Set(["flowers", "flower-bouquets", "cakes", "gift-hampers"]);

const INDIAN_FESTIVAL =
  /\b(diwali|holi|diya|diyas|rangoli|navratri|dussehra|ganesh|ganpati|durga|karwa|onam|pongal|baisakhi|lohri|rakhi)\b/i;
const EASTER = /\beaster\b/i;
const PERSONALIZED = /personali[sz]ed/i;

function productText(product: PlacementProduct): string {
  return [product.name, product.slug, product.categorySlug, ...(product.tags ?? []), ...(product.additionalCategorySlugs ?? [])]
    .filter(Boolean)
    .join(" ");
}

export function isIndianFestivalProduct(product: PlacementProduct): boolean {
  return INDIAN_FESTIVAL.test(productText(product));
}

export function isEasterProduct(product: PlacementProduct): boolean {
  return EASTER.test(productText(product));
}

export function isPersonalizedCatalogProduct(product: PlacementProduct): boolean {
  if ((product.categorySlug ?? "") === "personalized-gifts") return true;
  if ((product.additionalCategorySlugs ?? []).includes("personalized-gifts")) return true;
  return PERSONALIZED.test(product.name ?? "") || (product.tags ?? []).some((tag) => PERSONALIZED.test(tag));
}

/** City and state pages stay on everyday USA gifts. */
export function productAllowedOnCityPage(product: PlacementProduct): boolean {
  return !isIndianFestivalProduct(product) && !isPersonalizedCatalogProduct(product) && !isEasterProduct(product);
}

/**
 * Flowers, Bouquets, Cakes, and Hampers list only that primary category.
 * Flower-and-cake photographed gifts stay off Cakes; they belong on Combos.
 */
export function productAllowedInCategory(categorySlug: string, product: PlacementProduct): boolean {
  if (isIndianFestivalProduct(product) && categorySlug !== "personalized-gifts") return false;
  if ((categorySlug === "flowers" || categorySlug === "flower-bouquets") && isEasterProduct(product)) return false;
  if (PRIMARY_SHOP_PAGES.has(categorySlug) && (product.categorySlug ?? "") !== categorySlug) return false;
  if (categorySlug === "cakes" && isPhotographedFlowerCakeCombo({
    slug: product.slug ?? "",
    name: product.name ?? "",
    price: product.price ?? 0,
    categorySlug: product.categorySlug ?? "",
    images: product.images,
    published: product.published,
  })) {
    return false;
  }
  return true;
}

import { productKeptForServiceableVendors } from "@blossompot/shared";

type LocationProduct = {
  vendorSlug?: string | null;
  listingVendorSlug?: string | null;
  internationalDelivery?: boolean | null;
  slug?: string | null;
  productSlug?: string | null;
  sku?: string | null;
  tags?: readonly string[] | null;
};

/**
 * Whether the product page can offer Add to cart for the saved delivery location.
 * A country-only selection has no ZIP, so the vendor list stays empty and must not
 * be treated as "no vendor can deliver". A ZIP check still requires a covering vendor.
 */
export function productPageLocationAllowsPurchase(input: {
  locationSet: boolean;
  checking: boolean;
  postalCode?: string | null;
  countryCode?: string | null;
  vendorSlugs: readonly string[];
  serviceable: boolean | null;
  checkError?: string | null;
  product: LocationProduct;
}): boolean {
  if (!input.locationSet || input.checking) return true;
  const postal = input.postalCode?.trim() ?? "";
  if (!postal) return true;
  if (input.checkError || input.serviceable !== true) return false;
  return productKeptForServiceableVendors(input.product, input.vendorSlugs, true, input.countryCode ?? undefined);
}

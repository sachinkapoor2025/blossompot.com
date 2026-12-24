import { resolveCatalogVendorSlug } from "./vendor-identity";

export type VendorPriceListVendor = {
  vendorSlug: string;
  vendorName: string;
};

export type VendorPriceListProductInput = {
  slug?: string | null;
  name?: string | null;
  description?: string | null;
  shortDescription?: string | null;
  price?: number | null;
  currency?: string | null;
  sku?: string | null;
  vendorSlug?: string | null;
  listingVendorSlug?: string | null;
  categorySlug?: string | null;
  published?: boolean | null;
  updatedAt?: string | null;
  internationalDelivery?: boolean | null;
  tags?: readonly string[] | null;
  fulfilledByName?: string | null;
  variants?: ReadonlyArray<{ label?: string | null; price?: number | null }> | null;
};

export type VendorPriceListProduct = {
  slug: string;
  vendorSlug: string;
  vendorName: string;
  productName: string;
  productDetails: string;
  price: number | null;
  currency: "USD" | "INR";
  updatedAt: string | null;
};

export type VendorPriceList = {
  vendorSlug: string;
  vendorName: string;
  products: VendorPriceListProduct[];
};

function clean(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

/** Catalog descriptions are stored as HTML. The price list shows the readable text only. */
function plainText(value: string | null | undefined): string {
  return clean(
    (value ?? "")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(p|li|div|h[1-6]|ul|ol)>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/â€¢/g, "•")
      .replace(/â€™/g, "'")
      .replace(/â€œ|â€/g, '"')
      .replace(/â€“|â€”/g, "-")
  );
}

function money(amount: number, currency: "USD" | "INR"): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
}

function productCurrency(value: string | null | undefined): "USD" | "INR" {
  return value === "INR" ? "INR" : "USD";
}

function productPrice(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

function normalizedName(name: string): string {
  return name.trim().toLowerCase();
}

/** Details stay on this vendor's product row. Another vendor's price is never copied in. */
export function vendorProductDetails(
  product: VendorPriceListProductInput,
  alsoOfferedBy: string[]
): string {
  const currency = productCurrency(product.currency);
  const parts: string[] = [];
  const summary = plainText(product.shortDescription) || plainText(product.description);
  if (summary) parts.push(summary.length > 220 ? `${summary.slice(0, 217)}...` : summary);
  const category = clean(product.categorySlug);
  if (category) parts.push(`Category: ${category}`);
  const sku = clean(product.sku);
  if (sku) parts.push(`SKU: ${sku}`);
  if (product.published === false) parts.push("Unpublished");
  const variants = (product.variants ?? [])
    .map((variant) => {
      const label = clean(variant.label);
      if (!label) return "";
      const variantPrice = productPrice(variant.price);
      return variantPrice == null ? label : `${label} ${money(variantPrice, currency)}`;
    })
    .filter(Boolean);
  if (variants.length) parts.push(`Options: ${variants.join(", ")}`);
  if (alsoOfferedBy.length) {
    parts.push(`Also offered by ${alsoOfferedBy.join(", ")}. Each vendor keeps its own price.`);
  }
  return parts.join(" · ") || "No product details";
}

/**
 * One price list per vendor. A product is placed only under the vendor that owns
 * that catalog row, and the price comes from that same row.
 */
export function buildVendorPriceLists(
  vendors: VendorPriceListVendor[],
  products: VendorPriceListProductInput[]
): VendorPriceList[] {
  const vendorNames = new Map<string, string>();
  const order: string[] = [];
  for (const vendor of vendors) {
    const slug = vendor.vendorSlug.trim().toLowerCase();
    if (!slug || vendorNames.has(slug)) continue;
    vendorNames.set(slug, clean(vendor.vendorName) || slug);
    order.push(slug);
  }

  type OwnedRow = {
    product: VendorPriceListProductInput;
    slug: string;
    vendorSlug: string;
    productName: string;
    nameKey: string;
  };
  const rows: OwnedRow[] = [];
  for (const product of products) {
    const slug = clean(product.slug);
    const productName = clean(product.name);
    if (!slug || !productName) continue;
    const vendorSlug = resolveCatalogVendorSlug(product).trim().toLowerCase();
    if (!vendorSlug) continue;
    if (!vendorNames.has(vendorSlug)) {
      vendorNames.set(vendorSlug, clean(product.fulfilledByName) || vendorSlug);
      order.push(vendorSlug);
    }
    rows.push({
      product,
      slug,
      vendorSlug,
      productName,
      nameKey: normalizedName(productName),
    });
  }

  const vendorsByName = new Map<string, Set<string>>();
  for (const row of rows) {
    const set = vendorsByName.get(row.nameKey) ?? new Set<string>();
    set.add(row.vendorSlug);
    vendorsByName.set(row.nameKey, set);
  }

  const grouped = new Map<string, VendorPriceListProduct[]>();
  for (const slug of order) grouped.set(slug, []);
  for (const row of rows) {
    const otherVendors = [...(vendorsByName.get(row.nameKey) ?? [])]
      .filter((slug) => slug !== row.vendorSlug)
      .map((slug) => vendorNames.get(slug) ?? slug)
      .sort((a, b) => a.localeCompare(b));
    grouped.get(row.vendorSlug)?.push({
      slug: row.slug,
      vendorSlug: row.vendorSlug,
      vendorName: vendorNames.get(row.vendorSlug) ?? row.vendorSlug,
      productName: row.productName,
      productDetails: vendorProductDetails(row.product, otherVendors),
      price: productPrice(row.product.price),
      currency: productCurrency(row.product.currency),
      updatedAt: clean(row.product.updatedAt) || null,
    });
  }

  return order.map((vendorSlug) => ({
    vendorSlug,
    vendorName: vendorNames.get(vendorSlug) ?? vendorSlug,
    products: (grouped.get(vendorSlug) ?? []).sort((a, b) => a.productName.localeCompare(b.productName)),
  }));
}

export function filterVendorPriceLists(
  lists: VendorPriceList[],
  filters: { vendorName?: string; productName?: string }
): VendorPriceList[] {
  const vendorQuery = clean(filters.vendorName).toLowerCase();
  const productQuery = clean(filters.productName).toLowerCase();
  return lists
    .filter((list) => {
      if (!vendorQuery) return true;
      return (
        list.vendorName.toLowerCase().includes(vendorQuery) ||
        list.vendorSlug.toLowerCase().includes(vendorQuery)
      );
    })
    .map((list) => ({
      ...list,
      products: productQuery
        ? list.products.filter((product) => product.productName.toLowerCase().includes(productQuery))
        : list.products,
    }))
    .filter((list) => !productQuery || list.products.length > 0);
}

import {
  parseGboSlug,
  gboGiftToProduct,
  gboGiftNumericId,
  isGboHiddenFromStorefront,
  isGboStorefrontEnabled,
  productInStorefrontCategory,
  productFitsMenuCategory,
  isMenuCategoryFillSlug,
  productMatchesSearchQuery,
  productVisibleForDeliveryCountry,
  annotateStorefrontListing,
  arrangeStorefrontProducts,
  compareVendorDisplay,
  defaultCatalogVendor,
  filterAlignedListingGroups,
  dedupeStorefrontProducts,
  isProductStorefrontVisible,
  isCatalogVendorSlug,
  productVendorDisplay,
  VENDOR_GBO,
  type GboGift,
  type ListingVendorGroup,
  type Product,
  type ShoppingVendorRecord,
  type VendorDisplaySource,
} from "@blossompot/shared";
import { cache } from "react";
import { api } from "./api";
import {
  bundledHiddenForDisabledVendor,
  rememberStorefrontShoppingVendors,
} from "./catalog-fallback";
import { presentCategoryPage, presentHomeCategoryRow, type CatalogView } from "./catalog-load-state";
import { toListingCardProducts } from "./listing-card";
import { isRakhiRelatedProduct, storefrontSkipsRakhiCategory } from "./rakhi-filter";
import { availabilityAllowsPurchase } from "./product-availability-copy";
import { getStorefrontDeliveryCountry, getStorefrontDeliveryPostal } from "./storefront-country";

function isStorefrontVisible(product: Product): boolean {
  return (
    !isGboHiddenFromStorefront(product) &&
    !isRakhiRelatedProduct(product) &&
    isProductStorefrontVisible(product)
  );
}

/**
 * Prefer last good API price over bundled catalog when the API blips.
 * Catalog JSON has historically diverged from DynamoDB (e.g. Om at $1.50 vs live $14.72)
 * and ISR + year-long stale-while-revalidate kept those wrong prices in HTML/OG tags.
 */
const productMemoryCache = new Map<string, { product: Product; at: number }>();

/**
 * Category names and homepage tile images. Product price, stock, and Gift
 * Baskets Overseas lists use `revalidate: false` so this server does not keep
 * a second copy after the API has refreshed them.
 */
export const CATALOG_REVALIDATE_SECONDS = 45;

function rememberProduct(product: Product): Product {
  productMemoryCache.set(product.slug, { product, at: Date.now() });
  return product;
}

function rememberProducts(products: Product[]): Product[] {
  for (const product of products) rememberProduct(product);
  return products;
}

function catalogCountry(country?: string | null): string {
  return (country ?? "").trim().toUpperCase() || "US";
}

async function fetchGboStorefrontProducts(iso: string): Promise<Product[]> {
  const data = await api<{ gifts: GboGift[] }>(`/gbo/gifts?country=${iso}`, {
    revalidate: false,
    attempts: 1,
  });
  return (data.gifts ?? [])
    .filter((gift) => gboGiftNumericId(gift) != null)
    .map((gift) => {
      const mapped = gboGiftToProduct(iso, gift);
      const { vendorCost: _c, ...rest } = mapped;
      return rememberProduct(rest as Product);
    });
}

/**
 * Coalesce concurrent loads for the same country into one fetch and one mapping pass.
 * Cleared when the shared promise settles, so this is not an extra TTL cache.
 * Country keys stay separate. Product and GBO gift reads are no-store so a vendor toggle is not frozen.
 */
const gboInFlight = new Map<string, Promise<Product[]>>();

/** Live Gift Baskets Overseas catalog for the selected delivery country. */
export async function loadGboStorefrontProducts(country?: string): Promise<Product[]> {
  if (!isGboStorefrontEnabled()) return [];
  const requested = country ?? (await getStorefrontDeliveryCountry());
  const iso = catalogCountry(requested);
  const pending = gboInFlight.get(iso);
  if (pending) return pending;

  let resolveJob: (products: Product[]) => void = () => undefined;
  let rejectJob: (err: unknown) => void = () => undefined;
  const job = new Promise<Product[]>((resolve, reject) => {
    resolveJob = resolve;
    rejectJob = reject;
  });
  gboInFlight.set(iso, job);
  fetchGboStorefrontProducts(iso).then(resolveJob, rejectJob);
  void job.finally(() => {
    if (gboInFlight.get(iso) === job) gboInFlight.delete(iso);
  });
  return job;
}

function forDeliveryCountry(products: Product[], country: string): Product[] {
  return products.filter((product) => productVisibleForDeliveryCountry(product, country));
}

function isProductMissingError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err ?? "");
  return /not found/i.test(message) || /\(404\)/.test(message);
}

function decodeProductSlug(slug: string): string {
  try {
    return decodeURIComponent(slug).trim();
  } catch {
    return slug.trim();
  }
}

export async function loadProductForCountry(
  slug: string,
  country: string
): Promise<{ product: Product; deliverable: boolean; reason?: string } | null> {
  const decoded = decodeProductSlug(slug);
  if (!country || isGboHiddenFromStorefront({ slug: decoded })) return null;

  const fromGbo = async (): Promise<{ product: Product; deliverable: boolean } | null> => {
    const gboRef = parseGboSlug(decoded);
    if (!gboRef) return null;
    try {
      const data = await api<{ gift: GboGift }>(
        `/gbo/gifts/${gboRef.productId}?country=${gboRef.country}`,
        { revalidate: false }
      );
      if (!data.gift) return null;
      const mapped = gboGiftToProduct(gboRef.country, data.gift);
      const { vendorCost: _c, ...rest } = mapped;
      const product = rememberProduct(rest as Product);
      if (!isStorefrontVisible(product)) return null;
      return unverifiedProduct(product);
    } catch {
      return null;
    }
  };

  try {
    const postal = await getStorefrontDeliveryPostal();
    const locationQuery = new URLSearchParams({ country });
    if (postal) locationQuery.set("postalCode", postal);
    const data = await api<{
      product: Product;
      availability?: { deliverable?: boolean; reason?: string };
    }>(`/products/${encodeURIComponent(decoded)}?${locationQuery.toString()}`, {
      revalidate: false,
    });
    if (!isStorefrontVisible(data.product)) return null;
    if (vendorHiddenFromStorefront(data.availability?.reason)) return null;
    return {
      product: rememberProduct(data.product),
      deliverable: availabilityAllowsPurchase(data.availability),
      reason: data.availability?.reason,
    };
  } catch (err) {
    if (!isProductMissingError(err)) return null;
    return fromGbo();
  }
}

function vendorHiddenFromStorefront(reason?: string | null): boolean {
  return reason === "vendor_disabled" || reason === "gbo_storefront_disabled";
}

function shoppingRecords(vendors: readonly VendorDisplaySource[]): ShoppingVendorRecord[] {
  return vendors.map((vendor) => ({
    vendorSlug: vendor.vendorSlug,
    enabled: vendor.shoppingAvailable !== false,
    deliveryCountries: isCatalogVendorSlug(vendor.vendorSlug)
      ? defaultCatalogVendor(vendor.vendorSlug).deliveryCountries
      : ["US"],
  }));
}

function withoutDisabledVendors(
  products: Product[],
  country: string,
  vendors: readonly VendorDisplaySource[]
): Product[] {
  if (!vendors.length) return [];
  const records = shoppingRecords(vendors);
  return products.filter((product) => !bundledHiddenForDisabledVendor(product, country, records));
}

/** Product info may still render. Purchasing stays blocked until a location check succeeds. */
function unverifiedProduct(product: Product): { product: Product; deliverable: false } {
  return { product, deliverable: false };
}

/**
 * Live API (Dynamo / GBO) first. Fill missing published bundled catalog SKUs
 * (FNP USA / TF USA) so listings work before Dynamo import completes.
 */
export async function loadProduct(slug: string): Promise<Product | null> {
  const decoded = decodeProductSlug(slug);
  if (isGboHiddenFromStorefront({ slug: decoded })) return null;
  try {
    const data = await api<{ product: Product }>(`/products/${encodeURIComponent(decoded)}`, {
      revalidate: false,
    });
    if (!isStorefrontVisible(data.product)) return null;
    return rememberProduct(data.product);
  } catch {
    const gboRef = parseGboSlug(decoded);
    if (gboRef) {
      if (isGboHiddenFromStorefront({ slug: decoded })) return null;
      try {
        const data = await api<{ gift: GboGift }>(
          `/gbo/gifts/${gboRef.productId}?country=${gboRef.country}`,
          { revalidate: false }
        );
        if (data.gift) {
          const mapped = gboGiftToProduct(gboRef.country, data.gift);
          const { vendorCost: _c, ...rest } = mapped;
          return rememberProduct(rest as Product);
        }
      } catch {
        /* GBO token missing, storefront off, or gift not found */
      }
    }

    return null;
  }
}

function filterLiveForCountry(live: Product[], country: string): Product[] {
  return rememberProducts(
    dedupeStorefrontProducts(forDeliveryCountry(live, country).filter(isStorefrontVisible))
  );
}

function catalogQuery(params?: {
  category?: string;
  search?: string;
  country?: string | null;
  postalCode?: string | null;
  slugs?: readonly string[];
}): string {
  const query = new URLSearchParams();
  if (params?.category) query.set("category", params.category);
  if (params?.search) query.set("search", params.search);
  if (params?.slugs) query.set("slugs", params.slugs.join(","));
  query.set("country", catalogCountry(params?.country));
  const postal = params?.postalCode?.trim();
  if (postal) query.set("postalCode", postal);
  return `?${query.toString()}`;
}

type CatalogRead = {
  /** False when the products request failed or the body was not a product list. */
  ok: boolean;
  products: Product[];
  /** Visible products returned by the products API, before bundled extras. */
  apiProductCount: number;
};

/** Shared list loader — same API + cache policy as `loadProduct` (PDP). */
export async function loadProducts(params?: {
  category?: string;
  search?: string;
  country?: string;
}): Promise<Product[]> {
  return (await readStorefrontCatalog(params)).products;
}

/**
 * Same read as `loadProducts`, with failure kept distinct from an empty list.
 * Callers that still want the previous array should use `loadProducts`.
 */
const COMPONENT_SLUG_CHUNK = 100;
const HOME_ROW_LIMIT = 8;

/**
 * True when a Gift Baskets Overseas catalog download can change the first homepage cards.
 * Eight products from earlier vendors already fill the row, so the partner list is not read.
 * A missing vendor registry matches the existing rule that drops partner extras.
 */
export function homeRowNeedsGbo(
  products: readonly Product[],
  vendors: readonly VendorDisplaySource[],
  limit = HOME_ROW_LIMIT
): boolean {
  if (!isGboStorefrontEnabled()) return false;
  if (vendors.length === 0) return false;
  const listed = vendors.find((vendor) => vendor.vendorSlug === VENDOR_GBO);
  if (listed?.shoppingAvailable === false) return false;
  const fallback = defaultCatalogVendor(VENDOR_GBO);
  const gbo: VendorDisplaySource = listed ?? {
    vendorSlug: VENDOR_GBO,
    vendorName: fallback.vendorName,
    displayOrder: fallback.displayOrder,
    shoppingAvailable: true,
  };
  const registry = new Map(vendors.map((vendor) => [vendor.vendorSlug, vendor]));
  if (!registry.has(VENDOR_GBO)) registry.set(VENDOR_GBO, gbo);
  let ahead = 0;
  for (const product of products) {
    const vendor = productVendorDisplay(product, registry);
    if (compareVendorDisplay(vendor, gbo) < 0) {
      ahead += 1;
      if (ahead >= limit) return false;
    }
  }
  return true;
}

export async function loadStorefrontCatalog(params?: {
  category?: string;
  search?: string;
  country?: string;
  /** When set, the products API reads these slugs instead of the uncategorized catalog. */
  slugs?: readonly string[];
}): Promise<{ ok: true; products: Product[] } | { ok: false }> {
  try {
    const slugs = params?.slugs;
    if (slugs && slugs.length > COMPONENT_SLUG_CHUNK) {
      const products: Product[] = [];
      for (let index = 0; index < slugs.length; index += COMPONENT_SLUG_CHUNK) {
        const loaded = await loadStorefrontCatalog({
          ...params,
          slugs: slugs.slice(index, index + COMPONENT_SLUG_CHUNK),
        });
        if (!loaded.ok) return { ok: false };
        products.push(...loaded.products);
      }
      return { ok: true, products };
    }
    const loaded = await readStorefrontCatalog({ ...params, listingView: "card" });
    if (!loaded.ok) return { ok: false };
    return { ok: true, products: loaded.products };
  } catch {
    return { ok: false };
  }
}

/**
 * Homepage category row. A successful empty API list is not filled from bundled JSON.
 * Birthday, Anniversary, Christmas, New Year, Valentine's, and Hampers use matching
 * flowers, bouquets, and cakes when that row is empty.
 * A failed request returns an error and no products.
 */
export async function loadHomeCategoryProducts(
  categorySlug: string,
  country?: string
): Promise<CatalogView> {
  return loadMenuCategory(categorySlug, country, presentHomeCategoryRow, { homepageRow: true });
}

const HOMEPAGE_SECTION_SLUGS = ["flowers", "flower-bouquets", "cakes", "gift-hampers"] as const;

type HomepageSectionBody = {
  ok?: boolean;
  products?: Product[];
  listingGroups?: ListingVendorGroup[];
  listingVendors?: VendorDisplaySource[];
};

type HomepageSectionDraft = {
  view: CatalogView;
  products: Product[];
  groups?: ListingVendorGroup[];
  vendors: VendorDisplaySource[];
  needsPartner: boolean;
};

function presentHomepageSection(
  products: Product[],
  groups: ListingVendorGroup[] | undefined,
  extras: Product[],
  vendors: VendorDisplaySource[],
  apiProductCount: number,
  country: string
): CatalogView {
  const arranged = arrangeStorefrontProducts(products, groups, extras, vendors);
  const visible = dedupeStorefrontProducts(
    filterLiveForCountry(arranged, catalogCountry(country)).filter(isStorefrontVisible)
  );
  return presentHomeCategoryRow({ ok: true, apiProductCount, products: visible });
}

/**
 * One products request for every homepage row. Gift hampers reuses the flower,
 * bouquet, and cake partitions already read for their own rows.
 * Partner catalogs are not downloaded here, so a section that does not need
 * Gift Baskets Overseas can render while another section is still waiting.
 */
const loadHomepageDrafts = cache(async (
  country: string
): Promise<Record<string, HomepageSectionDraft> | null> => {
  try {
    const postalCode = await getStorefrontDeliveryPostal();
    const query = new URLSearchParams({ country: catalogCountry(country) });
    if (postalCode) query.set("postalCode", postalCode);
    const data = await api<{ sections?: Record<string, HomepageSectionBody> }>(
      `/products/homepage-rows?${query.toString()}`,
      { revalidate: false }
    );
    const sections = data.sections ?? {};
    const drafts: Record<string, HomepageSectionDraft> = {};
    for (const slug of HOMEPAGE_SECTION_SLUGS) {
      const body = sections[slug];
      if (!body || body.ok === false || !Array.isArray(body.products)) {
        drafts[slug] = { view: { state: "error", products: [] }, products: [], vendors: [], needsPartner: false };
        continue;
      }
      const vendors = body.listingVendors ?? [];
      if (vendors.length) rememberStorefrontShoppingVendors(shoppingRecords(vendors));
      const needsPartner = homeRowNeedsGbo(body.products, vendors);
      drafts[slug] = {
        view: needsPartner
          ? { state: "empty", products: [] }
          : presentHomepageSection(body.products, body.listingGroups, [], vendors, body.products.length, country),
        products: body.products,
        groups: body.listingGroups,
        vendors,
        needsPartner,
      };
    }
    return drafts;
  } catch {
    return null;
  }
});

/** Homepage row from the shared request, with the partner catalog only when it can change the cards. */
export async function loadHomepageSections(
  country: string,
  slug: string
): Promise<CatalogView | null> {
  const drafts = await loadHomepageDrafts(country);
  const draft = drafts?.[slug];
  if (!drafts) return null;
  if (!draft || draft.view.state === "error") return draft?.view ?? { state: "error", products: [] };
  if (!draft.needsPartner) return draft.view;
  const partner = await loadGboStorefrontProducts(country).catch(() => [] as Product[]);
  const seen = new Set(draft.products.map((product) => product.slug));
  const extras = withoutDisabledVendors(
    partner.filter((product) => productInStorefrontCategory(product, slug)),
    catalogCountry(country),
    draft.vendors
  ).filter((product) => !seen.has(product.slug));
  return presentHomepageSection(
    draft.products,
    draft.groups,
    extras,
    draft.vendors,
    draft.products.length,
    country
  );
}

/** Category page. A successful empty API list is not filled from bundled JSON. */
export async function loadCategoryPageProducts(
  categorySlug: string,
  country?: string
): Promise<CatalogView> {
  return loadMenuCategory(categorySlug, country, presentCategoryPage);
}

const MENU_FILL_SOURCES = ["flowers", "flower-bouquets", "cakes"] as const;

/**
 * Birthday, Anniversary, Christmas, New Year, Valentine's, and Hampers have no
 * products of their own. When that list is empty, show matching flowers, bouquets, and cakes.
 */
async function loadMenuCategory(
  categorySlug: string,
  country: string | undefined,
  present: typeof presentHomeCategoryRow,
  options?: { homepageRow?: boolean }
): Promise<CatalogView> {
  const direct = await loadVisibleCategory(categorySlug, country, present, options);
  if (!isMenuCategoryFillSlug(categorySlug)) return direct;
  if (direct.state === "products" && direct.products.length > 0) return direct;

  const sources = await Promise.all(
    MENU_FILL_SOURCES.map((slug) =>
      loadVisibleCategory(slug, country, present, { homepageRow: true })
    )
  );
  if (direct.state === "error" && sources.every((view) => view.state === "error")) {
    return { state: "error", products: [] };
  }
  const products = dedupeStorefrontProducts(
    sources
      .flatMap((view) => (view.state === "products" ? view.products : []))
      .filter((product) => productFitsMenuCategory(product, categorySlug))
  );
  return present({ ok: true, apiProductCount: products.length, products });
}

async function loadVisibleCategory(
  categorySlug: string,
  country: string | undefined,
  present: typeof presentHomeCategoryRow,
  options?: { homepageRow?: boolean }
): Promise<CatalogView> {
  try {
    const loaded = await readStorefrontCatalog({
      category: categorySlug,
      country,
      listingView: "card",
      homepageRow: options?.homepageRow,
    });
    const visible = dedupeStorefrontProducts(loaded.products.filter(isStorefrontVisible));
    return present(
      loaded.ok
        ? { ok: true, apiProductCount: loaded.apiProductCount, products: visible }
        : { ok: false }
    );
  } catch {
    return { state: "error", products: [] };
  }
}

async function readStorefrontCatalog(params?: {
  category?: string;
  search?: string;
  country?: string;
  slugs?: readonly string[];
  /** Shop, search, category, and homepage rows. Other loaders keep the full list body. */
  listingView?: "card";
  /**
   * Homepage rows only. The products API then reads that category partition
   * and skips other partitions and bundled-catalog writes. Category pages omit it.
   */
  homepageRow?: boolean;
  /** Related rail. The products API keeps vendor order and stops after this many matches. */
  relatedLimit?: number;
  relatedExclude?: string;
}): Promise<CatalogRead> {
  if (params?.category && storefrontSkipsRakhiCategory(params.category)) {
    return { ok: true, products: [], apiProductCount: 0 };
  }

  const requested = params?.country ?? (await getStorefrontDeliveryCountry());
  if (!requested) return { ok: true, products: [], apiProductCount: 0 };
  const country = catalogCountry(requested);
  const postalCode = await getStorefrontDeliveryPostal();
  const qs = catalogQuery({
    category: params?.slugs ? undefined : params?.category,
    search: params?.slugs ? undefined : params?.search,
    country: requested,
    postalCode,
    slugs: params?.slugs,
  });

  const catalog = { failed: false };
  const productsRequest = api<{
    products: Product[];
    listingGroups?: ListingVendorGroup[];
    listingVendors?: VendorDisplaySource[];
  }>(`/products${qs}`, {
    revalidate: false,
    headers: {
      "x-blossompot-listing-groups": "1",
      ...(params?.listingView === "card" ? { "x-blossompot-listing-view": "card" } : {}),
      ...(params?.homepageRow ? { "x-blossompot-home-row": "1" } : {}),
      ...(params?.homepageRow && !params?.relatedLimit
        ? { "x-blossompot-home-limit": String(HOME_ROW_LIMIT) }
        : {}),
      ...(params?.relatedLimit ? { "x-blossompot-related-limit": String(params.relatedLimit) } : {}),
      ...(params?.relatedExclude ? { "x-blossompot-related-exclude": params.relatedExclude } : {}),
    },
  })
    .then((data) => {
      if (!data || !Array.isArray(data.products)) {
        catalog.failed = true;
        return null;
      }
      const aligned = filterAlignedListingGroups(data.products, data.listingGroups, isStorefrontVisible);
      return {
        products: rememberProducts(aligned.products),
        listingGroups: aligned.groups,
        listingVendors: data.listingVendors ?? [],
      };
    })
    .catch(() => {
      catalog.failed = true;
      return null;
    });

  const homepageRow = Boolean(params?.homepageRow && !params?.relatedLimit);
  const [dbResult, gboResult] = homepageRow
    ? await (async () => {
        const local = await productsRequest;
        const needsPartner =
          local != null &&
          homeRowNeedsGbo(local.products, local.listingVendors, HOME_ROW_LIMIT);
        const partner = needsPartner
          ? await loadGboStorefrontProducts(country).catch(() => [] as Product[])
          : [];
        return [local, partner] as const;
      })()
    : await Promise.all([
        productsRequest,
        loadGboStorefrontProducts(country).catch(() => [] as Product[]),
      ]);

  let extra = gboResult;
  if (params?.slugs) {
    const wanted = new Set(params.slugs);
    extra = gboResult.filter((product) => wanted.has(product.slug));
  } else if (params?.category) {
    extra = gboResult.filter((product) => productInStorefrontCategory(product, params.category as string));
  }
  if (!params?.slugs && params?.search) {
    extra = extra.filter((product) => productMatchesSearchQuery(product, params.search as string));
  }

  const apiProducts = dbResult?.products ?? [];
  const seen = new Set(apiProducts.map((product) => product.slug));
  const listingVendors = dbResult?.listingVendors ?? [];
  if (listingVendors.length) rememberStorefrontShoppingVendors(shoppingRecords(listingVendors));
  // Bundled JSON is not merged here. It does not apply the products API's inventory,
  // live vendor registry, or location-deliverability checks.
  const visibleGbo = dbResult ? withoutDisabledVendors(extra, country, listingVendors) : [];
  const extras = visibleGbo.filter((product) => {
    if (seen.has(product.slug)) return false;
    seen.add(product.slug);
    return true;
  });
  const vendors = dbResult?.listingVendors ?? [];
  const arranged = arrangeStorefrontProducts(apiProducts, dbResult?.listingGroups, extras, vendors);
  return {
    ok: !catalog.failed,
    apiProductCount: apiProducts.length,
    products: annotateStorefrontListing(filterLiveForCountry(arranged, country), vendors),
  };
}

export { toListingCardProducts };

/** Category grids from the live products API. Bundled JSON is not a fallback catalog. */
export async function loadProductsByCategory(
  categorySlug: string,
  country?: string,
  listingView?: "card",
  options?: { homepageRow?: boolean; relatedLimit?: number; relatedExclude?: string }
): Promise<Product[]> {
  let products: Product[] = [];
  try {
    products = (
      await readStorefrontCatalog({
        category: categorySlug,
        country,
        ...(listingView ? { listingView } : {}),
        ...(options?.homepageRow ? { homepageRow: true } : {}),
        ...(options?.relatedLimit ? { relatedLimit: options.relatedLimit } : {}),
        ...(options?.relatedExclude ? { relatedExclude: options.relatedExclude } : {}),
      })
    ).products;
  } catch {
    products = [];
  }
  return dedupeStorefrontProducts(products.filter(isStorefrontVisible));
}

export async function loadFeaturedProducts(limit = 10): Promise<Product[]> {
  const products = await loadProducts();
  return products.slice(0, limit);
}

export async function loadRelatedProducts(
  categorySlug: string,
  excludeSlug: string,
  country?: string
): Promise<Product[]> {
  const products = await loadProductsByCategory(categorySlug, country, "card", {
    homepageRow: true,
    relatedLimit: 5,
    relatedExclude: excludeSlug,
  });
  return products.filter((p) => p.slug !== excludeSlug).slice(0, 5);
}

/** Listings are on-demand from the live products API — do not prerender JSON seed SKUs. */
export function getStaticProductSlugs(): string[] {
  return [];
}

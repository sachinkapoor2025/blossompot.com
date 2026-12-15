import { PutCommand, GetCommand, QueryCommand, DeleteCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import {
  createProductSchema,
  updateProductSchema,
  bulkProductRowSchema,
  productKeys,
  categoryKeys,
  marketplaceVendorKeys,
  vendorCoverageKeys,
  DEFAULT_PRODUCT_INVENTORY,
  withCompetitiveStorefrontPricing,
  stripVendorPrivateFields,
  productAllowsAddons,
  isRakhiSetSizeCategory,
  productMatchesRakhiSetCategory,
  resolveProductImagesForUpsert,
  isProductStorefrontVisible,
  isSampleCatalogProduct,
  productInStorefrontCategory,
  productFitsMenuCategory,
  isMenuCategoryFillSlug,
  productVisibleForDeliveryCountry,
  dedupeStorefrontProducts,
  isRakhiRelatedProduct,
  shouldHideFlowerCakeComboFromCategory,
  coalesceProductImages,
  isGboHiddenFromStorefront,
  NO_ENABLED_SHOPPING_COUNTRIES_MESSAGE,
  productAllowedForNewShopping,
  productForShoppingDecision,
  fulfillmentVendorSlug,
  assignProductCategories,
  catalogVendorShoppingStatus,
  listingGroupsForProducts,
  orderProductsByVendor,
  sortVendorsForDisplay,
  VENDOR_GBO,
  type Product,
} from "@blossompot/shared";
import { decideNewShopping, loadCatalogVendorRegistry } from "../lib/catalog-vendor-store";
import { docClient, PRODUCTS_TABLE, CONFIG_TABLE, now, slugify } from "../lib/db";
import { deleteCatalogProduct, insertCatalogProduct, isTransactionConflict, replaceCatalogProduct, SKU_TAKEN_MESSAGE } from "../lib/catalog-sku-write";
import { ok, created, badRequest, notFound, forbidden, json } from "../lib/response";
import { batchGetItems } from "../lib/batch-get";
import { singleFlight } from "../lib/single-flight";
import { evaluateProductsForLocation, parseLocationQuery, resolveShoppingLocation } from "./serviceability";
import { getAuth, requireAdmin } from "../lib/auth";
import { withResolvedProductImages, resolveProductImageUrl } from "../lib/images";
import { syncInventoryAlertState } from "../lib/inventory";
import { ensureProductInDb } from "../lib/ensure-product";
import {
  storedListingCommerceBySlug,
  storedPublishedBySlug,
  type StoredListingCommerce,
} from "../lib/product-publication";
import { getBundledUsarakhiProduct, listBundledCatalogProducts, persistMissingBundledCatalogProducts } from "../lib/blossompot-catalog";
import { getBundledOrangeCountyProduct } from "../lib/orange-county-catalog";

function decodeProductPathSlug(raw: string): string {
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

function mergeBundledCatalogProducts(items: Product[], category?: string): Product[] {
  const bundledBySlug = new Map(listBundledCatalogProducts().map((row) => [row.slug, row]));
  const bySlug = new Map(
    items.map((product) => {
      const bundled = bundledBySlug.get(product.slug);
      const images = coalesceProductImages(product.images, bundled?.images);
      const tfUsa = (product.tags ?? bundled?.tags ?? []).includes("tf-usa");
      const next: Product = {
        ...product,
        images,
        ...(tfUsa && bundled?.price != null ? { price: bundled.price } : {}),
        ...(tfUsa && bundled && "deliveryFee" in bundled ? { deliveryFee: bundled.deliveryFee } : {}),
        ...(tfUsa ? { couponExcluded: false } : {}),
      };
      return [product.slug, next] as const;
    })
  );
  const stamp = "2026-09-23T00:00:00.000Z";
  for (const bundled of listBundledCatalogProducts()) {
    if (bySlug.has(bundled.slug)) continue;
    if (category && !productInStorefrontCategory(bundled, category)) continue;
    bySlug.set(bundled.slug, {
      ...bundled,
      currency: bundled.currency ?? "USD",
      inventory: bundled.inventory ?? DEFAULT_PRODUCT_INVENTORY,
      tags: bundled.tags ?? [],
      images: bundled.images ?? [],
      published: bundled.published !== false,
      createdAt: stamp,
      updatedAt: stamp,
    } as Product);
  }
  return [...bySlug.values()];
}

const COMPONENT_SLUG_LOOKUP_LIMIT = 100;

function parseComponentSlugLookup(raw: string | undefined): string[] | null {
  if (raw == null) return null;
  const slugs: string[] = [];
  const seen = new Set<string>();
  for (const part of raw.split(",")) {
    let slug = part.trim();
    try {
      slug = decodeURIComponent(slug).trim();
    } catch {
      slug = part.trim();
    }
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    slugs.push(slug);
  }
  return slugs;
}

/** Point reads for combo components and cross-listed products. Same PK/SK as product detail. */
async function getProductsBySlugs(slugs: readonly string[]): Promise<Product[]> {
  if (slugs.length === 0) return [];
  const rows = await batchGetItems(slugs.map((slug) => ({ PK: productKeys.pk(slug), SK: productKeys.sk() })));
  const byPk = new Map(rows.map((row) => [String(row.PK), row as Product]));
  const items: Product[] = [];
  for (const slug of slugs) {
    const item = byPk.get(productKeys.pk(slug));
    if (item) items.push(item);
  }
  return overlayRequestedBundledProducts(items, slugs);
}

function bundledCatalogRow(slug: string) {
  const bundled = getBundledUsarakhiProduct(slug);
  if (!bundled || bundled.published === false || isSampleCatalogProduct(bundled)) return undefined;
  return bundled;
}

/** Same bundled price and image overlay as the full catalog list, limited to the requested slugs. */
function overlayRequestedBundledProducts(items: Product[], slugs: readonly string[]): Product[] {
  const wanted = new Set(slugs);
  const bySlug = new Map<string, Product>();
  for (const product of items) {
    if (!wanted.has(product.slug)) continue;
    const bundled = bundledCatalogRow(product.slug);
    const images = coalesceProductImages(product.images, bundled?.images);
    const tfUsa = (product.tags ?? bundled?.tags ?? []).includes("tf-usa");
    bySlug.set(product.slug, {
      ...product,
      images,
      ...(tfUsa && bundled?.price != null ? { price: bundled.price } : {}),
      ...(tfUsa && bundled && "deliveryFee" in bundled ? { deliveryFee: bundled.deliveryFee } : {}),
      ...(tfUsa ? { couponExcluded: false } : {}),
    });
  }
  const stamp = "2026-09-23T00:00:00.000Z";
  for (const slug of wanted) {
    if (bySlug.has(slug)) continue;
    const bundled = bundledCatalogRow(slug);
    if (!bundled) continue;
    bySlug.set(slug, {
      ...bundled,
      currency: bundled.currency ?? "USD",
      inventory: bundled.inventory ?? DEFAULT_PRODUCT_INVENTORY,
      tags: bundled.tags ?? [],
      images: bundled.images ?? [],
      published: bundled.published !== false,
      createdAt: stamp,
      updatedAt: stamp,
    } as Product);
  }
  return [...bySlug.values()];
}

const BUNDLED_CATALOG_PERSIST_BATCH = 25;

async function persistAndMergeBundledCatalog(items: Product[], category?: string): Promise<Product[]> {
  const merged = dedupeStorefrontProducts(mergeBundledCatalogProducts(items, category));
  try {
    const alreadyStored = new Set(items.map((product) => product.slug));
    if (category) {
      await persistBundledProductsForCategory(alreadyStored, category);
      return merged;
    }
    const registry = await loadCatalogVendorRegistry();
    for (const bundled of listBundledCatalogProducts()) {
      if (alreadyStored.has(bundled.slug)) continue;
      const decision = productAllowedForNewShopping(productForShoppingDecision(bundled), "US", registry);
      if (decision.reason === "vendor_disabled" || decision.reason === "gbo_storefront_disabled") {
        alreadyStored.add(bundled.slug);
      }
    }
    const persisted = await persistMissingBundledCatalogProducts(
      alreadyStored,
      BUNDLED_CATALOG_PERSIST_BATCH
    );
    if (persisted.length > 0) {
      // Clear derived caches, but keep this merged order in the list cache.
      // Reloading via GSI after a backfill reorders vs merge-append and breaks
      // plain/card listing parity within the same warm instance.
      productGetCache.clear();
      categoryProductCache.clear();
      categoryMembershipCache.clear();
      categorySlugCache = null;
      productListCache = { at: Date.now(), items: merged };
    }
  } catch (err) {
    console.error("persistMissingBundledCatalogProducts failed", err);
  }
  return merged;
}

/**
 * Category pages only backfill bundled rows that belong on the requested category
 * and are absent from the table. A gift listed under another partition is not inserted
 * again. The response still comes from `mergeBundledCatalogProducts`.
 */
async function persistBundledProductsForCategory(alreadyStored: Set<string>, category: string): Promise<void> {
  const pending = listBundledCatalogProducts().filter(
    (bundled) => !alreadyStored.has(bundled.slug) && productInStorefrontCategory(bundled, category)
  );
  if (pending.length === 0) return;

  const registry = await loadCatalogVendorRegistry();
  for (const bundled of pending) {
    const decision = productAllowedForNewShopping(productForShoppingDecision(bundled), "US", registry);
    if (decision.reason === "vendor_disabled" || decision.reason === "gbo_storefront_disabled") {
      alreadyStored.add(bundled.slug);
    }
  }
  const probe = pending
    .filter((bundled) => !alreadyStored.has(bundled.slug))
    .slice(0, BUNDLED_CATALOG_PERSIST_BATCH);
  const found = new Set<string>();
  await Promise.all(
    probe.map(async (bundled) => {
      const result = await docClient.send(
        new GetCommand({
          TableName: PRODUCTS_TABLE,
          Key: { PK: productKeys.pk(bundled.slug), SK: productKeys.sk() },
          ProjectionExpression: "slug",
        })
      );
      if (result.Item) found.add(bundled.slug);
    })
  );
  const absent = probe.filter((bundled) => !found.has(bundled.slug));
  if (absent.length === 0) return;
  const absentSlugs = new Set(absent.map((bundled) => bundled.slug));
  for (const bundled of listBundledCatalogProducts()) {
    if (!absentSlugs.has(bundled.slug)) alreadyStored.add(bundled.slug);
  }
  await persistMissingBundledCatalogProducts(alreadyStored, absent.length);
}

function vendorHiddenFromStorefront(decision: { available: boolean; reason?: string }): boolean {
  return !decision.available && (decision.reason === "vendor_disabled" || decision.reason === "gbo_storefront_disabled");
}

/** Same rank signal listing cards keep for `dedupeStorefrontProducts` (length > 80). */
const LISTING_DESCRIPTION_STUB = "x".repeat(81);

const LISTING_CARD_OMIT = new Set([
  "seoTitle",
  "seoDescription",
  "shippingNote",
  "shippingOptions",
  "shortDescription",
  "variants",
  "imageAssets",
  "PK",
  "SK",
  "GSI1PK",
  "GSI1SK",
]);

function wantsListingCardView(event: APIGatewayProxyEventV2): boolean {
  const headers = event.headers ?? {};
  const value = headers["x-blossompot-listing-view"] ?? headers["X-Blossompot-Listing-View"];
  return value?.trim().toLowerCase() === "card";
}

/**
 * Homepage rows only. Sent by `loadHomeCategoryProducts`.
 * Category pages, search, sitemap, and product detail omit this header and keep
 * the full partition merge plus bundled-catalog writes.
 * A homepage row reads the requested primary partition, refreshes price and stock,
 * then applies the same country, vendor, publication, and serviceability rules.
 * Birthday, Anniversary, Christmas, New Year, Valentine's, and Hampers also read
 * the flower, bouquet, and cake partitions so those menus are not empty.
 * It does not write catalog rows.
 * `x-blossompot-related-limit` stops that row after the same filters once enough products pass.
 */
function wantsHomepageCategoryRow(event: APIGatewayProxyEventV2): boolean {
  const headers = event.headers ?? {};
  const value = headers["x-blossompot-home-row"] ?? headers["X-Blossompot-Home-Row"];
  return value?.trim() === "1";
}

/**
 * Storefront list projection. Rakhi text is removed first, while description and seoTitle
 * are still present. A long description then becomes the 81-character dedupe stub.
 */
export function toListingCardProduct<T extends { description?: string }>(product: T): T {
  const description =
    (product.description ?? "").length > 80 ? LISTING_DESCRIPTION_STUB : product.description;
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(product)) {
    if (LISTING_CARD_OMIT.has(key)) continue;
    next[key] = value;
  }
  if (description !== undefined) next.description = description;
  return next as T;
}

function forStorefront(product: Product): Product {
  const vendorSlug = fulfillmentVendorSlug(product).trim().toLowerCase();
  const allowsAddons = productAllowsAddons(product);
  const stripped = stripVendorPrivateFields(
    withCompetitiveStorefrontPricing(withResolvedProductImages(product))
  );
  const { sourceUrl: _sourceUrl, importBatchId: _importBatchId, ...publicProduct } = stripped;
  const international = vendorSlug === VENDOR_GBO || product.internationalDelivery === true;
  return {
    ...publicProduct,
    vendorSlug,
    allowsAddons,
    ...(international
      ? {
          internationalDelivery: true,
          fulfilledByName: product.fulfilledByName || "International delivery partner",
        }
      : {}),
  } as Product;
}

function isKidsComboProduct(product: Product): boolean {
  if (product.categorySlug !== "kids-rakhi") return false;

  const text = [product.name, product.description, ...(product.tags ?? [])]
    .join(" ")
    .toLowerCase();

  return [
    "combo",
    "chocolate",
    "chocolates",
    "hershey",
    "lindor",
    "lindt",
    "kitkat",
    "dairy milk",
    "snicker",
    "milky way",
  ].some((term) => text.includes(term));
}

/**
 * Warm-instance caches. Keep short so admin price/stock edits show up without
 * a second consistent GetItem pass over every listed slug (that pattern burned
 * most of the DynamoDB bill on blossompot-products-prod).
 */
const PRODUCT_LIST_CACHE_TTL_MS = 60_000; // 1 minute
const PRODUCT_GET_CACHE_TTL_MS = 60_000; // 1 minute
/** A partition read in this request already has live price and stock. */
const LISTING_BODY_FRESH_MS = 2_000;
/** Cross-list membership checks stay bounded so a large category set cannot stampede. */
const MEMBERSHIP_QUERY_CONCURRENCY = 8;
let productListCache: { at: number; items: Product[] } | null = null;
const categoryProductCache = new Map<string, { at: number; items: Product[] }>();
const categoryMembershipCache = new Map<string, { at: number; rows: CategoryMembership[] }>();
const productGetCache = new Map<string, { at: number; product: Product }>();
const categoryProductFlights = new Map<
  string,
  Promise<{ items: Product[]; fromMemoryCache: boolean; cacheHit: boolean }>
>();
const categoryMembershipFlights = new Map<string, Promise<CategoryMembership[]>>();

type CategoryMembership = {
  slug: string;
  categorySlug?: string;
  additionalCategorySlugs?: string[];
};

/**
 * Primary-category partitions already stored on GSI1.
 * Unioned with live category rows so an extra slug is found without a table scan.
 */
const CATEGORY_PARTITIONS = [
  "flowers",
  "flower-bouquets",
  "cakes",
  "birthday-gifts",
  "anniversary-gifts",
  "christmas",
  "new-year",
  "valentines-day-gifts",
  "mothers-day-gifts",
  "wedding-gifts",
  "gift-hampers",
  "personalized-gifts",
  "plants",
  "celebration-gifts",
  "same-day-gifts",
  "rakhi-hampers",
] as const;

let categorySlugCache: { at: number; slugs: string[] } | null = null;

async function queryStoredCategorySlugs(): Promise<string[]> {
  const slugs: string[] = [];
  let ExclusiveStartKey: Record<string, unknown> | undefined;
  do {
    const result = await docClient.send(
      new QueryCommand({
        TableName: PRODUCTS_TABLE,
        IndexName: "GSI1",
        KeyConditionExpression: "GSI1PK = :pk",
        ExpressionAttributeValues: { ":pk": categoryKeys.gsi1pk() },
        ProjectionExpression: "slug",
        ExclusiveStartKey,
      })
    );
    for (const item of result.Items ?? []) {
      const slug = (item as { slug?: unknown }).slug;
      if (typeof slug === "string" && slug.trim()) slugs.push(slug.trim());
    }
    ExclusiveStartKey = result.LastEvaluatedKey as Record<string, unknown> | undefined;
  } while (ExclusiveStartKey);
  return slugs;
}

async function categoryPartitions(): Promise<string[]> {
  const nowMs = Date.now();
  let stored = categorySlugCache?.slugs ?? [];
  if (!categorySlugCache || nowMs - categorySlugCache.at >= PRODUCT_LIST_CACHE_TTL_MS) {
    stored = await queryStoredCategorySlugs();
    categorySlugCache = { at: nowMs, slugs: stored };
  }
  return [...new Set<string>([...CATEGORY_PARTITIONS, ...stored])];
}

function readCachedCategory(
  categorySlug: string,
  nowMs: number
): { items: Product[]; fromMemoryCache: boolean; cacheHit: boolean } | null {
  const hit = categoryProductCache.get(categorySlug);
  if (!hit || nowMs - hit.at >= PRODUCT_LIST_CACHE_TTL_MS) return null;
  // Homepage rows skip a second commerce read for a couple of seconds.
  // Category pages still refresh, so an unpublish is not shown from that body.
  const freshlyRead = nowMs - hit.at < LISTING_BODY_FRESH_MS;
  return { items: hit.items, fromMemoryCache: !freshlyRead, cacheHit: true };
}

async function loadCategoryPartition(
  categorySlug: string,
  nowMs: number
): Promise<{ items: Product[]; fromMemoryCache: boolean; cacheHit: boolean }> {
  const items: Product[] = [];
  let ExclusiveStartKey: Record<string, unknown> | undefined;
  do {
    const result = await docClient.send(
      new QueryCommand({
        TableName: PRODUCTS_TABLE,
        IndexName: "GSI1",
        KeyConditionExpression: "GSI1PK = :pk",
        // No ProjectionExpression. Menu fill reads the description, and a limit
        // before publication, vendor, and country filters would change later pages.
        ExpressionAttributeValues: { ":pk": productKeys.gsi1pk(categorySlug) },
        ExclusiveStartKey,
      })
    );
    if (result.Items?.length) items.push(...(result.Items as Product[]));
    ExclusiveStartKey = result.LastEvaluatedKey as Record<string, unknown> | undefined;
  } while (ExclusiveStartKey);

  categoryProductCache.set(categorySlug, { at: nowMs, items });
  return { items, fromMemoryCache: false, cacheHit: false };
}

async function queryProductsByCategory(
  categorySlug: string
): Promise<{ items: Product[]; fromMemoryCache: boolean; cacheHit: boolean }> {
  const nowMs = Date.now();
  const cached = readCachedCategory(categorySlug, nowMs);
  if (cached) return cached;
  return singleFlight(categoryProductFlights, categorySlug, () => loadCategoryPartition(categorySlug, nowMs));
}

function membershipFromItem(item: {
  slug?: string;
  categorySlug?: string;
  additionalCategorySlugs?: string[] | null;
}): CategoryMembership | null {
  if (!item.slug) return null;
  return {
    slug: item.slug,
    ...(item.categorySlug ? { categorySlug: item.categorySlug } : {}),
    ...(item.additionalCategorySlugs?.length
      ? { additionalCategorySlugs: item.additionalCategorySlugs }
      : {}),
  };
}

function membershipFromFullCache(categorySlug: string, nowMs: number): CategoryMembership[] | null {
  const full = categoryProductCache.get(categorySlug);
  if (!full || nowMs - full.at >= PRODUCT_LIST_CACHE_TTL_MS) return null;
  return full.items.flatMap((product) => {
    const row = membershipFromItem(product);
    return row ? [row] : [];
  });
}

/**
 * Other category partitions are read for cross-listed slugs only.
 * The primary partition stays a full product query. Matches are loaded with BatchGetItem.
 */
async function loadCategoryMembership(categorySlug: string, nowMs: number): Promise<CategoryMembership[]> {
  const rows: CategoryMembership[] = [];
  let ExclusiveStartKey: Record<string, unknown> | undefined;
  do {
    const result = await docClient.send(
      new QueryCommand({
        TableName: PRODUCTS_TABLE,
        IndexName: "GSI1",
        KeyConditionExpression: "GSI1PK = :pk",
        ExpressionAttributeValues: { ":pk": productKeys.gsi1pk(categorySlug) },
        ProjectionExpression: "slug, categorySlug, additionalCategorySlugs",
        ExclusiveStartKey,
      })
    );
    for (const item of result.Items ?? []) {
      const row = membershipFromItem(item as CategoryMembership);
      if (row) rows.push(row);
    }
    ExclusiveStartKey = result.LastEvaluatedKey as Record<string, unknown> | undefined;
  } while (ExclusiveStartKey);

  categoryMembershipCache.set(categorySlug, { at: nowMs, rows });
  return rows;
}

async function queryCategoryMembership(categorySlug: string): Promise<CategoryMembership[]> {
  const nowMs = Date.now();
  const fromFull = membershipFromFullCache(categorySlug, nowMs);
  if (fromFull) return fromFull;
  const pendingProducts = categoryProductFlights.get(categorySlug);
  if (pendingProducts) {
    await pendingProducts;
    const filled = membershipFromFullCache(categorySlug, Date.now());
    if (filled) return filled;
  }
  const hit = categoryMembershipCache.get(categorySlug);
  if (hit && nowMs - hit.at < PRODUCT_LIST_CACHE_TTL_MS) return hit.rows;
  return singleFlight(categoryMembershipFlights, categorySlug, () => loadCategoryMembership(categorySlug, nowMs));
}

const STOCKED_MENU_SOURCES = ["flowers", "flower-bouquets", "cakes"] as const;

/**
 * Empty menu categories reuse relevant flowers, bouquets, and cakes.
 * Primary category stays on the product. This only changes the category listing.
 */
async function withRelevantMenuProducts(
  category: string,
  items: Product[]
): Promise<{ items: Product[]; fromMemoryCache: boolean; cacheHit: boolean }> {
  if (!isMenuCategoryFillSlug(category)) return { items, fromMemoryCache: false, cacheHit: false };
  const bySlug = new Map(items.map((product) => [product.slug, product]));
  const sources = await Promise.all(STOCKED_MENU_SOURCES.map((slug) => queryProductsByCategory(slug)));
  let fromMemoryCache = false;
  let cacheHit = false;
  for (const source of sources) {
    if (source.fromMemoryCache) fromMemoryCache = true;
    if (source.cacheHit) cacheHit = true;
    for (const product of source.items) {
      if (!product.slug || bySlug.has(product.slug)) continue;
      if (!productFitsMenuCategory(product, category)) continue;
      bySlug.set(product.slug, product);
    }
  }
  return { items: [...bySlug.values()], fromMemoryCache, cacheHit };
}

async function mapPool<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await fn(items[index]!);
    }
  });
  await Promise.all(workers);
  return results;
}

function cachedCategoryProduct(
  slug: string,
  nowMs: number
): { product: Product; fromMemoryCache: boolean } | undefined {
  for (const entry of categoryProductCache.values()) {
    if (nowMs - entry.at >= PRODUCT_LIST_CACHE_TTL_MS) continue;
    const product = entry.items.find((item) => item.slug === slug);
    if (!product) continue;
    return { product, fromMemoryCache: nowMs - entry.at >= LISTING_BODY_FRESH_MS };
  }
  return undefined;
}

async function crossListedProducts(category: string, known: Set<string>): Promise<Product[]> {
  const partitions = (await categoryPartitions()).filter((slug) => slug !== category);
  const memberships = await mapPool(partitions, MEMBERSHIP_QUERY_CONCURRENCY, (slug) =>
    queryCategoryMembership(slug)
  );
  const wanted: string[] = [];
  const seen = new Set<string>();
  for (const row of memberships.flat()) {
    if (known.has(row.slug) || seen.has(row.slug)) continue;
    if (!productInStorefrontCategory(row, category)) continue;
    seen.add(row.slug);
    wanted.push(row.slug);
  }
  if (wanted.length === 0) return [];

  const nowMs = Date.now();
  const resolved = new Map<string, Product>();
  const stale: Product[] = [];
  const missing: string[] = [];
  for (const slug of wanted) {
    const hit = cachedCategoryProduct(slug, nowMs);
    if (!hit) {
      missing.push(slug);
      continue;
    }
    const copy = { ...hit.product };
    if (hit.fromMemoryCache) stale.push(copy);
    else resolved.set(slug, copy);
  }
  const [refreshed, loaded] = await Promise.all([
    stale.length > 0 ? withFreshListingCommerce(stale, { fromMemoryCache: true }) : Promise.resolve([]),
    missing.length > 0 ? getProductsBySlugs(missing) : Promise.resolve([]),
  ]);
  for (const product of refreshed) resolved.set(product.slug, product);
  for (const product of loaded) resolved.set(product.slug, product);
  return wanted.flatMap((slug) => {
    const product = resolved.get(slug);
    return product ? [product] : [];
  });
}

/**
 * Load every PRODUCT# META via per-category GSI1 queries.
 * A table Scan with FilterExpression still bills for every item read (reviews included).
 */
async function loadAllProducts(): Promise<{ items: Product[]; fromMemoryCache: boolean }> {
  const nowMs = Date.now();
  if (productListCache && nowMs - productListCache.at < PRODUCT_LIST_CACHE_TTL_MS) {
    return { items: productListCache.items, fromMemoryCache: true };
  }

  const partitions = await categoryPartitions();
  const bySlug = new Map<string, Product>();
  let fromMemoryCache = false;
  if (partitions.length > 0) {
    const lists = await Promise.all(partitions.map((slug) => queryProductsByCategory(slug)));
    for (const list of lists) {
      if (list.fromMemoryCache) fromMemoryCache = true;
      for (const product of list.items) {
        if (product.slug) bySlug.set(product.slug, product);
      }
    }
  } else {
    // Rare empty category index — one-shot Scan fallback.
    let ExclusiveStartKey: Record<string, unknown> | undefined;
    do {
      const result = await docClient.send(
        new ScanCommand({
          TableName: PRODUCTS_TABLE,
          FilterExpression: "begins_with(PK, :prefix) AND SK = :sk",
          ExpressionAttributeValues: { ":prefix": "PRODUCT#", ":sk": "META" },
          ExclusiveStartKey,
        })
      );
      for (const item of (result.Items ?? []) as Product[]) {
        if (item.slug) bySlug.set(item.slug, item);
      }
      ExclusiveStartKey = result.LastEvaluatedKey as Record<string, unknown> | undefined;
    } while (ExclusiveStartKey);
  }

  const items = [...bySlug.values()];
  productListCache = { at: nowMs, items };
  return { items, fromMemoryCache };
}

/** Call after product create/update/delete so storefront list stays fresh. */
export function invalidateProductListCache(categorySlug?: string) {
  productListCache = null;
  productGetCache.clear();
  categorySlugCache = null;
  if (categorySlug) {
    categoryProductCache.delete(categorySlug);
    categoryMembershipCache.delete(categorySlug);
  } else {
    categoryProductCache.clear();
    categoryMembershipCache.clear();
  }
}

/**
 * Correct publication, price, and stock on a cached body without writing back into that cache.
 * A missing stored `published` flag is removed so the schema default stays eligible.
 */
function applyListingCommerce(product: Product, commerce: StoredListingCommerce): Product {
  const next: Product = { ...product };
  if (commerce.published === undefined) {
    delete (next as { published?: boolean }).published;
  } else {
    next.published = commerce.published;
  }
  if (commerce.price !== undefined) next.price = commerce.price;
  if (commerce.inventory !== undefined) next.inventory = commerce.inventory;
  return next;
}

/**
 * Only re-read commerce fields when the product body came from the warm in-memory
 * cache (possibly up to PRODUCT_LIST_CACHE_TTL_MS old). Live Query/Get results
 * already include published/price/inventory — re-GetItem-ing every slug was the
 * dominant DynamoDB cost on storefront listing traffic.
 */
async function withFreshListingCommerce(
  items: Product[],
  opts: { fromMemoryCache: boolean }
): Promise<Product[]> {
  if (items.length === 0 || !opts.fromMemoryCache) return items;
  const commerce = await storedListingCommerceBySlug(items.map((product) => product.slug));
  return items.map((product) => {
    const fresh = commerce.get(product.slug);
    return fresh ? applyListingCommerce(product, fresh) : product;
  });
}

const RELATED_READ_WINDOW = 8;

function headerValue(event: APIGatewayProxyEventV2, name: string): string | undefined {
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(event.headers ?? {})) {
    if (key.toLowerCase() === wanted && value?.trim()) return value.trim();
  }
  return undefined;
}

function readRelatedLimit(event: APIGatewayProxyEventV2): number | null {
  const raw = headerValue(event, "x-blossompot-related-limit");
  if (!raw || !/^[0-9]+$/.test(raw)) return null;
  const limit = Number(raw);
  if (!Number.isInteger(limit) || limit < 1 || limit > 12) return null;
  return limit;
}

function readRelatedExclude(event: APIGatewayProxyEventV2): string {
  const raw = headerValue(event, "x-blossompot-related-exclude") ?? "";
  return /^[a-z0-9-]{1,160}$/.test(raw) ? raw : "";
}

/** Homepage rows only. The same filters run first; this stops once that many cards remain. */
function readHomeLimit(event: APIGatewayProxyEventV2): number | null {
  const raw = headerValue(event, "x-blossompot-home-limit");
  if (!raw || !/^[0-9]+$/.test(raw)) return null;
  const limit = Number(raw);
  if (!Number.isInteger(limit) || limit < 1 || limit > 12) return null;
  return limit;
}

/**
 * Same cards `productsForHomeSection` keeps. Name-guessed menu matches stay in the
 * candidate pool until this filter, so a limit cannot drop a real card for a guessed one.
 */
function passesHomepageSection(product: Product, category: string): boolean {
  if (product.categorySlug === "rakhi-hampers" || isRakhiRelatedProduct(product)) return false;
  if (shouldHideFlowerCakeComboFromCategory(category, product)) return false;
  if (product.categorySlug === category) return true;
  return (
    isMenuCategoryFillSlug(category) && (product.additionalCategorySlugs ?? []).includes(category)
  );
}

function wantsListingGroups(event: APIGatewayProxyEventV2): boolean {
  return (
    event.headers?.["x-blossompot-listing-groups"] === "1" ||
    event.headers?.["X-Blossompot-Listing-Groups"] === "1"
  );
}

function storefrontListingVendors<T extends Parameters<typeof catalogVendorShoppingStatus>[0] & { vendorName: string; displayOrder?: number }>(
  vendorRecords: readonly T[]
): Array<{
  vendorSlug: string;
  vendorName: string;
  displayOrder?: number;
  shoppingAvailable: boolean;
}> {
  return vendorRecords.map((vendor) => ({
    vendorSlug: vendor.vendorSlug,
    vendorName: vendor.vendorName,
    ...(vendor.displayOrder != null ? { displayOrder: vendor.displayOrder } : {}),
    shoppingAvailable: catalogVendorShoppingStatus(vendor).shoppingAvailable,
  }));
}

/**
 * Related rail. Walks the same vendor order and the same publication, stock,
 * country, and deliverability rules, and stops once enough products pass.
 */
async function respondRelatedProducts(
  items: Product[],
  event: APIGatewayProxyEventV2,
  limit: number,
  fromMemoryCache: boolean
) {
  const exclude = readRelatedExclude(event);
  const cardView = wantsListingCardView(event);
  const location = await resolveShoppingLocation(parseLocationQuery(event));
  if (!location) {
    return ok({ products: [], countryUnavailable: true, message: NO_ENABLED_SHOPPING_COUNTRIES_MESSAGE });
  }
  const shoppingCountry = location.countryCode;
  const vendorRegistry = await loadCatalogVendorRegistry();
  const vendorRecords = sortVendorsForDisplay([...vendorRegistry.values()]);
  let pool = exclude ? items.filter((product) => product.slug !== exclude) : items.slice();
  pool = pool.filter(
    (product) =>
      !isGboHiddenFromStorefront(product) &&
      productVisibleForDeliveryCountry(product, shoppingCountry) &&
      productAllowedForNewShopping(productForShoppingDecision(product), shoppingCountry, vendorRegistry).available
  );
  const ordered = orderProductsByVendor(pool, vendorRecords);
  const selected: Product[] = [];
  for (let index = 0; index < ordered.length && selected.length < limit; index += RELATED_READ_WINDOW) {
    const fresh = await withFreshListingCommerce(ordered.slice(index, index + RELATED_READ_WINDOW), {
      fromMemoryCache,
    });
    const eligible = fresh.filter(
      (product) =>
        product.published !== false &&
        (product.inventory ?? 0) > 0 &&
        isProductStorefrontVisible(product)
    );
    if (eligible.length === 0) continue;
    const evals = await evaluateProductsForLocation(eligible, location);
    const deliverable = new Set(evals.filter((row) => row.deliverable).map((row) => row.slug));
    for (const product of eligible) {
      if (!deliverable.has(product.slug)) continue;
      if (cardView && isRakhiRelatedProduct(forStorefront(product))) continue;
      selected.push(product);
      if (selected.length >= limit) break;
    }
  }
  const products = selected.map(forStorefront);
  const responseProducts = cardView ? products.map(toListingCardProduct) : products;
  const listing = wantsListingGroups(event)
    ? {
        listingGroups: listingGroupsForProducts(products, vendorRecords),
        listingVendors: storefrontListingVendors(vendorRecords),
      }
    : {};
  return ok({ products: responseProducts, location, filtered: true, ...listing });
}

const catalogFlights = new Map<string, Promise<APIGatewayProxyResultV2>>();

/**
 * Country, postal code, and listing headers change which products and prices
 * are returned. Session and Authorization are not part of the key: this handler
 * does not read them. The shared promise ends when the response is built.
 */
function catalogFlightKey(event: APIGatewayProxyEventV2, scope: string): string {
  const query = event.queryStringParameters ?? {};
  return [
    scope,
    event.pathParameters?.slug ?? "",
    query.category ?? "",
    (query.search ?? "").toLowerCase(),
    (query.country ?? "").trim().toUpperCase(),
    query.postalCode ?? "",
    query.slugs ?? "",
    headerValue(event, "x-blossompot-home-row") ?? "",
    headerValue(event, "x-blossompot-home-limit") ?? "",
    headerValue(event, "x-blossompot-listing-view") ?? "",
    headerValue(event, "x-blossompot-listing-groups") ?? "",
    headerValue(event, "x-blossompot-related-limit") ?? "",
    headerValue(event, "x-blossompot-related-exclude") ?? "",
  ].join("\u001f");
}

export function listProducts(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  return singleFlight(catalogFlights, catalogFlightKey(event, "products"), () => listProductsBody(event));
}

async function listProductsBody(event: APIGatewayProxyEventV2) {
  const category = event.queryStringParameters?.category;
  const search = event.queryStringParameters?.search?.toLowerCase();
  const componentSlugs = parseComponentSlugLookup(event.queryStringParameters?.slugs);

  let items: Product[] = [];
  let homepageCategoryRow = false;
  let fromMemoryCache = false;
  let cacheHit = false;

  if (componentSlugs) {
    if (componentSlugs.length > COMPONENT_SLUG_LOOKUP_LIMIT) {
      return badRequest(`At most ${COMPONENT_SLUG_LOOKUP_LIMIT} slugs`);
    }
    items = componentSlugs.length > 0 ? await getProductsBySlugs(componentSlugs) : [];
  } else if (category) {
    if (isRakhiSetSizeCategory(category)) {
      const all = await loadAllProducts();
      fromMemoryCache = all.fromMemoryCache;
      cacheHit = all.fromMemoryCache;
      items = all.items.filter((product) => productMatchesRakhiSetCategory(product, category));
    } else if (category === "rakhi-combo") {
      const [combo, kids, hampers] = await Promise.all([
        queryProductsByCategory("rakhi-combo"),
        queryProductsByCategory("kids-rakhi"),
        queryProductsByCategory("rakhi-hampers"),
      ]);
      fromMemoryCache = combo.fromMemoryCache || kids.fromMemoryCache || hampers.fromMemoryCache;
      cacheHit = combo.cacheHit || kids.cacheHit || hampers.cacheHit;
      const bySlug = new Map(combo.items.map((p) => [p.slug, p]));
      for (const product of kids.items.filter(isKidsComboProduct)) bySlug.set(product.slug, product);
      for (const product of hampers.items) {
        if (product.additionalCategorySlugs?.includes("rakhi-combo")) bySlug.set(product.slug, product);
      }
      items = [...bySlug.values()];
    } else if (category === "rakhi-hampers") {
      const loaded = await queryProductsByCategory(category);
      fromMemoryCache = loaded.fromMemoryCache;
      cacheHit = loaded.cacheHit;
      items = loaded.items;
    } else if (wantsHomepageCategoryRow(event) && !search) {
      homepageCategoryRow = true;
      const loaded = await queryProductsByCategory(category);
      const filled = await withRelevantMenuProducts(category, loaded.items);
      fromMemoryCache = loaded.fromMemoryCache || filled.fromMemoryCache;
      cacheHit = loaded.cacheHit || filled.cacheHit;
      items = filled.items;
    } else {
      // The storefront reveals this filtered list 24 cards at a time. Do not Limit
      // the query: publication, vendor, country, and menu-fit filters run after the read.
      const primary = await queryProductsByCategory(category);
      const bySlug = new Map(primary.items.map((product) => [product.slug, product]));
      const crossListed = await crossListedProducts(category, new Set(bySlug.keys()));
      for (const product of crossListed) {
        if (!bySlug.has(product.slug)) bySlug.set(product.slug, product);
      }
      const filled = await withRelevantMenuProducts(category, [...bySlug.values()]);
      fromMemoryCache = primary.fromMemoryCache || filled.fromMemoryCache;
      cacheHit = primary.cacheHit || filled.cacheHit;
      items = filled.items;
    }
  } else {
    const loaded = await loadAllProducts();
    fromMemoryCache = loaded.fromMemoryCache;
    cacheHit = loaded.fromMemoryCache;
    items = loaded.items;
  }

  if (homepageCategoryRow && category && !search && !componentSlugs) {
    const relatedLimit = readRelatedLimit(event);
    if (relatedLimit) return respondRelatedProducts(items, event, relatedLimit, fromMemoryCache);
  }

  if (!componentSlugs) {
    // A query executed for this response already has commerce fields.
    // A cached category body is refreshed even inside the short homepage window,
    // so an unpublish cannot stay on the next category page.
    items = await withFreshListingCommerce(items, {
      fromMemoryCache: homepageCategoryRow ? fromMemoryCache : cacheHit || fromMemoryCache,
    });
    if (!homepageCategoryRow) {
      items = await persistAndMergeBundledCatalog(items, category);
    }
  }

  items = items.filter(
    (p) =>
      p.published !== false &&
      (p.inventory ?? 0) > 0 &&
      isProductStorefrontVisible(p) &&
      !isGboHiddenFromStorefront(p)
  );
  // Flowers, bouquets, and cakes list only solo gifts; combos use the combo catalog.
  if (category && !componentSlugs) {
    items = items.filter((product) => !shouldHideFlowerCakeComboFromCategory(category, product));
  }
  if (search) {
    items = items.filter(
      (p) =>
        p.name.toLowerCase().includes(search) ||
        p.description.toLowerCase().includes(search) ||
        p.tags?.some((t) => t.toLowerCase().includes(search))
    );
  }

  if (items.length === 0) {
    const emptyLocation = await resolveShoppingLocation(parseLocationQuery(event));
    if (!emptyLocation) {
      return ok({ products: [], countryUnavailable: true, message: NO_ENABLED_SHOPPING_COUNTRIES_MESSAGE });
    }
    if (!wantsListingGroups(event)) return ok({ products: [], location: emptyLocation, filtered: true });
    const emptyVendors = sortVendorsForDisplay([...(await loadCatalogVendorRegistry()).values()]);
    return ok({
      products: [],
      location: emptyLocation,
      filtered: true,
      listingGroups: [],
      listingVendors: storefrontListingVendors(emptyVendors),
    });
  }

  const location = await resolveShoppingLocation(parseLocationQuery(event));
  if (!location) {
    return ok({ products: [], countryUnavailable: true, message: NO_ENABLED_SHOPPING_COUNTRIES_MESSAGE });
  }
  items = items.filter((p) => productVisibleForDeliveryCountry(p, location.countryCode));
  const shoppingCountry = location.countryCode;
  const vendorRegistry = await loadCatalogVendorRegistry();
  items = items.filter(
    (product) => productAllowedForNewShopping(productForShoppingDecision(product), shoppingCountry, vendorRegistry).available
  );
  const vendorRecords = sortVendorsForDisplay([...vendorRegistry.values()]);
  items = orderProductsByVendor(items, vendorRecords);
  const homeLimit = homepageCategoryRow && category ? readHomeLimit(event) : null;
  const cardView = wantsListingCardView(event);
  if (homeLimit && category) {
    const selected: Product[] = [];
    for (let index = 0; index < items.length && selected.length < homeLimit; index += RELATED_READ_WINDOW) {
      const window = items.slice(index, index + RELATED_READ_WINDOW);
      const evals = await evaluateProductsForLocation(window, location);
      const deliverable = new Set(evals.filter((row) => row.deliverable).map((row) => row.slug));
      for (const product of window) {
        if (!deliverable.has(product.slug)) continue;
        if (!passesHomepageSection(product, category)) continue;
        if (cardView && isRakhiRelatedProduct(forStorefront(product))) continue;
        selected.push(product);
        if (selected.length >= homeLimit) break;
      }
    }
    items = selected;
  } else {
    const evals = await evaluateProductsForLocation(items, location);
    const deliverable = new Set(evals.filter((e) => e.deliverable).map((e) => e.slug));
    items = items.filter((p) => deliverable.has(p.slug));
  }
  const products = items.map(forStorefront);
  const visible = cardView ? products.filter((product) => !isRakhiRelatedProduct(product)) : products;
  const responseProducts = cardView ? visible.map(toListingCardProduct) : products;
  const listing =
    event.headers?.["x-blossompot-listing-groups"] === "1" ||
    event.headers?.["X-Blossompot-Listing-Groups"] === "1"
      ? {
          listingGroups: listingGroupsForProducts(cardView ? visible : items, vendorRecords),
          listingVendors: storefrontListingVendors(vendorRecords),
        }
      : {};
  return ok({ products: responseProducts, location, filtered: true, ...listing });
}

const HOMEPAGE_ROW_SLUGS = ["flowers", "flower-bouquets", "cakes", "gift-hampers"] as const;

/**
 * One storefront request for the four homepage rows.
 * Each section uses `listProducts` with the homepage row rules, so selection matches
 * a separate category call. Partitions are read once and reused, including the
 * flower, bouquet, and cake rows that gift hampers also consults.
 */
export function listHomepageRows(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  return singleFlight(catalogFlights, catalogFlightKey(event, "homepage-rows"), () =>
    listHomepageRowsBody(event)
  );
}

async function listHomepageRowsBody(event: APIGatewayProxyEventV2) {
  await Promise.all(HOMEPAGE_ROW_SLUGS.map((slug) => queryProductsByCategory(slug)));
  const sections: Record<string, unknown> = {};
  await Promise.all(
    HOMEPAGE_ROW_SLUGS.map(async (slug) => {
      try {
        const result = await listProducts({
          ...event,
          queryStringParameters: { ...(event.queryStringParameters ?? {}), category: slug },
          headers: {
            ...(event.headers ?? {}),
            "x-blossompot-home-row": "1",
            "x-blossompot-home-limit": "8",
            "x-blossompot-listing-view": "card",
            "x-blossompot-listing-groups": "1",
          },
        });
        if (typeof result === "string" || !result.body) {
          sections[slug] = { ok: false, products: [] };
          return;
        }
        const status = result.statusCode ?? 200;
        const body = JSON.parse(result.body) as unknown;
        sections[slug] = status >= 400 ? { ok: false, products: [] } : body;
      } catch {
        sections[slug] = { ok: false, products: [] };
      }
    })
  );
  return ok({ sections });
}

export function getProduct(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  return singleFlight(catalogFlights, catalogFlightKey(event, "product"), () => getProductBody(event));
}

async function getProductBody(event: APIGatewayProxyEventV2) {
  const slug = decodeProductPathSlug(event.pathParameters?.slug ?? "");
  if (!slug) return badRequest("Slug required");
  if (isGboHiddenFromStorefront({ slug })) return notFound("Product not found");

  const nowMs = Date.now();
  const cached = productGetCache.get(slug);
  if (cached && nowMs - cached.at < PRODUCT_GET_CACHE_TTL_MS) {
    // Keep the warm body, but overlay live published/price/inventory.
    const commerce = await storedListingCommerceBySlug([slug]);
    const fresh = commerce.get(slug);
    if (!fresh) {
      productGetCache.delete(slug);
    } else if (fresh.published === false) {
      productGetCache.delete(slug);
      return notFound("Product not found");
    } else {
      const product = applyListingCommerce(cached.product, fresh);
      if (isGboHiddenFromStorefront(product)) return notFound("Product not found");
      const location = await resolveShoppingLocation(parseLocationQuery(event));
      if (!location) return notFound(NO_ENABLED_SHOPPING_COUNTRIES_MESSAGE);
      const visible = productVisibleForDeliveryCountry(product, location.countryCode);
      const shopping = await decideNewShopping(product, location.countryCode);
      if (vendorHiddenFromStorefront(shopping)) return notFound("Product not found");
      if (!visible || !shopping.available) {
        return ok({
          product: forStorefront(product),
          availability: {
            deliverable: false,
            reason: shopping.reason ?? "country_not_allowed",
            location,
          },
        });
      }
      const [evalRow] = await evaluateProductsForLocation([product], location);
      return ok({
        product: forStorefront(product),
        availability: {
          deliverable: Boolean(evalRow?.deliverable),
          reason: evalRow?.reason,
          location,
        },
      });
    }
  }

  const result = await docClient.send(
    new GetCommand({
      TableName: PRODUCTS_TABLE,
      Key: { PK: productKeys.pk(slug), SK: productKeys.sk() },
    })
  );

  let item = result.Item as (Product & { published?: boolean }) | undefined;
  if (!item) {
    const preview = getBundledUsarakhiProduct(slug) ?? getBundledOrangeCountyProduct(slug);
    if (preview) {
      const previewLocation = await resolveShoppingLocation(parseLocationQuery(event));
      if (!previewLocation) return notFound(NO_ENABLED_SHOPPING_COUNTRIES_MESSAGE);
      const previewShopping = await decideNewShopping(preview, previewLocation.countryCode);
      if (vendorHiddenFromStorefront(previewShopping)) return notFound("Product not found");
    }
    // Storefront may list bundled catalog SKUs before DynamoDB import — upsert on first view.
    const upserted = await ensureProductInDb(slug);
    if (upserted) {
      item = upserted as Product & { published?: boolean };
      invalidateProductListCache(item.categorySlug);
    }
  }

  if (!item) return notFound("Product not found");
  const product = item;
  if (isGboHiddenFromStorefront(product)) return notFound("Product not found");
  if (product.published === false) return notFound("Product not found");
  if (!isProductStorefrontVisible(product)) return notFound("Product not found");
  productGetCache.set(slug, { at: nowMs, product });
  const location = await resolveShoppingLocation(parseLocationQuery(event));
  if (!location) return notFound(NO_ENABLED_SHOPPING_COUNTRIES_MESSAGE);
  const visible = productVisibleForDeliveryCountry(product, location.countryCode);
  const shopping = await decideNewShopping(product, location.countryCode);
  if (vendorHiddenFromStorefront(shopping)) return notFound("Product not found");
  if (!visible || !shopping.available) {
    return ok({
      product: forStorefront(product),
      availability: {
        deliverable: false,
        reason: shopping.reason ?? "country_not_allowed",
        location,
      },
    });
  }
  const [evalRow] = await evaluateProductsForLocation([product], location);
  return ok({
    product: forStorefront(product),
    availability: {
      deliverable: Boolean(evalRow?.deliverable),
      reason: evalRow?.reason,
      location,
    },
  });
}

async function knownCategorySlugs(slugs: readonly string[]): Promise<Set<string>> {
  const unique = [...new Set(slugs.map((slug) => slug.trim()).filter(Boolean))];
  const found = new Set<string>();
  await Promise.all(
    unique.map(async (slug) => {
      const result = await docClient.send(
        new GetCommand({
          TableName: PRODUCTS_TABLE,
          Key: { PK: categoryKeys.pk(slug), SK: categoryKeys.sk() },
        })
      );
      if (result.Item) found.add(slug);
    })
  );
  return found;
}

export async function createProduct(event: APIGatewayProxyEventV2) {
  const auth = getAuth(event);
  if (!auth?.isAdmin) return forbidden();

  const body = JSON.parse(event.body ?? "{}");
  const parsed = createProductSchema.safeParse(body);
  if (!parsed.success) return badRequest(parsed.error.message);

  const assignedCategories = assignProductCategories({
    categorySlug: parsed.data.categorySlug,
    additionalCategorySlugs: parsed.data.additionalCategorySlugs,
    knownSlugs: await knownCategorySlugs([
      parsed.data.categorySlug,
      ...(parsed.data.additionalCategorySlugs ?? []),
    ]),
  });
  if (!assignedCategories.ok) return badRequest(assignedCategories.error);

  const slug = slugify(parsed.data.name);
  const timestamp = now();
  const inventory = parsed.data.inventory ?? DEFAULT_PRODUCT_INVENTORY;
  const existing = await docClient.send(
    new GetCommand({
      TableName: PRODUCTS_TABLE,
      Key: { PK: productKeys.pk(slug), SK: productKeys.sk() },
    })
  );
  const item: Product & { PK: string; SK: string; GSI1PK: string; GSI1SK: string } = {
    ...parsed.data,
    categorySlug: assignedCategories.categorySlug,
    ...(assignedCategories.additionalCategorySlugs !== undefined
      ? { additionalCategorySlugs: assignedCategories.additionalCategorySlugs }
      : {}),
    vendorSlug: fulfillmentVendorSlug(parsed.data),
    inventory,
    slug,
    PK: productKeys.pk(slug),
    SK: productKeys.sk(),
    GSI1PK: productKeys.gsi1pk(assignedCategories.categorySlug),
    GSI1SK: productKeys.gsi1sk(slug),
    createdAt: typeof existing.Item?.createdAt === "string" ? existing.Item.createdAt : timestamp,
    updatedAt: timestamp,
  };

  try {
    if (existing.Item) {
      await replaceCatalogProduct({
        item,
        previousSku: existing.Item.sku,
        nextSku: typeof item.sku === "string" ? item.sku : undefined,
      });
    } else {
      await insertCatalogProduct(item);
    }
  } catch (err) {
    if (isTransactionConflict(err)) return json(409, { error: SKU_TAKEN_MESSAGE });
    throw err;
  }
  invalidateProductListCache();
  return created({ product: item });
}

export async function updateProduct(event: APIGatewayProxyEventV2) {
  const auth = getAuth(event);
  if (!auth?.isAdmin) return forbidden();

  const slug = event.pathParameters?.slug;
  if (!slug) return badRequest("Slug required");

  const existing = await docClient.send(
    new GetCommand({
      TableName: PRODUCTS_TABLE,
      Key: { PK: productKeys.pk(slug), SK: productKeys.sk() },
    })
  );
  if (!existing.Item) {
    const upserted = await ensureProductInDb(slug);
    if (upserted) {
      existing.Item = upserted;
      invalidateProductListCache((upserted as Product).categorySlug);
    }
  }
  if (!existing.Item) return notFound("Product not found");

  const previous = existing.Item as Product;
  const body = JSON.parse(event.body ?? "{}");
  const parsed = updateProductSchema.safeParse(body);
  if (!parsed.success) return badRequest(parsed.error.message);

  let categorySlug = parsed.data.categorySlug;
  let additionalCategorySlugs = parsed.data.additionalCategorySlugs;
  if (parsed.data.categorySlug !== undefined || parsed.data.additionalCategorySlugs !== undefined) {
    const primary = parsed.data.categorySlug ?? previous.categorySlug ?? "";
    const assigned = assignProductCategories({
      categorySlug: primary,
      additionalCategorySlugs: parsed.data.additionalCategorySlugs,
      knownSlugs: await knownCategorySlugs([primary, ...(parsed.data.additionalCategorySlugs ?? [])]),
    });
    if (!assigned.ok) return badRequest(assigned.error);
    categorySlug = assigned.categorySlug;
    if (parsed.data.additionalCategorySlugs !== undefined) {
      additionalCategorySlugs = assigned.additionalCategorySlugs ?? [];
    } else if ((previous.additionalCategorySlugs ?? []).includes(assigned.categorySlug)) {
      additionalCategorySlugs = (previous.additionalCategorySlugs ?? []).filter(
        (slug) => slug !== assigned.categorySlug
      );
    }
  }

  const allowShrinkImages = body?.replaceImages === true;
  const imageUpdate =
    parsed.data.images !== undefined
      ? resolveProductImagesForUpsert(parsed.data.images, previous.images, {
          allowShrink: allowShrinkImages,
        })
      : null;

  const updated = {
    ...previous,
    ...parsed.data,
    ...(categorySlug !== undefined ? { categorySlug } : {}),
    ...(additionalCategorySlugs !== undefined ? { additionalCategorySlugs } : {}),
    ...(imageUpdate ? { images: imageUpdate.images } : {}),
    updatedAt: now(),
  } as Product & { PK: string; SK: string; GSI1PK: string; GSI1SK: string };

  if (categorySlug) {
    updated.GSI1PK = productKeys.gsi1pk(categorySlug);
    updated.GSI1SK = productKeys.gsi1sk(slug);
  }

  try {
    await replaceCatalogProduct({
      item: updated,
      previousSku: previous.sku,
      nextSku: typeof updated.sku === "string" ? updated.sku : undefined,
    });
  } catch (err) {
    if (isTransactionConflict(err)) return json(409, { error: SKU_TAKEN_MESSAGE });
    throw err;
  }
  invalidateProductListCache();

  if (parsed.data.inventory !== undefined) {
    await syncInventoryAlertState(slug, previous, parsed.data.inventory);
  }

  return ok({ product: updated });
}

/** A malformed gallery or tag field must not reject the whole admin catalog. */
function adminSampleFlag(product: Product): boolean {
  try {
    return isSampleCatalogProduct(product);
  } catch (err) {
    console.error("admin sample check failed", product.slug, err);
    return false;
  }
}

function adminListRow(product: Product): Product {
  try {
    return withResolvedProductImages(product);
  } catch (err) {
    console.error("admin image resolve failed", product.slug, err);
    return product;
  }
}

/** Admin: list all products including unpublished. Query `?sample=all|true|false`. */
export async function listAdminProducts(event: APIGatewayProxyEventV2) {
  const auth = getAuth(event);
  if (!auth?.isAdmin) return forbidden();

  const sampleFilter = (event.queryStringParameters?.sample ?? "all").toLowerCase();

  productListCache = null;
  let items = (await loadAllProducts()).items;
  const dynamoSlugs = new Set(items.map((p) => p.slug));
  try {
    items = mergeBundledCatalogProducts(items);
  } catch (err) {
    console.error("mergeBundledCatalogProducts failed", err);
  }
  try {
    const persisted = await persistMissingBundledCatalogProducts(
      dynamoSlugs,
      BUNDLED_CATALOG_PERSIST_BATCH
    );
    if (persisted.length > 0) {
      invalidateProductListCache();
    }
  } catch (err) {
    console.error("persistMissingBundledCatalogProducts failed", err);
  }
  items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  const sampleCount = items.filter((p) => adminSampleFlag(p)).length;
  const realCount = items.length - sampleCount;

  if (sampleFilter === "true" || sampleFilter === "sample") {
    items = items.filter((p) => adminSampleFlag(p));
  } else if (sampleFilter === "false" || sampleFilter === "real") {
    items = items.filter((p) => !adminSampleFlag(p));
  }

  // The scan cache can be five minutes old on another Lambda. Refresh only `published`.
  let publishedNow = new Map<string, boolean | undefined>();
  try {
    publishedNow = await storedPublishedBySlug([...dynamoSlugs]);
  } catch (err) {
    console.error("storedPublishedBySlug failed", err);
  }
  items = items.map((item) => {
    if (!publishedNow.has(item.slug)) return item;
    const published = publishedNow.get(item.slug);
    if (published === undefined) {
      const next = { ...item };
      delete (next as { published?: boolean }).published;
      return next;
    }
    if (item.published === published) return item;
    return { ...item, published };
  });

  return ok({
    products: items.map(adminListRow),
    meta: {
      totalScanned: items.length,
      returned: items.length,
      sampleCount,
      realCount,
      sampleFilter,
    },
  });
}

async function scanAllProductTableItems(): Promise<Record<string, unknown>[]> {
  const items: Record<string, unknown>[] = [];
  let ExclusiveStartKey: Record<string, unknown> | undefined;
  do {
    const result = await docClient.send(
      new ScanCommand({
        TableName: PRODUCTS_TABLE,
        FilterExpression: "begins_with(PK, :prefix)",
        ExpressionAttributeValues: { ":prefix": "PRODUCT#" },
        ExclusiveStartKey,
      })
    );
    if (result.Items?.length) items.push(...result.Items);
    ExclusiveStartKey = result.LastEvaluatedKey as Record<string, unknown> | undefined;
  } while (ExclusiveStartKey);
  return items;
}

function isSampleMarketplaceVendor(item: Record<string, unknown>): boolean {
  if (item.isSampleVendor === true) return true;
  const slug = String(item.vendorSlug ?? "").toLowerCase();
  if (slug.startsWith("sample-")) return true;
  const vendorId = String(item.vendorId ?? "").toLowerCase();
  if (vendorId.startsWith("sample-")) return true;
  const email = String(item.email ?? "").toLowerCase();
  if (email.endsWith("@sample.blossompot.local")) return true;
  const name = String(item.businessName ?? "");
  if (name.includes("SAMPLE VENDOR")) return true;
  return false;
}

async function deleteSampleMarketplaceVendors(): Promise<{
  deletedVendors: number;
  deletedVendorLookups: number;
  deletedCoverage: number;
}> {
  const items: Record<string, unknown>[] = [];
  let ExclusiveStartKey: Record<string, unknown> | undefined;
  do {
    const result = await docClient.send(
      new ScanCommand({
        TableName: CONFIG_TABLE,
        ExclusiveStartKey,
      })
    );
    if (result.Items?.length) items.push(...result.Items);
    ExclusiveStartKey = result.LastEvaluatedKey as Record<string, unknown> | undefined;
  } while (ExclusiveStartKey);

  const vendorMetas = items.filter(
    (i) => String(i.PK ?? "").startsWith("MVENDOR#") && String(i.SK ?? "") === "META" && isSampleMarketplaceVendor(i)
  );
  const vendorIds = new Set(vendorMetas.map((v) => String(v.vendorId ?? "")));
  const vendorSlugs = new Set(
    vendorMetas.map((v) => String(v.vendorSlug ?? "")).filter(Boolean)
  );

  let deletedVendors = 0;
  let deletedVendorLookups = 0;
  let deletedCoverage = 0;

  for (const item of items) {
    const pk = String(item.PK ?? "");
    const sk = String(item.SK ?? "");
    const vendorId = String(item.vendorId ?? "");
    const slugFromPk = pk.startsWith("MVENDORSLUG#") ? pk.slice("MVENDORSLUG#".length) : "";
    const emailFromPk = pk.startsWith("MVENDOREMAIL#") ? pk.slice("MVENDOREMAIL#".length) : "";
    const coverageSlug = pk.startsWith("VCOV#") ? pk.slice("VCOV#".length) : "";

    const dropVendorMeta = pk.startsWith("MVENDOR#") && vendorIds.has(pk.slice("MVENDOR#".length));
    const dropSlug =
      Boolean(slugFromPk) && (vendorSlugs.has(slugFromPk) || slugFromPk.startsWith("sample-"));
    const dropEmail =
      Boolean(emailFromPk) &&
      (emailFromPk.endsWith("@sample.blossompot.local") || vendorIds.has(vendorId));
    const dropCoverage = Boolean(coverageSlug) && vendorSlugs.has(coverageSlug);

    if (!dropVendorMeta && !dropSlug && !dropEmail && !dropCoverage) continue;

    await docClient.send(
      new DeleteCommand({
        TableName: CONFIG_TABLE,
        Key: { PK: pk, SK: sk },
      })
    );
    if (dropVendorMeta && sk === "META") deletedVendors++;
    else if (dropCoverage) deletedCoverage++;
    else deletedVendorLookups++;
  }

  // Coverage / slug rows may exist even if vendor META was already removed.
  for (const slug of vendorSlugs) {
    await docClient.send(
      new DeleteCommand({
        TableName: CONFIG_TABLE,
        Key: { PK: marketplaceVendorKeys.slugPk(slug), SK: marketplaceVendorKeys.slugSk() },
      })
    );
    const email = `${slug}@sample.blossompot.local`;
    await docClient.send(
      new DeleteCommand({
        TableName: CONFIG_TABLE,
        Key: { PK: marketplaceVendorKeys.emailPk(email), SK: marketplaceVendorKeys.emailSk() },
      })
    );
    await docClient.send(
      new DeleteCommand({
        TableName: CONFIG_TABLE,
        Key: { PK: vendorCoverageKeys.pk(slug), SK: vendorCoverageKeys.metaSk() },
      })
    );
  }

  return { deletedVendors, deletedVendorLookups, deletedCoverage };
}

/** Admin: permanently delete all sample-vendor products (+ sample reviews on those slugs). */
export async function deleteAllSampleProducts(event: APIGatewayProxyEventV2) {
  if (!requireAdmin(event)) return forbidden();
  const body = JSON.parse(event.body ?? "{}") as { confirm?: string };
  if (body.confirm !== "REMOVE_ALL_SAMPLE_PRODUCTS") {
    return badRequest('Pass confirm: "REMOVE_ALL_SAMPLE_PRODUCTS" to proceed');
  }

  const items = await scanAllProductTableItems();
  const sampleMetas = items.filter(
    (i) => i.SK === "META" && isSampleCatalogProduct(i as Product)
  ) as Product[];
  const sampleSlugs = new Set(sampleMetas.map((p) => p.slug));

  let deletedProducts = 0;
  let deletedReviews = 0;
  for (const item of items) {
    const pk = String(item.PK ?? "");
    const sk = String(item.SK ?? "");
    const slug = pk.replace(/^PRODUCT#/, "");
    const isSampleMeta = sk === "META" && sampleSlugs.has(slug);
    const isSampleReview =
      sk.startsWith("REVIEW#") &&
      sampleSlugs.has(slug) &&
      (item.isSampleReview === true || String(item.reviewId ?? "").startsWith("sample-"));
    if (!isSampleMeta && !isSampleReview) continue;
    if (isSampleMeta) {
      try {
        await deleteCatalogProduct(slug, item.sku);
      } catch (err) {
        if (!isTransactionConflict(err)) throw err;
        continue;
      }
      deletedProducts++;
    } else {
      await docClient.send(
        new DeleteCommand({
          TableName: PRODUCTS_TABLE,
          Key: { PK: pk, SK: sk },
        })
      );
      deletedReviews++;
    }
  }

  const vendors = await deleteSampleMarketplaceVendors();

  invalidateProductListCache();
  return ok({
    deletedProducts,
    deletedReviews,
    ...vendors,
    confirm: body.confirm,
  });
}

/** Admin: mark a sample product as real (clears sample flag; keeps images/data). */
export async function convertSampleProductToReal(event: APIGatewayProxyEventV2) {
  if (!requireAdmin(event)) return forbidden();
  const slug = event.pathParameters?.slug;
  if (!slug) return badRequest("Slug required");
  const existing = await docClient.send(
    new GetCommand({
      TableName: PRODUCTS_TABLE,
      Key: { PK: productKeys.pk(slug), SK: productKeys.sk() },
    })
  );
  if (!existing.Item) return notFound("Product not found");
  const product = existing.Item as Product;
  if (!isSampleCatalogProduct(product)) {
    return badRequest("Product is not a sample product");
  }
  const tags = (product.tags ?? []).filter((t) => t !== "sample-product");
  const body = JSON.parse(event.body ?? "{}") as {
    vendorSlug?: string;
    fulfilledByName?: string;
  };
  try {
    await replaceCatalogProduct({
      item: {
        ...product,
        isSampleProduct: false,
        tags,
        vendorSlug: body.vendorSlug ?? product.vendorSlug,
        fulfilledByName: body.fulfilledByName ?? product.fulfilledByName,
        updatedAt: now(),
      },
      previousSku: product.sku,
      nextSku: typeof product.sku === "string" ? product.sku : undefined,
    });
  } catch (err) {
    if (isTransactionConflict(err)) return json(409, { error: SKU_TAKEN_MESSAGE });
    throw err;
  }
  invalidateProductListCache();
  return ok({ slug, isSampleProduct: false });
}

export async function deleteProduct(event: APIGatewayProxyEventV2) {
  const auth = getAuth(event);
  if (!auth?.isAdmin) return forbidden();

  const slug = event.pathParameters?.slug;
  if (!slug) return badRequest("Slug required");

  const existing = await docClient.send(
    new GetCommand({
      TableName: PRODUCTS_TABLE,
      Key: { PK: productKeys.pk(slug), SK: productKeys.sk() },
    })
  );
  if (!existing.Item) return notFound("Product not found");
  try {
    await deleteCatalogProduct(slug, existing.Item.sku);
  } catch (err) {
    if (isTransactionConflict(err)) return json(409, { error: SKU_TAKEN_MESSAGE });
    throw err;
  }
  invalidateProductListCache();
  return ok({ deleted: true });
}

export async function bulkUploadProducts(event: APIGatewayProxyEventV2) {
  const auth = getAuth(event);
  if (!auth?.isAdmin) return forbidden();

  const body = JSON.parse(event.body ?? "{}");
  const rows: unknown[] = body.rows ?? body;
  if (!Array.isArray(rows)) return badRequest("Expected array of products");

  const createdProducts: Product[] = [];
  const errors: { row: number; error: string }[] = [];

  for (let i = 0; i < rows.length; i++) {
    const parsed = bulkProductRowSchema.safeParse(rows[i]);
    if (!parsed.success) {
      errors.push({ row: i + 1, error: parsed.error.message });
      continue;
    }

    const assignedCategories = assignProductCategories({
      categorySlug: parsed.data.categorySlug,
      knownSlugs: await knownCategorySlugs([parsed.data.categorySlug]),
    });
    if (!assignedCategories.ok) {
      errors.push({ row: i + 1, error: assignedCategories.error });
      continue;
    }

    const slug = slugify(parsed.data.name);
    const timestamp = now();
    const tags = parsed.data.tags
      ? parsed.data.tags.split(",").map((t) => t.trim()).filter(Boolean)
      : [];
    const vendorSlug = fulfillmentVendorSlug({ ...parsed.data, tags });

    const existing = await docClient.send(
      new GetCommand({
        TableName: PRODUCTS_TABLE,
        Key: { PK: productKeys.pk(slug), SK: productKeys.sk() },
      })
    );
    // Never wipe galleries on bulk re-upload of an existing product.
    if (existing.Item) {
      errors.push({
        row: i + 1,
        error: `Product already exists (slug=${slug}); bulk upload will not overwrite images/inventory. Edit the product instead.`,
      });
      continue;
    }

    const item = {
      ...parsed.data,
      categorySlug: assignedCategories.categorySlug,
      slug,
      tags,
      vendorSlug,
      images: [],
      PK: productKeys.pk(slug),
      SK: productKeys.sk(),
      GSI1PK: productKeys.gsi1pk(assignedCategories.categorySlug),
      GSI1SK: productKeys.gsi1sk(slug),
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    try {
      await insertCatalogProduct(item);
    } catch (err) {
      if (isTransactionConflict(err)) {
        errors.push({ row: i + 1, error: `SKU or slug is already reserved (slug=${slug}). Nothing for this row was saved.` });
        continue;
      }
      throw err;
    }
    createdProducts.push(item as Product);
  }

  invalidateProductListCache();
  return ok({ created: createdProducts.length, errors, products: createdProducts });
}

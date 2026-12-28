import { GetCommand } from "@aws-sdk/lib-dynamodb";
import { productKeys, productTaxPercent } from "@blossompot/shared";
import { batchGetItems } from "./batch-get";
import { docClient, PRODUCTS_TABLE } from "./db";

/**
 * A stored catalog row is unpublished only when `published` is exactly false.
 * A missing flag stays eligible, matching the product schema default of true.
 */
export function isStoredProductUnpublished(product: { published?: boolean } | null | undefined): boolean {
  return product?.published === false;
}

/** Same wording inventory uses when a cart line can no longer be bought. */
export function unpublishedProductMessage(name: string): string {
  const label = name.trim() || "This product";
  return `${label} is no longer available.`;
}

type StoredPublication = { found: boolean; unpublished: boolean; name: string; slug: string };

async function readStoredPublication(slug: string): Promise<StoredPublication> {
  const result = await docClient.send(
    new GetCommand({
      TableName: PRODUCTS_TABLE,
      Key: { PK: productKeys.pk(slug), SK: productKeys.sk() },
    })
  );
  const item = result.Item as { published?: boolean; name?: string; slug?: string } | undefined;
  if (!item) return { found: false, unpublished: false, name: "", slug };
  return {
    found: true,
    unpublished: isStoredProductUnpublished(item),
    name: typeof item.name === "string" ? item.name : "",
    slug: typeof item.slug === "string" && item.slug ? item.slug : slug,
  };
}

const PUBLICATION_READ_CHUNK = 25;
const LISTING_COMMERCE_PROJECTION = "published, slug, price, inventory";

/**
 * Consistent catalog fields used to correct a warm product-body cache.
 * `published` stays `undefined` when the attribute is missing so the schema default still applies.
 * Price and inventory are present only when the stored attribute is a usable number.
 */
export type StoredListingCommerce = {
  slug: string;
  published?: boolean;
  price?: number;
  inventory?: number;
};

function finitePrice(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function storedInventory(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : undefined;
}

function commerceFromItem(item: {
  published?: boolean;
  slug?: string;
  price?: unknown;
  inventory?: unknown;
}): StoredListingCommerce | null {
  if (typeof item.slug !== "string" || !item.slug) return null;
  const price = finitePrice(item.price);
  const inventory = storedInventory(item.inventory);
  return {
    slug: item.slug,
    ...(typeof item.published === "boolean" ? { published: item.published } : {}),
    ...(price !== undefined ? { price } : {}),
    ...(inventory !== undefined ? { inventory } : {}),
  };
}

async function readCommerceBySlug(slugs: readonly string[]): Promise<Map<string, StoredListingCommerce>> {
  const unique = [...new Set(slugs.map((slug) => slug.trim()).filter(Boolean))];
  const rows = new Map<string, StoredListingCommerce>();
  if (unique.length === 0) return rows;
  // Eventual reads are enough for catalog overlays and cost half of consistent GetItem.
  const items = await batchGetItems(
    unique.map((slug) => ({ PK: productKeys.pk(slug), SK: productKeys.sk() })),
    { projection: LISTING_COMMERCE_PROJECTION }
  );
  for (const item of items) {
    const row = commerceFromItem(item);
    if (row) rows.set(row.slug, row);
  }
  return rows;
}

/**
 * Current `published` flag for stored rows.
 * A missing attribute is `undefined` so callers keep the schema default.
 * Rows that are not in the table are omitted.
 */
export async function storedPublishedBySlug(slugs: readonly string[]): Promise<Map<string, boolean | undefined>> {
  const commerce = await readCommerceBySlug(slugs);
  const flags = new Map<string, boolean | undefined>();
  for (const [slug, row] of commerce) flags.set(slug, row.published);
  return flags;
}

/** Consistent `published`, `price`, and `inventory` for cached catalog rows. Missing rows are omitted. */
export async function storedListingCommerceBySlug(
  slugs: readonly string[]
): Promise<Map<string, StoredListingCommerce>> {
  return readCommerceBySlug(slugs);
}

/** Slugs whose current catalog row is unpublished. Missing rows are not included. */
export async function slugsMarkedUnpublished(slugs: readonly string[]): Promise<Set<string>> {
  const unique = [...new Set(slugs.map((slug) => slug.trim()).filter(Boolean))];
  const hidden = new Set<string>();
  for (let index = 0; index < unique.length; index += PUBLICATION_READ_CHUNK) {
    const slice = unique.slice(index, index + PUBLICATION_READ_CHUNK);
    const rows = await Promise.all(slice.map((slug) => readStoredPublication(slug)));
    for (const row of rows) {
      if (row.unpublished) hidden.add(row.slug);
    }
  }
  return hidden;
}

/** Unpublished slugs and stored tax percents for cart lines, from one read per slug. */
export async function readCartProductState(slugs: readonly string[]): Promise<{
  unpublished: Set<string>;
  taxPercentBySlug: Map<string, number>;
}> {
  const unique = [...new Set(slugs.map((slug) => slug.trim()).filter(Boolean))];
  const unpublished = new Set<string>();
  const taxPercentBySlug = new Map<string, number>();
  for (let index = 0; index < unique.length; index += PUBLICATION_READ_CHUNK) {
    const slice = unique.slice(index, index + PUBLICATION_READ_CHUNK);
    await Promise.all(
      slice.map(async (slug) => {
        const result = await docClient.send(
          new GetCommand({
            TableName: PRODUCTS_TABLE,
            Key: { PK: productKeys.pk(slug), SK: productKeys.sk() },
          })
        );
        const item = result.Item as { published?: boolean; slug?: string; taxPercent?: unknown } | undefined;
        if (!item) return;
        const key = typeof item.slug === "string" && item.slug ? item.slug : slug;
        if (isStoredProductUnpublished(item)) unpublished.add(key);
        taxPercentBySlug.set(key, productTaxPercent(item.taxPercent));
      })
    );
  }
  return { unpublished, taxPercentBySlug };
}

export async function readProductPublication(slug: string): Promise<StoredPublication> {
  return readStoredPublication(slug);
}

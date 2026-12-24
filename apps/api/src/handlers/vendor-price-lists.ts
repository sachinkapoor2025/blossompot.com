import { GetCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import {
  CATALOG_VENDOR_SLUGS,
  applyStoredDisplayOrder,
  buildVendorPriceLists,
  catalogVendorKeys,
  isCatalogVendorSlug,
  marketplaceVendorKeys,
  parseStoredCatalogVendor,
  readStoredCatalogVendor,
  sortVendorsForDisplay,
  type CatalogVendor,
  type CatalogVendorSlug,
  type VendorPriceListProductInput,
  type VendorPriceListVendor,
} from "@blossompot/shared";
import { requireAdmin } from "../lib/auth";
import { CONFIG_TABLE, PRODUCTS_TABLE, docClient, now } from "../lib/db";
import { forbidden, ok } from "../lib/response";

async function loadCatalogVendors(): Promise<VendorPriceListVendor[]> {
  const vendors = new Map<string, CatalogVendor>();
  for (const slug of CATALOG_VENDOR_SLUGS) {
    const result = await docClient.send(
      new GetCommand({
        TableName: CONFIG_TABLE,
        Key: { PK: catalogVendorKeys.pk(slug), SK: catalogVendorKeys.sk() },
      })
    );
    const item = result.Item as Record<string, unknown> | undefined;
    vendors.set(slug, applyStoredDisplayOrder(readStoredCatalogVendor(slug, item).vendor, item?.displayOrder));
  }

  let startKey: Record<string, unknown> | undefined;
  do {
    const page = await docClient.send(
      new ScanCommand({
        TableName: CONFIG_TABLE,
        FilterExpression: "begins_with(PK, :pk) AND SK = :sk",
        ExpressionAttributeValues: {
          ":pk": catalogVendorKeys.pkPrefix(),
          ":sk": catalogVendorKeys.sk(),
        },
        ExclusiveStartKey: startKey,
      })
    );
    for (const item of page.Items ?? []) {
      const slug = String(item.vendorSlug ?? "").trim().toLowerCase();
      if (!slug || vendors.has(slug)) continue;
      const parsed = isCatalogVendorSlug(slug)
        ? readStoredCatalogVendor(slug as CatalogVendorSlug, item as Record<string, unknown>).vendor
        : parseStoredCatalogVendor(slug, item as Record<string, unknown>);
      if (parsed) vendors.set(slug, applyStoredDisplayOrder(parsed, item.displayOrder));
    }
    startKey = page.LastEvaluatedKey as Record<string, unknown> | undefined;
  } while (startKey);

  return sortVendorsForDisplay([...vendors.values()]).map((vendor) => ({
    vendorSlug: vendor.vendorSlug,
    vendorName: vendor.vendorName,
  }));
}

async function loadMarketplaceVendors(): Promise<VendorPriceListVendor[]> {
  const vendors: VendorPriceListVendor[] = [];
  let startKey: Record<string, unknown> | undefined;
  do {
    const page = await docClient.send(
      new ScanCommand({
        TableName: CONFIG_TABLE,
        FilterExpression: "begins_with(PK, :pk) AND SK = :sk",
        ExpressionAttributeValues: {
          ":pk": marketplaceVendorKeys.pkPrefix(),
          ":sk": marketplaceVendorKeys.sk(),
        },
        ExclusiveStartKey: startKey,
      })
    );
    for (const item of page.Items ?? []) {
      const vendorSlug = String(item.vendorSlug ?? "").trim().toLowerCase();
      const vendorName = String(item.businessName ?? item.vendorName ?? "").trim();
      if (!vendorSlug) continue;
      vendors.push({ vendorSlug, vendorName: vendorName || vendorSlug });
    }
    startKey = page.LastEvaluatedKey as Record<string, unknown> | undefined;
  } while (startKey);
  return vendors.sort((a, b) => a.vendorName.localeCompare(b.vendorName));
}

async function loadProducts(): Promise<VendorPriceListProductInput[]> {
  const products: VendorPriceListProductInput[] = [];
  let startKey: Record<string, unknown> | undefined;
  do {
    const page = await docClient.send(
      new ScanCommand({
        TableName: PRODUCTS_TABLE,
        FilterExpression: "begins_with(PK, :pk) AND SK = :sk",
        ExpressionAttributeValues: { ":pk": "PRODUCT#", ":sk": "META" },
        ExclusiveStartKey: startKey,
      })
    );
    for (const item of page.Items ?? []) {
      products.push({
        slug: typeof item.slug === "string" ? item.slug : undefined,
        name: typeof item.name === "string" ? item.name : undefined,
        description: typeof item.description === "string" ? item.description : undefined,
        shortDescription: typeof item.shortDescription === "string" ? item.shortDescription : undefined,
        price: typeof item.price === "number" ? item.price : undefined,
        currency: typeof item.currency === "string" ? item.currency : undefined,
        sku: typeof item.sku === "string" ? item.sku : undefined,
        vendorSlug: typeof item.vendorSlug === "string" ? item.vendorSlug : undefined,
        categorySlug: typeof item.categorySlug === "string" ? item.categorySlug : undefined,
        published: item.published !== false,
        updatedAt: typeof item.updatedAt === "string" ? item.updatedAt : undefined,
        internationalDelivery: item.internationalDelivery === true,
        tags: Array.isArray(item.tags) ? item.tags.filter((tag): tag is string => typeof tag === "string") : undefined,
        fulfilledByName: typeof item.fulfilledByName === "string" ? item.fulfilledByName : undefined,
        variants: Array.isArray(item.variants)
          ? item.variants.map((variant) => {
              const row = variant as { label?: unknown; price?: unknown };
              return {
                label: typeof row.label === "string" ? row.label : undefined,
                price: typeof row.price === "number" ? row.price : undefined,
              };
            })
          : undefined,
      });
    }
    startKey = page.LastEvaluatedKey as Record<string, unknown> | undefined;
  } while (startKey);
  return products;
}

/** Admin price lists. Each request reads the current product rows, grouped by vendor. */
export async function listVendorPriceListsAdmin(event: APIGatewayProxyEventV2) {
  if (!requireAdmin(event)) return forbidden();
  const [catalogVendors, marketplaceVendors, products] = await Promise.all([
    loadCatalogVendors(),
    loadMarketplaceVendors(),
    loadProducts(),
  ]);
  const seen = new Set(catalogVendors.map((vendor) => vendor.vendorSlug));
  const vendors = [
    ...catalogVendors,
    ...marketplaceVendors.filter((vendor) => !seen.has(vendor.vendorSlug)),
  ];
  return ok({
    fetchedAt: now(),
    vendors: buildVendorPriceLists(vendors, products),
  });
}

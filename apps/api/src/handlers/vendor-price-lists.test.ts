import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { PutCommand } from "@aws-sdk/lib-dynamodb";

process.env.USE_MEMORY_DB = "true";
process.env.ENVIRONMENT = "local";
process.env.DEV_AUTH_ENABLED = "true";
process.env.PRODUCTS_TABLE = "blossompot-products-vendor-price-list-test";
process.env.CONFIG_TABLE = "blossompot-config-vendor-price-list-test";

type Handler = (event: APIGatewayProxyEventV2) => Promise<APIGatewayProxyResultV2>;

let listVendorPriceListsAdmin: Handler;
let docClient: { send: (command: unknown) => Promise<unknown> };
let productsTable: string;

before(async () => {
  ({ listVendorPriceListsAdmin } = await import("./vendor-price-lists"));
  const db = await import("../lib/db");
  docClient = db.docClient as typeof docClient;
  productsTable = db.PRODUCTS_TABLE;
});

function resultOf(result: APIGatewayProxyResultV2): { statusCode: number; body: Record<string, unknown> } {
  if (typeof result === "string" || !result || typeof result.body !== "string") {
    throw new Error("Expected a JSON response");
  }
  return { statusCode: result.statusCode ?? 0, body: JSON.parse(result.body) as Record<string, unknown> };
}

function event(token: string | null = "Bearer dev:admin@blossompot.test:admin"): APIGatewayProxyEventV2 {
  return {
    headers: token ? { authorization: token } : {},
    requestContext: { http: { method: "GET" } },
  } as APIGatewayProxyEventV2;
}

async function putProduct(item: Record<string, unknown>) {
  await docClient.send(
    new PutCommand({
      TableName: productsTable,
      Item: { PK: `PRODUCT#${item.slug}`, SK: "META", ...item },
    })
  );
}

describe("admin vendor price lists", { concurrency: false }, () => {
  it("requires admin authorization", async () => {
    const missing = resultOf(await listVendorPriceListsAdmin(event(null)));
    assert.equal(missing.statusCode, 403);
  });

  it("returns a separate current price for each vendor and picks up a later price change", async () => {
    await putProduct({
      slug: "price-list-bp-rose",
      name: "Price List Rose",
      description: "BlossomPot roses",
      price: 41,
      currency: "USD",
      vendorSlug: "blossompot",
      categorySlug: "flowers",
      published: true,
    });
    await putProduct({
      slug: "price-list-oc-rose",
      name: "Price List Rose",
      description: "Orange County roses",
      price: 58,
      currency: "USD",
      vendorSlug: "orange-county",
      categorySlug: "flowers",
      published: true,
    });

    const first = resultOf(await listVendorPriceListsAdmin(event()));
    assert.equal(first.statusCode, 200);
    const vendors = first.body.vendors as Array<{
      vendorSlug: string;
      vendorName: string;
      products: Array<{ slug: string; price: number; vendorName: string; productDetails: string }>;
    }>;
    const blossompot = vendors.find((vendor) => vendor.vendorSlug === "blossompot");
    const orange = vendors.find((vendor) => vendor.vendorSlug === "orange-county");
    const bpRose = blossompot?.products.find((product) => product.slug === "price-list-bp-rose");
    const ocRose = orange?.products.find((product) => product.slug === "price-list-oc-rose");
    assert.equal(bpRose?.price, 41);
    assert.equal(bpRose?.vendorName, "BlossomPot");
    assert.equal(ocRose?.price, 58);
    assert.equal(ocRose?.vendorName, "Orange County");
    assert.equal(
      blossompot?.products.some((product) => product.slug === "price-list-oc-rose"),
      false
    );
    assert.match(bpRose?.productDetails ?? "", /Also offered by Orange County/);
    assert.doesNotMatch(bpRose?.productDetails ?? "", /58/);

    await putProduct({
      slug: "price-list-bp-rose",
      name: "Price List Rose",
      description: "BlossomPot roses",
      price: 44,
      currency: "USD",
      vendorSlug: "blossompot",
      categorySlug: "flowers",
      published: true,
    });
    const second = resultOf(await listVendorPriceListsAdmin(event()));
    const updated = (
      second.body.vendors as Array<{
        vendorSlug: string;
        products: Array<{ slug: string; price: number }>;
      }>
    )
      .find((vendor) => vendor.vendorSlug === "blossompot")
      ?.products.find((product) => product.slug === "price-list-bp-rose");
    const unchanged = (
      second.body.vendors as Array<{
        vendorSlug: string;
        products: Array<{ slug: string; price: number }>;
      }>
    )
      .find((vendor) => vendor.vendorSlug === "orange-county")
      ?.products.find((product) => product.slug === "price-list-oc-rose");
    assert.equal(updated?.price, 44);
    assert.equal(unchanged?.price, 58);
  });
});

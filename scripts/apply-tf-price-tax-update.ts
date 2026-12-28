/**
 * One-time TF price and tax update from scripts/data/tf-price-tax-update.json.
 * Writes only `price`, `taxPercent` (when listed), and `updatedAt` on existing products.
 * A marker item stops later deploys from applying the same batch again.
 *
 *   npx tsx scripts/apply-tf-price-tax-update.ts --environment dev
 *   npx tsx scripts/apply-tf-price-tax-update.ts --environment prod --apply
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { priceUpdateKeys, productKeys, productTaxPercent } from "@blossompot/shared";

type PriceUpdate = { sku: string; slug: string; name: string; price: number; taxPercent?: number };
type Batch = { batchId: string; products: PriceUpdate[] };

const TABLES = { dev: "blossompot-products-dev", prod: "blossompot-products-prod" } as const;

async function main() {
  const envIndex = process.argv.indexOf("--environment");
  const environment = envIndex >= 0 ? process.argv[envIndex + 1] : undefined;
  if (environment !== "dev" && environment !== "prod") {
    throw new Error("Pass --environment dev or --environment prod.");
  }
  const apply = process.argv.includes("--apply");
  const table = TABLES[environment];
  const batch = JSON.parse(
    readFileSync(join(process.cwd(), "scripts/data/tf-price-tax-update.json"), "utf8")
  ) as Batch;
  const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region: "us-east-1" }));
  const markerKey = { PK: priceUpdateKeys.pk(batch.batchId), SK: priceUpdateKeys.sk() };

  const marker = await doc.send(new GetCommand({ TableName: table, Key: markerKey, ConsistentRead: true }));
  if (marker.Item) {
    console.log(`${batch.batchId} was already applied to ${table}.`);
    return;
  }

  const updated: string[] = [];
  const unmatched: string[] = [];
  for (const row of batch.products) {
    if (!Number.isFinite(row.price) || row.price <= 0) throw new Error(`Invalid price for ${row.sku}.`);
    const key = { PK: productKeys.pk(row.slug), SK: productKeys.sk() };
    const existing = (await doc.send(new GetCommand({ TableName: table, Key: key, ConsistentRead: true }))).Item;
    if (!existing || existing.sku !== row.sku || (existing.currency ?? "USD") !== "USD") {
      unmatched.push(row.sku);
      continue;
    }
    const taxPercent = productTaxPercent(row.taxPercent);
    console.log(`${row.sku} ${row.slug}: ${existing.price} -> ${row.price}${taxPercent ? `, tax ${taxPercent}%` : ""}`);
    if (apply) {
      await doc.send(
        new UpdateCommand({
          TableName: table,
          Key: key,
          UpdateExpression: `SET #price = :price, #updatedAt = :now${taxPercent ? ", #tax = :tax" : ""}`,
          ConditionExpression: "#sku = :sku",
          ExpressionAttributeNames: {
            "#price": "price",
            "#updatedAt": "updatedAt",
            "#sku": "sku",
            ...(taxPercent ? { "#tax": "taxPercent" } : {}),
          },
          ExpressionAttributeValues: {
            ":price": row.price,
            ":now": new Date().toISOString(),
            ":sku": row.sku,
            ...(taxPercent ? { ":tax": taxPercent } : {}),
          },
        })
      );
    }
    updated.push(row.sku);
  }

  if (apply) {
    await doc.send(
      new PutCommand({
        TableName: table,
        Item: { ...markerKey, appliedAt: new Date().toISOString(), updatedSkus: updated, unmatchedSkus: unmatched },
      })
    );
  }
  console.log(JSON.stringify({ table, apply, updated: updated.length, unmatched }));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

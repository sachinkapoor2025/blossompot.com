import assert from "node:assert/strict";
import { before, test } from "node:test";
import { PutCommand } from "@aws-sdk/lib-dynamodb";

process.env.USE_MEMORY_DB = "true";
process.env.ENVIRONMENT = "local";
process.env.PRODUCTS_TABLE = "blossompot-products-batch-get";

type StoreCommand = { input: unknown; constructor: { name: string } };

let batchGetItems: (typeof import("./batch-get"))["batchGetItems"];
let docClient: { send: (command: unknown) => Promise<unknown> };
let memoryStore: { send: (command: StoreCommand) => Promise<unknown> };
let productsTable: string;

before(async () => {
  const db = await import("./db");
  const memory = await import("./memory-store");
  const batch = await import("./batch-get");
  docClient = db.docClient as typeof docClient;
  productsTable = db.PRODUCTS_TABLE;
  memoryStore = memory.memoryStore;
  batchGetItems = batch.batchGetItems;
});

test("batch get retries unprocessed keys and does not drop a product", async () => {
  await docClient.send(
    new PutCommand({
      TableName: productsTable,
      Item: { PK: "PRODUCT#batch-rose", SK: "META", slug: "batch-rose", price: 10, inventory: 4, published: true },
    })
  );
  await docClient.send(
    new PutCommand({
      TableName: productsTable,
      Item: { PK: "PRODUCT#batch-lily", SK: "META", slug: "batch-lily", price: 12, inventory: 2, published: true },
    })
  );

  let batches = 0;
  const original = memoryStore.send;
  memoryStore.send = async (command) => {
    if (command.constructor.name !== "BatchGetCommand") return original(command);
    batches += 1;
    const input = command.input as {
      RequestItems?: Record<string, { Keys?: Array<{ PK: string; SK: string }>; ProjectionExpression?: string }>;
    };
    const table = Object.keys(input.RequestItems ?? {})[0] ?? productsTable;
    const request = input.RequestItems?.[table];
    const keys = request?.Keys ?? [];
    if (batches === 1 && keys.length > 1) {
      const first = await original({
        constructor: { name: "GetCommand" },
        input: { TableName: table, Key: keys[0] },
      });
      const item = (first as { Item?: Record<string, unknown> }).Item;
      const projected = item
        ? { slug: item.slug, price: item.price, inventory: item.inventory }
        : undefined;
      return {
        Responses: { [table]: projected ? [projected] : [] },
        UnprocessedKeys: {
          [table]: { Keys: keys.slice(1), ...(request?.ProjectionExpression ? { ProjectionExpression: request.ProjectionExpression } : {}) },
        },
      };
    }
    return original(command);
  };

  try {
    const rows = await batchGetItems(
      [
        { PK: "PRODUCT#batch-rose", SK: "META" },
        { PK: "PRODUCT#batch-lily", SK: "META" },
        { PK: "PRODUCT#batch-rose", SK: "META" },
      ],
      { projection: "slug, price, inventory" }
    );
    assert.equal(batches >= 2, true);
    const slugs = rows.map((row) => row.slug).sort();
    assert.deepEqual(slugs, ["batch-lily", "batch-rose"]);
    assert.equal("published" in rows[0]!, false);
    assert.equal(typeof rows[0]?.price, "number");
  } finally {
    memoryStore.send = original;
  }
});

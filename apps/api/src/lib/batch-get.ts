import { BatchGetCommand, GetCommand } from "@aws-sdk/lib-dynamodb";
import { docClient, PRODUCTS_TABLE } from "./db";

/** DynamoDB BatchGetItem accepts at most 100 keys per request. */
const BATCH_GET_LIMIT = 100;
const MAX_UNPROCESSED_ATTEMPTS = 6;

export type ProductKey = { PK: string; SK: string };

function keyId(key: ProductKey): string {
  return `${key.PK}\u0000${key.SK}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Eventually consistent product reads.
 * Duplicate keys are sent once. Unprocessed keys are retried with backoff,
 * then read individually so a throttle does not drop a product.
 */
export async function batchGetItems(
  keys: readonly ProductKey[],
  options?: { projection?: string }
): Promise<Array<Record<string, unknown>>> {
  const unique: ProductKey[] = [];
  const seen = new Set<string>();
  for (const key of keys) {
    const id = keyId(key);
    if (seen.has(id)) continue;
    seen.add(id);
    unique.push(key);
  }
  if (unique.length === 0) return [];

  const found: Array<Record<string, unknown>> = [];
  let pending = unique;
  while (pending.length > 0) {
    const chunk = pending.slice(0, BATCH_GET_LIMIT);
    const rest = pending.slice(BATCH_GET_LIMIT);
    const unprocessed = await readChunk(chunk, options?.projection, found);
    pending = unprocessed.length > 0 ? [...unprocessed, ...rest] : rest;
  }
  return found;
}

async function readChunk(
  chunk: ProductKey[],
  projection: string | undefined,
  found: Array<Record<string, unknown>>
): Promise<ProductKey[]> {
  let pending = chunk;
  for (let attempt = 1; attempt <= MAX_UNPROCESSED_ATTEMPTS && pending.length > 0; attempt += 1) {
    const result = await docClient.send(
      new BatchGetCommand({
        RequestItems: {
          [PRODUCTS_TABLE]: {
            Keys: pending,
            ConsistentRead: false,
            ...(projection ? { ProjectionExpression: projection } : {}),
          },
        },
      })
    );
    const rows = result.Responses?.[PRODUCTS_TABLE] ?? [];
    for (const row of rows) found.push(row as Record<string, unknown>);
    const unprocessed = (result.UnprocessedKeys?.[PRODUCTS_TABLE]?.Keys ?? []) as ProductKey[];
    if (unprocessed.length === 0) return [];
    if (attempt === MAX_UNPROCESSED_ATTEMPTS) {
      await readIndividually(unprocessed, projection, found);
      return [];
    }
    await delay(Math.min(50 * 2 ** (attempt - 1), 800));
    pending = unprocessed;
  }
  return [];
}

async function readIndividually(
  keys: readonly ProductKey[],
  projection: string | undefined,
  found: Array<Record<string, unknown>>
): Promise<void> {
  const rows = await Promise.all(
    keys.map(async (key) => {
      const result = await docClient.send(
        new GetCommand({
          TableName: PRODUCTS_TABLE,
          Key: key,
          ConsistentRead: false,
          ...(projection ? { ProjectionExpression: projection } : {}),
        })
      );
      return result.Item as Record<string, unknown> | undefined;
    })
  );
  for (const row of rows) {
    if (row) found.push(row);
  }
}

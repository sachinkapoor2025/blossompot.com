/**
 * Add the Christmas & New Year 2027 sheet to the dev catalog only.
 *
 * Uses Final Price as the selling price and TF Price as vendor cost.
 * Inserts only when the slug and SKU are not already stored.
 *
 *   node scripts/import-christmas-newyear-2027.mjs
 *   node scripts/import-christmas-newyear-2027.mjs --apply
 */
import { mkdirSync, readFileSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { execFileSync } from "child_process";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx");

const APPLY = process.argv.includes("--apply");
const XLSX_PATH =
  process.env.CHRISTMAS_XLSX_PATH ??
  "C:/Users/nites/Downloads/Christmas & New year catalogue 2027.xlsx";
const TABLES = ["blossompot-products-dev"];
const BUCKET = process.env.UPLOAD_BUCKET ?? "blossompot-prod-uploadbucket-477egxwp8t34";
const CDN = (process.env.CLOUDFRONT_DOMAIN ?? "d2d01h4hac5hqs.cloudfront.net")
  .replace(/^https?:\/\//, "")
  .replace(/\/$/, "");
const REGION = process.env.AWS_REGION ?? "us-east-1";
const REPORT = new URL("./data/christmas-newyear-2027-import-report.json", import.meta.url);

function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function money(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return null;
  return Math.round(number * 100) / 100;
}

function clean(value) {
  return String(value ?? "")
    .replace(/\u200b/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .trim();
}

function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function includesItems(raw) {
  return clean(raw)
    .split("\n")
    .map((line) => line.replace(/^[•*\-–]\s*/, "").trim())
    .filter((line) => line && !/^n?includes:?$/i.test(line));
}

function descriptionHtml(prose, includes) {
  const paragraphs = clean(prose)
    .split(/\n{2,}/)
    .map((block) => block.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((block) => `<p>${escapeHtml(block)}</p>`)
    .join("");
  const items = includesItems(includes);
  const list = items.length
    ? `<p><strong>Includes:</strong></p><ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
    : "";
  return `${paragraphs}${list}`;
}

function plainText(html) {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function metaDescription(text) {
  const cleaned = plainText(text);
  if (cleaned.length <= 155) return cleaned;
  const cut = cleaned.slice(0, 155);
  const sentence = cut.lastIndexOf(". ");
  if (sentence >= 80) return cut.slice(0, sentence + 1);
  const word = cut.lastIndexOf(" ");
  return `${(word > 80 ? cut.slice(0, word) : cut).trim()}…`;
}

function classify(name, prose) {
  const text = `${name} ${prose}`.toLowerCase();
  const christmasNamed = /\bchristmas\b|\bcandy cane\b|\bpeppermint\b/.test(text);
  const holidayOnly = /\bholiday\b/.test(name.toLowerCase()) && !/\bchristmas\b/.test(name.toLowerCase());
  let categorySlug = "gift-hampers";
  if (/\btree\b|\bspruce\b/.test(text)) categorySlug = "plants";
  else if (/\blil(?:y|ies)\b|\broses?\b|\bcarnations?\b|\bblooms?\b|\bbouquet\b|\bfloral\b/.test(text) && !/\bchocolate\b|\bbasket\b|\btower\b/.test(name.toLowerCase())) {
    categorySlug = "flower-bouquets";
  } else if (/\bstrawberr|\bchocolate covered|\bchocolate galore|\bpretzels\b|\boreo\b/.test(text) && !/\bbasket\b|\btower\b/.test(name.toLowerCase())) {
    categorySlug = "chocolates";
  }
  const additional = [];
  if (categorySlug === "flower-bouquets") additional.push("flowers");
  if (holidayOnly) additional.push("new-year", "christmas");
  else if (christmasNamed) additional.push("christmas");
  else additional.push("christmas");
  return { categorySlug, additionalCategorySlugs: [...new Set(additional)] };
}

function contentType(file) {
  const ext = file.toLowerCase().split(".").pop();
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  return "image/jpeg";
}

function unzipWorkbook() {
  const dir = join(tmpdir(), "christmas-newyear-2027-xlsx");
  mkdirSync(dir, { recursive: true });
  const zip = join(dir, "catalogue.zip");
  execFileSync("powershell", [
    "-NoProfile",
    "-Command",
    `Copy-Item -LiteralPath '${XLSX_PATH.replace(/'/g, "''")}' -Destination '${zip.replace(/'/g, "''")}' -Force; Expand-Archive -LiteralPath '${zip.replace(/'/g, "''")}' -DestinationPath '${dir.replace(/'/g, "''")}' -Force`,
  ]);
  return dir;
}

function imageByRow(dir) {
  const drawing = readFileSync(join(dir, "xl/drawings/drawing1.xml"), "utf8");
  const rels = readFileSync(join(dir, "xl/drawings/_rels/drawing1.xml.rels"), "utf8");
  const relMap = {};
  for (const match of rels.matchAll(/Id="(rId\d+)"[^>]*Target="([^"]+)"/g)) {
    relMap[match[1]] = match[2].replace("../media/", "");
  }
  const map = new Map();
  for (const block of drawing.split(/<xdr:(?:oneCellAnchor|twoCellAnchor)[\s>]/).slice(1)) {
    const row = Number((block.match(/<xdr:row>(\d+)<\/xdr:row>/) || [])[1]);
    const embed = (block.match(/r:embed="(rId\d+)"/) || [])[1] ?? "";
    const file = relMap[embed];
    if (!file || !Number.isInteger(row)) continue;
    const list = map.get(row) ?? [];
    list.push(file);
    map.set(row, list);
  }
  return map;
}

function readProducts(dir) {
  const wb = XLSX.readFile(XLSX_PATH, { cellDates: true });
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "", raw: true });
  const images = imageByRow(dir);
  const products = [];
  rows.forEach((row, index) => {
    const sku = clean(row[2]);
    if (!/^CH2026-\d+$/i.test(sku)) return;
    const name = clean(row[5]).replace(/\s+/g, " ");
    const prose = clean(row[3]);
    const includes = clean(row[4]);
    const price = money(row[7]);
    const vendorCost = money(row[6]);
    const { categorySlug, additionalCategorySlugs } = classify(name, prose);
    const description = descriptionHtml(prose, includes);
    products.push({
      row: index + 1,
      sku,
      name,
      slug: slugify(name),
      price,
      vendorCost,
      categorySlug,
      additionalCategorySlugs,
      description,
      seoTitle: `${name} | BlossomPot`,
      seoDescription: metaDescription(description),
      // The sheet anchors each photo one row below the product it shows.
      imageFiles: images.get(index + 1) ?? [],
    });
  });
  return { dir, products };
}

async function existing(doc, table, product) {
  const [bySlug, bySku] = await Promise.all([
    doc.send(new GetCommand({ TableName: table, Key: { PK: `PRODUCT#${product.slug}`, SK: "META" } })),
    doc.send(new GetCommand({ TableName: table, Key: { PK: `SKU#${product.sku.toLowerCase()}`, SK: "META" } })),
  ]);
  return {
    slugItem: bySlug.Item ?? null,
    skuItem: bySku.Item ?? null,
  };
}

async function main() {
  const extracted = unzipWorkbook();
  const { dir, products } = readProducts(extracted);
  const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region: REGION }), {
    marshallOptions: { removeUndefinedValues: true },
  });
  const s3 = new S3Client({ region: REGION });
  const plan = [];
  for (const product of products) {
    const tables = {};
    for (const table of TABLES) tables[table] = await existing(doc, table, product);
    plan.push({ ...product, tables });
  }
  const issues = plan.filter(
    (product) => !product.name || product.price == null || product.imageFiles.length === 0 || !product.description
  );
  console.log(
    JSON.stringify(
      {
        apply: APPLY,
        count: plan.length,
        issues: issues.map((product) => ({
          sku: product.sku,
          name: product.name,
          images: product.imageFiles,
          price: product.price,
        })),
        products: plan.map((product) => ({
          sku: product.sku,
          slug: product.slug,
          name: product.name,
          price: product.price,
          vendorCost: product.vendorCost,
          categorySlug: product.categorySlug,
          additionalCategorySlugs: product.additionalCategorySlugs,
          images: product.imageFiles,
          dev: product.tables["blossompot-products-dev"].slugItem ? "slug-exists" : "new",
          prod: product.tables["blossompot-products-prod"].slugItem ? "slug-exists" : "new",
          devSku: product.tables["blossompot-products-dev"].skuItem?.productSlug ?? null,
          prodSku: product.tables["blossompot-products-prod"].skuItem?.productSlug ?? null,
        })),
      },
      null,
      2
    )
  );
  if (!APPLY) return;
  if (issues.length) throw new Error("Refusing to write while a product is missing a name, price, image, or description.");

  const uploaded = new Map();
  for (const product of plan) {
    const urls = [];
    for (const [index, file] of product.imageFiles.entries()) {
      const ext = file.includes(".") ? file.slice(file.lastIndexOf(".")) : "";
      const suffix = product.imageFiles.length > 1 ? `-${index + 1}` : "";
      const key = `uploads/christmas-2027/${product.sku}/${product.sku}${suffix}${ext.toLowerCase()}`;
      const body = readFileSync(join(dir, "xl/media", file));
      await s3.send(
        new PutObjectCommand({
          Bucket: BUCKET,
          Key: key,
          Body: body,
          ContentType: contentType(file),
          CacheControl: "public, max-age=31536000",
        })
      );
      urls.push(`https://${CDN}/${key}`);
    }
    uploaded.set(product.sku, urls);
  }

  const ts = new Date().toISOString();
  const results = [];
  for (const table of TABLES) {
    for (const product of plan) {
      const found = product.tables[table];
      if (found.slugItem || found.skuItem) {
        results.push({
          table,
          sku: product.sku,
          status: "skipped",
          reason: found.slugItem ? "slug-exists" : "sku-exists",
        });
        continue;
      }
      const images = uploaded.get(product.sku) ?? [];
      const item = {
        PK: `PRODUCT#${product.slug}`,
        SK: "META",
        GSI1PK: `CATEGORY#${product.categorySlug}`,
        GSI1SK: `PRODUCT#${product.slug}`,
        slug: product.slug,
        name: product.name,
        description: product.description,
        price: product.price,
        vendorCost: product.vendorCost,
        currency: "USD",
        categorySlug: product.categorySlug,
        additionalCategorySlugs: product.additionalCategorySlugs,
        images,
        sku: product.sku,
        inventory: 200,
        tags: ["tf-usa", "christmas-2027", "fixed-price"],
        couponExcluded: true,
        published: true,
        seoTitle: product.seoTitle,
        seoDescription: product.seoDescription,
        importBatchId: "christmas-newyear-2027",
        createdAt: ts,
        updatedAt: ts,
      };
      await doc.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Put: {
                TableName: table,
                Item: item,
                ConditionExpression: "attribute_not_exists(PK)",
              },
            },
            {
              Put: {
                TableName: table,
                Item: {
                  PK: `SKU#${product.sku.toLowerCase()}`,
                  SK: "META",
                  sku: product.sku,
                  productSlug: product.slug,
                  importBatchId: "christmas-newyear-2027",
                },
                ConditionExpression: "attribute_not_exists(PK)",
              },
            },
          ],
        })
      );
      results.push({ table, sku: product.sku, slug: product.slug, status: "created", price: product.price });
    }
  }

  const report = {
    generatedAt: ts,
    workbook: XLSX_PATH,
    bucket: BUCKET,
    cdn: CDN,
    products: plan.map((product) => ({
      sku: product.sku,
      slug: product.slug,
      name: product.name,
      price: product.price,
      vendorCost: product.vendorCost,
      categorySlug: product.categorySlug,
      additionalCategorySlugs: product.additionalCategorySlugs,
      images: uploaded.get(product.sku) ?? [],
    })),
    results,
  };
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({ created: results.filter((row) => row.status === "created").length, skipped: results.filter((row) => row.status === "skipped").length }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

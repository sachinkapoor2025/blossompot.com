/**
 * Update the 26 TF USA products from the 2026 Google Sheet.
 * Uses "Final Price for website" as the selling price.
 * Images are matched by the spreadsheet drawing row, not by filename.
 *
 * DEV only unless TF_IMPORT_TARGET=prod and TF_IMPORT_ALLOW_PROD=1.
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { createRequire } from "module";
import { extname, join, resolve } from "path";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx");

const ROOT = resolve(process.cwd());
const TARGET = process.env.TF_IMPORT_TARGET === "prod" ? "prod" : "dev";
if (TARGET === "prod" && process.env.TF_IMPORT_ALLOW_PROD !== "1") {
  throw new Error("Refusing production import without TF_IMPORT_ALLOW_PROD=1");
}
const TABLE = TARGET === "prod" ? "blossompot-products-prod" : "blossompot-products-dev";
const BUCKET = process.env.TF_UPLOAD_BUCKET;
const CDN = (process.env.TF_CDN_DOMAIN ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "");
const XLSX_PATH = process.env.TF_XLSX_PATH;
const APPLY = process.env.TF_IMPORT_APPLY === "1";
if (!XLSX_PATH) throw new Error("TF_XLSX_PATH is required");
if (APPLY && (!BUCKET || !CDN)) throw new Error("TF_UPLOAD_BUCKET and TF_CDN_DOMAIN are required to apply");

const CATALOGS = [
  join(ROOT, "scripts/data/blossompot-catalog.json"),
  join(ROOT, "apps/api/src/data/blossompot-catalog.json"),
];

function clean(value) {
  return String(value ?? "")
    .replace(/\u200b/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .trim();
}

function oneLine(value) {
  return clean(value).replace(/\s+/g, " ").trim();
}

function money(value) {
  const match = String(value ?? "").replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  return Math.round(Number(match[1]) * 100) / 100;
}

function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function descriptionHtml(raw) {
  const text = clean(raw);
  if (!text) return "";
  return text
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      const bullets = lines.filter((line) => /^[•*-]\s+/.test(line));
      if (bullets.length === lines.length && lines.length > 0) {
        return `<ul>${lines
          .map((line) => `<li>${escapeHtml(line.replace(/^[•*-]\s+/, ""))}</li>`)
          .join("")}</ul>`;
      }
      return `<p>${lines.map((line) => escapeHtml(line)).join("<br>")}</p>`;
    })
    .join("");
}

function parseShipping(raw) {
  const text = clean(raw);
  if (/free\s*ship/i.test(text)) {
    return {
      shippingNote: text,
      shippingOptions: [{ label: "Free Shipping", price: 0 }],
      deliveryFee: 0,
    };
  }
  const options = [];
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || /^shipping cost:?$/i.test(trimmed)) continue;
    const match = trimmed.match(/^(.+?)\s*:\s*\$?\s*(\d+(?:\.\d+)?)\s*$/);
    if (!match) continue;
    const label = match[1].replace(/^shipping cost:\s*/i, "").trim();
    if (!label || /^shipping cost$/i.test(label)) continue;
    options.push({ label, price: money(match[2]) });
  }
  if (options.length > 0) {
    return {
      shippingNote: text,
      shippingOptions: options,
      deliveryFee: options.length === 1 ? options[0].price : undefined,
    };
  }
  const dollar = text.match(/\$\s*(\d+(?:\.\d+)?)/);
  return {
    shippingNote: text,
    shippingOptions: undefined,
    deliveryFee: dollar ? money(dollar[1]) : undefined,
  };
}

function anchors(drawingXml) {
  return drawingXml.split(/<xdr:(?:oneCellAnchor|twoCellAnchor)[\s>]/).slice(1).map((block) => {
    const row = Number((block.match(/<xdr:row>(\d+)<\/xdr:row>/) || [])[1]);
    const embed = (block.match(/r:embed="(rId\d+)"/) || [])[1] ?? "";
    return { row, embed };
  });
}

function imageRels(relsXml) {
  const map = {};
  for (const match of relsXml.matchAll(/Id="(rId\d+)"[^>]*Target="([^"]+)"/g)) {
    map[match[1]] = match[2].replace("../media/", "");
  }
  return map;
}

function sheetProducts(rows, kind, imageByRow) {
  const header = rows.findIndex((row) => String(row[0]).includes("S.No"));
  const products = [];
  rows.forEach((row, index) => {
    if (index <= header) return;
    const sku = String(row[2] ?? "").trim();
    if (!sku) return;
    const nameIndex = kind === "cakes" ? 5 : 4;
    const descriptionIndex = kind === "hampers" ? 7 : 8;
    const priceIndex = kind === "hampers" ? 10 : 11;
    const shipIndex = kind === "hampers" ? 9 : 10;
    const costIndex = kind === "hampers" ? 8 : 9;
    const name = oneLine(row[nameIndex]);
    const finalPrice = money(row[priceIndex]);
    const image = imageByRow.get(index);
    const issues = [];
    if (!name) issues.push("missing name");
    if (finalPrice == null) issues.push("missing final website price");
    if (!image) issues.push("unmatched image");
    const shipping = parseShipping(row[shipIndex]);
    if (shipping.deliveryFee == null && !shipping.shippingOptions?.length) issues.push("missing shipping");
    products.push({
      kind,
      sku,
      name,
      description: descriptionHtml(row[descriptionIndex] || row[kind === "hampers" ? 5 : 6]),
      price: finalPrice,
      vendorCost: money(row[costIndex]),
      ...shipping,
      imageFile: image,
      issues,
    });
  });
  return products;
}

const unzip = process.env.TF_UNZIP_DIR?.replace(/\\/g, "/");
if (!unzip) throw new Error("TF_UNZIP_DIR is required");
const wb = XLSX.readFile(XLSX_PATH, { cellDates: true });
const sheetDrawings = [
  ["Flowers", "flowers", "drawing1.xml", "drawing1.xml.rels"],
  ["Hampers", "hampers", "drawing2.xml", "drawing2.xml.rels"],
  ["Cake", "cakes", "drawing3.xml", "drawing3.xml.rels"],
];
const products = [];
for (const [sheet, kind, drawing, rels] of sheetDrawings) {
  const drawingXml = readFileSync(`${unzip}/xl/drawings/${drawing}`, "utf8");
  const relMap = imageRels(readFileSync(`${unzip}/xl/drawings/_rels/${rels}`, "utf8"));
  const imageByRow = new Map();
  for (const anchor of anchors(drawingXml)) {
    const file = relMap[anchor.embed];
    if (!file) continue;
    if (imageByRow.has(anchor.row)) throw new Error(`Multiple images on ${sheet} row ${anchor.row + 1}`);
    imageByRow.set(anchor.row, file);
  }
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, defval: "", raw: false });
  products.push(...sheetProducts(rows, kind, imageByRow));
}

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region: "us-east-1" }), {
  marshallOptions: { removeUndefinedValues: true },
});
const s3 = new S3Client({ region: "us-east-1" });
const summary = { updated: [], inserted: [], skipped: [], missingInDb: [] };

for (const product of products) {
  if (product.issues.length > 0) {
    summary.skipped.push({ sku: product.sku, issues: product.issues });
    continue;
  }
  const ext = extname(product.imageFile).toLowerCase();
  const relative = `uploads/tf-usa/${product.sku}/${product.sku}${ext}`;
  const publicFile = join(ROOT, "apps/web/public", relative);
  const cdnUrl = `https://${CDN}/${relative}`;
  const localImage = `${unzip}/xl/media/${product.imageFile}`;
  mkdirSync(join(ROOT, "apps/web/public/uploads/tf-usa", product.sku), { recursive: true });
  if (APPLY) copyFileSync(localImage, publicFile);

  product.relative = relative;
  product.localImage = localImage;
  product.cdnUrl = cdnUrl;

  const skuItem = await doc.send(
    new GetCommand({ TableName: TABLE, Key: { PK: `SKU#${product.sku.toLowerCase()}`, SK: "META" } })
  );
  const slug = skuItem.Item?.productSlug;
  if (!slug) {
    summary.missingInDb.push(product.sku);
    continue;
  }
  const current = await doc.send(
    new GetCommand({ TableName: TABLE, Key: { PK: `PRODUCT#${slug}`, SK: "META" } })
  );
  if (!current.Item) {
    summary.missingInDb.push(product.sku);
    continue;
  }
  if (APPLY) {
    const body = readFileSync(localImage);
    const contentType = ext === ".png" ? "image/png" : "image/jpeg";
    await s3.send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: relative,
        Body: body,
        ContentType: contentType,
        CacheControl: "public, max-age=31536000",
      })
    );
    const names = {
      "#name": "name",
      "#price": "price",
      "#desc": "description",
      "#images": "images",
      "#note": "shippingNote",
      "#updated": "updatedAt",
    };
    const values = {
      ":name": product.name,
      ":price": product.price,
      ":desc": product.description,
      ":images": [cdnUrl],
      ":note": product.shippingNote,
      ":updated": new Date().toISOString(),
      ":cost": product.vendorCost,
    };
    let update = "SET #name = :name, #price = :price, #desc = :desc, #images = :images, #note = :note, vendorCost = :cost, #updated = :updated";
    const remove = [];
    if (product.shippingOptions) {
      names["#options"] = "shippingOptions";
      values[":options"] = product.shippingOptions;
      update += ", #options = :options";
    } else remove.push("shippingOptions");
    if (product.deliveryFee != null) {
      names["#fee"] = "deliveryFee";
      values[":fee"] = product.deliveryFee;
      update += ", #fee = :fee";
    } else remove.push("deliveryFee");
    if (remove.length) update += ` REMOVE ${remove.join(", ")}`;
    await doc.send(
      new UpdateCommand({
        TableName: TABLE,
        Key: { PK: `PRODUCT#${slug}`, SK: "META" },
        UpdateExpression: update,
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
      })
    );
  }
  summary.updated.push({
    sku: product.sku,
    slug,
    name: product.name,
    category: product.kind,
    price: product.price,
    previousPrice: current.Item.price,
    shipping: product.shippingOptions ?? product.deliveryFee,
    image: APPLY ? cdnUrl : product.imageFile,
  });
}

if (APPLY) {
  const ready = products.filter((product) => product.issues.length === 0);
  for (const catalogPath of CATALOGS) {
    const data = JSON.parse(readFileSync(catalogPath, "utf8"));
    for (const product of ready) {
      const existing = (data.products ?? []).find((row) => row.sku === product.sku);
      if (!existing) throw new Error(`SKU ${product.sku} is not in ${catalogPath}`);
      existing.name = product.name;
      existing.description = product.description;
      existing.price = product.price;
      if (product.vendorCost != null) existing.vendorCost = product.vendorCost;
      existing.images = [`/${product.relative}`];
      existing.shippingNote = product.shippingNote;
      if (product.shippingOptions) existing.shippingOptions = product.shippingOptions;
      else delete existing.shippingOptions;
      if (product.deliveryFee != null) existing.deliveryFee = product.deliveryFee;
      else delete existing.deliveryFee;
      existing.couponExcluded = true;
      existing.currency = "USD";
      existing.published = true;
    }
    const tempOut = join(process.env.TEMP ?? ROOT, `blossompot-catalog-${catalogPath.includes("apps") ? "api" : "scripts"}.json`);
    writeFileSync(tempOut, `${JSON.stringify(data, null, 2)}\n`);
    copyFileSync(tempOut, catalogPath);
  }
}

console.log(JSON.stringify({ target: TARGET, apply: APPLY, table: TABLE, count: products.length, ...summary }, null, 2));

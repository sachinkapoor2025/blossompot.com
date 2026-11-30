import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  ANNIVERSARY_EMAIL_CONFIG,
  BIRTHDAY_EMAIL_CONFIG,
  BIRTHDAY_EMAIL_PRODUCTS,
  buildAnniversaryEmailHtml,
  buildBirthdayEmailHtml,
} from "./marketing-campaign-emails";

const PUBLIC_ANNIVERSARY_HTML = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../../../apps/web/public/email-templates/anniversary-gifts.html"
);
const PUBLIC_BIRTHDAY_HTML = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../../../apps/web/public/email-templates/birthday-gifts.html"
);

describe("anniversary marketing email", () => {
  it("includes subject-aligned headline, CTA, and anniversary collection links", () => {
    const html = buildAnniversaryEmailHtml();
    assert.equal(ANNIVERSARY_EMAIL_CONFIG.subject.length > 20, true);
    assert.match(html, /Celebrate Your Love Story/);
    assert.match(html, /Shop Anniversary Gifts/);
    assert.match(html, /https:\/\/www\.blossompot\.com\/anniversary-gifts/);
    assert.match(html, /{{unsubscribe}}/);
    assert.match(html, /https:\/\/www\.blossompot\.com\/logo\.png/);
    assert.match(html, /email-templates\/icons\/facebook\.png/);
    assert.match(html, /email-templates\/icons\/instagram\.png/);
    assert.match(html, /uploads\/editorial\/tile-anniversary\.jpg/);
    assert.match(html, /uploads\/editorial\/tile-bouquets\.jpg/);
    assert.match(html, /uploads\/editorial\/tile-cakes\.jpg/);
    assert.match(html, /uploads\/editorial\/tile-hampers\.jpg/);
    assert.doesNotMatch(html, /uploads\/catalog\//);
    assert.doesNotMatch(html, /16692603819/);
    assert.doesNotMatch(html, /\+1 \(669\) 260-3819/);
    assert.equal(
      readFileSync(PUBLIC_ANNIVERSARY_HTML, "utf8").replace(/\r\n/g, "\n"),
      html
    );
  });
});

describe("birthday marketing email", () => {
  it("uses catalogue products with Buy Now links and omits homepage banners", () => {
    const html = buildBirthdayEmailHtml();
    assert.equal(BIRTHDAY_EMAIL_CONFIG.includeHeroImage, false);
    assert.equal(BIRTHDAY_EMAIL_CONFIG.subject.length > 20, true);
    assert.match(html, /Make Their Birthday Bloom/);
    assert.match(html, /Shop Birthday Gifts/);
    assert.match(html, /https:\/\/www\.blossompot\.com\/birthday-gifts/);
    assert.match(html, /{{unsubscribe}}/);
    assert.match(html, /https:\/\/www\.blossompot\.com\/logo\.png/);
    assert.match(html, /email-templates\/icons\/facebook\.png/);
    assert.match(html, /email-templates\/icons\/instagram\.png/);
    assert.doesNotMatch(html, /banners\/home-banner/);
    assert.doesNotMatch(html, /banner-independence-day/);
    assert.doesNotMatch(html, /Shop Now/);
    assert.doesNotMatch(html, /uploads\/catalog\//);
    assert.doesNotMatch(html, /16692603819/);
    assert.doesNotMatch(html, /\+1 \(669\) 260-3819/);

    const productHrefs = new Set<string>();
    for (const product of BIRTHDAY_EMAIL_PRODUCTS) {
      const href = `https://www.blossompot.com/products/${product.slug}`;
      productHrefs.add(href);
      assert.match(html, new RegExp(product.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      assert.match(html, new RegExp(`\\$${product.price.toFixed(2)}`));
      assert.match(html, new RegExp(product.image.url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      const button = new RegExp(
        `href="${href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>\\s*Buy Now\\s*</a>`
      );
      assert.match(html, button);
    }
    assert.equal(productHrefs.size, BIRTHDAY_EMAIL_PRODUCTS.length);
    assert.equal(html.match(/>\s*Buy Now\s*</g)?.length, BIRTHDAY_EMAIL_PRODUCTS.length);
    assert.equal(readFileSync(PUBLIC_BIRTHDAY_HTML, "utf8").replace(/\r\n/g, "\n"), html);
  });

  it("serves product photographs from the Dev host without moving Buy Now links", () => {
    const dev = "https://dev.dsjdlmcsa1pdc.amplifyapp.com";
    const html = buildBirthdayEmailHtml(BIRTHDAY_EMAIL_CONFIG, { assetOrigin: dev });
    for (const product of BIRTHDAY_EMAIL_PRODUCTS) {
      assert.match(html, new RegExp(`src="${dev}/email-templates/products/${product.slug}\\.jpg"`));
      assert.match(html, new RegExp(`href="https://www\\.blossompot\\.com/products/${product.slug}"`));
      assert.doesNotMatch(html, new RegExp(`src="https://www\\.blossompot\\.com/email-templates/products/${product.slug}\\.jpg"`));
    }
    assert.match(html, /src="https:\/\/www\.blossompot\.com\/logo\.png"/);
    assert.doesNotMatch(html, /localhost/);
    assert.doesNotMatch(html, /src="http:/);
    assert.equal(buildBirthdayEmailHtml(BIRTHDAY_EMAIL_CONFIG, { assetOrigin: "http://localhost:3000" }).includes("localhost"), false);
  });

  it("matches published catalogue name, description, and price", () => {
    const catalogPath = join(
      dirname(fileURLToPath(import.meta.url)),
      "../../../../apps/api/src/data/blossompot-catalog.json"
    );
    const catalog = JSON.parse(readFileSync(catalogPath, "utf8")) as {
      products: { slug: string; name: string; description: string; price: number; currency: string; published: boolean }[];
    };
    for (const product of BIRTHDAY_EMAIL_PRODUCTS) {
      const row = catalog.products.find((item) => item.slug === product.slug);
      assert.ok(row, product.slug);
      assert.equal(row.published, true);
      assert.equal(row.name, product.name);
      assert.equal(row.description, product.description);
      assert.equal(row.price, product.price);
      assert.equal(row.currency, "USD");
    }
  });
});

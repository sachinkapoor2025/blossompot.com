import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

function source(relativePath: string): string {
  return readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

describe("listing gallery probes", () => {
  it("waits for visibility on category, shop, and related-product cards", () => {
    const grids = [
      "components/ProductGrid.tsx",
      "components/LocationFilteredProducts.tsx",
      "components/RelatedProducts.tsx",
    ];
    for (const file of grids) {
      assert.match(source(file), /loadGalleryWhenVisible/, file);
    }
  });

  it("renders the product page before related products resolve", () => {
    const page = source("app/products/[slug]/page.tsx");
    const related = source("components/RelatedProducts.tsx");
    assert.equal(page.includes("await loadRelatedProducts"), false);
    assert.match(page, /<RelatedProducts /);
    assert.match(related, /\/api\/related-products/);
    assert.match(related, /You might also like/);
    assert.match(related, /loadGalleryWhenVisible/);
  });

  it("keeps extra gallery frames behind shopper intent and skips a separate probe download", () => {
    const rotator = source("components/ProductImageRotator.tsx");
    const gallery = source("components/ProductImageGallery.tsx");
    const card = source("components/HomeProductCard.tsx");
    assert.match(rotator, /loadWhenVisible && !galleryReady/);
    assert.match(rotator, /rootMargin: "80px", threshold: 0\.15/);
    assert.match(rotator, /TINY_DELIVERED_EDGE_PX/);
    assert.match(gallery, /TINY_DELIVERED_EDGE_PX/);
    assert.doesNotMatch(rotator, /new Image\(\)/);
    assert.doesNotMatch(rotator, /STOREFRONT_PROBE_WIDTH/);
    assert.doesNotMatch(gallery, /new Image\(\)/);
    assert.doesNotMatch(gallery, /STOREFRONT_PROBE_WIDTH/);
    assert.match(gallery, /fetchPriority=\{selected === 0 \? "high" : "auto"\}/);
    assert.doesNotMatch(rotator, /setSeen\(true\)/);
    assert.doesNotMatch(card, /onPointerDown/);
    assert.match(card, /onMouseEnter=\{\(\) => setGalleryEngaged\(true\)\}/);
    assert.match(card, /galleryEngaged=\{galleryEngaged\}/);
    assert.match(card, /prefetch=\{false\}/);
  });
});

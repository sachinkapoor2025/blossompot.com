import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { productAllowedInCategory } from "./catalog-placement";

describe("productAllowedInCategory", () => {
  it("keeps solo flowers and cakes on their pages", () => {
    assert.equal(
      productAllowedInCategory("flowers", {
        slug: "red-roses",
        name: "Red Roses",
        categorySlug: "flowers",
        price: 49.99,
        images: ["https://example.com/roses.jpg"],
      }),
      true
    );
    assert.equal(
      productAllowedInCategory("cakes", {
        slug: "chocolate-cake",
        name: "Chocolate Cake",
        categorySlug: "cakes",
        price: 39.99,
        images: ["https://example.com/cake.jpg"],
      }),
      true
    );
  });

  it("hides photographed flower-and-cake gifts from flowers and cakes pages", () => {
    const combo = {
      slug: "chocolate-cake-and-red-roses",
      name: "Chocolate Cake And Red Roses",
      categorySlug: "cakes",
      price: 90.49,
      images: ["https://example.com/combo.jpg"],
    };
    assert.equal(productAllowedInCategory("cakes", combo), false);
    assert.equal(productAllowedInCategory("flowers", combo), false);
    assert.equal(productAllowedInCategory("flower-bouquets", combo), false);
  });

  it("hides dedicated flower-cake-combos from flowers and cakes pages", () => {
    const combo = {
      slug: "pink-purple-elegance-with-red-velvet-chocolate-cake",
      name: "Pink & Purple Elegance with Red Velvet Chocolate Cake",
      categorySlug: "flower-cake-combos",
      price: 182.98,
      images: ["https://example.com/tf-combo.jpg"],
    };
    assert.equal(productAllowedInCategory("cakes", combo), false);
    assert.equal(productAllowedInCategory("flowers", combo), false);
    assert.equal(productAllowedInCategory("birthday-gifts", combo), true);
  });
});

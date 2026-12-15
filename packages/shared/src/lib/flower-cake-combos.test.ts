import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  featuredGiftCombos,
  flowerCakeCombos,
  isFlowerCakeComboCatalogProduct,
  photographedFlowerCakeProducts,
  shouldHideFlowerCakeComboFromCategory,
  type FlowerCakeComboProduct,
} from "./flower-cake-combos";

function item(
  slug: string,
  categorySlug: string,
  overrides: Partial<FlowerCakeComboProduct> = {}
): FlowerCakeComboProduct {
  return {
    slug,
    name: overrides.name ?? slug,
    price: overrides.price ?? 20,
    categorySlug,
    images: [`https://example.com/${slug}.jpg`],
    inventory: 4,
    currency: "USD",
    vendorSlug: "blossompot",
    ...overrides,
  };
}

describe("flower and cake combos", () => {
  it("pairs one flower with one cake from the same vendor", () => {
    const combos = flowerCakeCombos([
      item("red-roses", "flowers", { name: "Red Roses", price: 30, compareAtPrice: 40 }),
      item("carrot-cake", "cakes", { name: "Carrot Cake", price: 25 }),
      item("cookie-box", "gift-hampers", { name: "Cookie Box", price: 18 }),
    ]);
    assert.equal(combos.length, 1);
    assert.equal(combos[0]?.name, "Red Roses and Carrot Cake");
    assert.equal(combos[0]?.price, 55);
    assert.equal(combos[0]?.compareAtPrice, 65);
    assert.deepEqual(
      combos[0]?.components.map((component) => component.slug),
      ["red-roses", "carrot-cake"]
    );
    assert.equal(combos[0]?.components[0]?.image, "https://example.com/red-roses.jpg");
    assert.equal(combos[0]?.components[1]?.image, "https://example.com/carrot-cake.jpg");
  });

  it("treats bouquets as the flower half", () => {
    const combos = flowerCakeCombos([
      item("blush-bloom", "flower-bouquets", { name: "Blush Bloom Bouquet" }),
      item("velvet", "cakes", { name: "Red Velvet Cake" }),
    ]);
    assert.equal(combos.length, 1);
    assert.equal(combos[0]?.components[0]?.slug, "blush-bloom");
    assert.equal(combos[0]?.components[1]?.slug, "velvet");
  });

  it("keeps each pair inside one vendor", () => {
    const combos = flowerCakeCombos([
      item("bp-roses", "flowers", { vendorSlug: "blossompot", name: "BP Roses" }),
      item("fnp-cake", "cakes", { vendorSlug: "fnp", name: "FNP Cake" }),
      item("fnp-roses", "flowers", { vendorSlug: "fnp", name: "FNP Roses" }),
      item("bp-cake", "cakes", { vendorSlug: "blossompot", name: "BP Cake" }),
    ]);
    assert.deepEqual(
      combos.map((combo) => combo.components.map((component) => component.slug)),
      [
        ["fnp-roses", "fnp-cake"],
        ["bp-roses", "bp-cake"],
      ]
    );
  });

  it("repeats the shorter side so every flower and every cake is used", () => {
    const combos = flowerCakeCombos([
      item("rose-a", "flowers"),
      item("rose-b", "flowers"),
      item("rose-c", "flowers"),
      item("cake-a", "cakes"),
      item("cake-b", "cakes"),
    ]);
    assert.deepEqual(
      combos.map((combo) => combo.components.map((component) => component.slug)),
      [
        ["rose-a", "cake-a"],
        ["rose-b", "cake-b"],
        ["rose-c", "cake-a"],
      ]
    );
  });

  it("covers extra cakes when cakes outnumber flowers", () => {
    const combos = flowerCakeCombos([
      item("rose-a", "flowers"),
      item("cake-a", "cakes"),
      item("cake-b", "cakes"),
    ]);
    assert.deepEqual(
      combos.map((combo) => combo.components.map((component) => component.slug)),
      [
        ["rose-a", "cake-a"],
        ["rose-a", "cake-b"],
      ]
    );
  });

  it("lists photographed flower-and-cake gifts ahead of the other pairs", () => {
    const products = [
      item("salted-caramel-cake-with-vibrant-roses-gift", "cakes", {
        name: "Salted Caramel Cake With Vibrant Roses Gift",
      }),
      item("plain-roses", "flowers", { name: "Classic Roses" }),
      item("chocolate-cake-and-red-roses", "cakes", { name: "Chocolate Cake And Red Roses" }),
      item("carrot", "cakes", { name: "Carrot Cake" }),
      item("no-photo", "cakes", { name: "Orchid Cake", images: [] }),
    ];
    assert.deepEqual(
      photographedFlowerCakeProducts(products).map((product) => product.slug),
      ["chocolate-cake-and-red-roses", "salted-caramel-cake-with-vibrant-roses-gift"]
    );
    assert.deepEqual(
      flowerCakeCombos(products).map((combo) => combo.components.map((component) => component.slug)),
      [["plain-roses", "carrot"]]
    );
  });

  it("skips products that already combine flowers and cake", () => {
    const combos = flowerCakeCombos([
      item("roses", "flowers", { name: "Classic Roses" }),
      item("mixed", "cakes", { name: "Chocolate Cake And Red Roses" }),
      item("plain", "cakes", { name: "Carrot Cake" }),
      item("with-cake", "flowers", { name: "Roses and Cake Bundle" }),
    ]);
    assert.deepEqual(
      combos.map((combo) => combo.components.map((component) => component.slug)),
      [["roses", "plain"]]
    );
  });

  it("does not mix currencies", () => {
    const combos = flowerCakeCombos([
      item("roses", "flowers", { currency: "USD", price: 10 }),
      item("inr-cake", "cakes", { currency: "INR", price: 800 }),
      item("usd-cake", "cakes", { currency: "USD", price: 15 }),
    ]);
    assert.equal(combos.length, 1);
    assert.equal(combos[0]?.currency, "USD");
    assert.equal(combos[0]?.price, 25);
    assert.equal(combos[0]?.components[1]?.slug, "usd-cake");
  });

  it("leaves festival sweets and wine-and-rose bundles off the grid", () => {
    const combos = flowerCakeCombos([
      item("roses", "flowers", { name: "Red Roses" }),
      item("diyas", "flowers", { name: "Floral Diyas With Greeting Card And Kaju Katli" }),
      item("wine", "flower-bouquets", { name: "Chardonnay N Roses Combo" }),
      item("cake", "cakes", { name: "Carrot Cake" }),
    ]);
    assert.deepEqual(
      combos.map((combo) => combo.components.map((component) => component.slug)),
      [["roses", "cake"]]
    );
  });

  it("builds the three UsaRakhi showcase cards from catalog products", () => {
    const combos = featuredGiftCombos([
      item("50-red-roses", "flower-bouquets", { name: "50 Red Roses", price: 88.99 }),
      item("anniversary-triple-chocolate-enrobed-brownie-cake", "cakes", {
        name: "Anniversary Triple Chocolate Enrobed Brownie Cake",
        price: 60.99,
      }),
      item("pop-fizz-sparkling-rose-wine-and-women-fragrance-gift-hamper", "gift-hampers", {
        name: "Pop Fizz Sparkling Rose Wine and Women Fragrance Gift Hamper",
        price: 65.49,
      }),
    ]);
    assert.deepEqual(
      combos.map((combo) => [combo.slug, combo.name, combo.price]),
      [
        ["flower-and-cake-combo", "Flower & Cake Gift Combo", 149.98],
        ["cake-and-hamper-combo", "Cake & Hamper Gift Combo", 126.48],
        ["flower-and-hamper-combo", "Flower & Hamper Gift Combo", 154.48],
      ]
    );
    assert.equal(combos[0]?.components[0]?.slug, "50-red-roses");
    assert.equal(combos[1]?.components[0]?.image, "https://example.com/anniversary-triple-chocolate-enrobed-brownie-cake.jpg");
  });

  it("ignores unpublished products and duplicate slugs", () => {
    const combos = flowerCakeCombos([
      item("roses", "flowers", { name: "First" }),
      item("roses", "flowers", { name: "Duplicate", price: 99 }),
      item("hidden", "cakes", { published: false }),
      item("cake", "cakes"),
    ]);
    assert.equal(combos.length, 1);
    assert.equal(combos[0]?.components[0]?.name, "First");
    assert.equal(combos[0]?.components[1]?.slug, "cake");
  });

  it("flags dedicated and photographed combos for solo flower and cake pages", () => {
    const photographed = item("chocolate-cake-and-red-roses", "cakes", {
      name: "Chocolate Cake And Red Roses",
    });
    const dedicated = item("pink-purple-elegance-with-red-velvet-chocolate-cake", "flower-cake-combos", {
      name: "Pink & Purple Elegance with Red Velvet Chocolate Cake",
    });
    const soloCake = item("grand-vanilla-cake", "cakes", { name: "Grand Vanilla Cake" });

    assert.equal(isFlowerCakeComboCatalogProduct(photographed), true);
    assert.equal(isFlowerCakeComboCatalogProduct(dedicated), true);
    assert.equal(isFlowerCakeComboCatalogProduct(soloCake), false);

    assert.equal(shouldHideFlowerCakeComboFromCategory("cakes", photographed), true);
    assert.equal(shouldHideFlowerCakeComboFromCategory("flowers", dedicated), true);
    assert.equal(shouldHideFlowerCakeComboFromCategory("cakes", soloCake), false);
    assert.equal(shouldHideFlowerCakeComboFromCategory("birthday-gifts", photographed), false);
  });
});

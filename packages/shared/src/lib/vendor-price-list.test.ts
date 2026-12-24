import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildVendorPriceLists, filterVendorPriceLists } from "./vendor-price-list";

const vendors = [
  { vendorSlug: "blossompot", vendorName: "BlossomPot" },
  { vendorSlug: "orange-county", vendorName: "Orange County" },
  { vendorSlug: "fnp", vendorName: "FNP" },
];

describe("vendor price lists", () => {
  it("keeps each vendor's price on that vendor's own list", () => {
    const lists = buildVendorPriceLists(vendors, [
      {
        slug: "bp-rose",
        name: "Red Rose Bouquet",
        description: "Twelve red roses",
        price: 49,
        currency: "USD",
        vendorSlug: "blossompot",
        categorySlug: "flowers",
      },
      {
        slug: "oc-rose",
        name: "Red Rose Bouquet",
        description: "Orange County roses",
        price: 62,
        currency: "USD",
        vendorSlug: "orange-county",
        categorySlug: "flowers",
      },
    ]);

    assert.deepEqual(
      lists.map((list) => list.vendorSlug),
      ["blossompot", "orange-county", "fnp"]
    );
    const blossompot = lists.find((list) => list.vendorSlug === "blossompot");
    const orange = lists.find((list) => list.vendorSlug === "orange-county");
    const fnp = lists.find((list) => list.vendorSlug === "fnp");
    assert.equal(blossompot?.products.length, 1);
    assert.equal(blossompot?.products[0]?.price, 49);
    assert.equal(blossompot?.products[0]?.vendorName, "BlossomPot");
    assert.equal(orange?.products[0]?.price, 62);
    assert.equal(fnp?.products.length, 0);
    assert.match(blossompot?.products[0]?.productDetails ?? "", /Also offered by Orange County/);
    assert.doesNotMatch(blossompot?.products[0]?.productDetails ?? "", /62/);
    assert.doesNotMatch(orange?.products[0]?.productDetails ?? "", /49/);
  });

  it("filters by vendor name and product name without mixing lists", () => {
    const lists = buildVendorPriceLists(vendors, [
      { slug: "bp-rose", name: "Red Rose Bouquet", price: 49, vendorSlug: "blossompot" },
      { slug: "oc-rose", name: "Red Rose Bouquet", price: 62, vendorSlug: "orange-county" },
      { slug: "oc-cake", name: "Chocolate Cake", price: 35, vendorSlug: "orange-county" },
    ]);

    const byVendor = filterVendorPriceLists(lists, { vendorName: "orange" });
    assert.deepEqual(
      byVendor.map((list) => list.vendorSlug),
      ["orange-county"]
    );
    assert.equal(byVendor[0]?.products.length, 2);

    const byProduct = filterVendorPriceLists(lists, { productName: "rose" });
    assert.deepEqual(
      byProduct.map((list) => [list.vendorSlug, list.products.map((product) => product.price)]),
      [
        ["blossompot", [49]],
        ["orange-county", [62]],
      ]
    );
  });

  it("shows product details as plain text", () => {
    const lists = buildVendorPriceLists(vendors, [
      {
        slug: "bp-bloom",
        name: "Blush Bouquet",
        description: "<p>Blush &amp; Bloom</p><ul><li>Pink roses</li></ul>",
        price: 66,
        vendorSlug: "blossompot",
      },
    ]);
    assert.equal(lists[0]?.products[0]?.productDetails, "Blush & Bloom Pink roses");
  });

  it("uses the updated price from the same vendor row", () => {
    const before = buildVendorPriceLists(vendors, [
      { slug: "bp-rose", name: "Red Rose Bouquet", price: 49, vendorSlug: "blossompot" },
    ]);
    const after = buildVendorPriceLists(vendors, [
      { slug: "bp-rose", name: "Red Rose Bouquet", price: 54, vendorSlug: "blossompot" },
    ]);
    assert.equal(before[0]?.products[0]?.price, 49);
    assert.equal(after[0]?.products[0]?.price, 54);
  });
});

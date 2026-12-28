import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cartTax, convertCartItemsToCurrency, productTaxPercent } from "../currency";
import type { CartItem } from "../schemas/cart";

describe("product tax", () => {
  it("charges the tax percent on the product price", () => {
    assert.equal(cartTax([{ price: 100, quantity: 1, taxPercent: 8 }]), 8);
    assert.equal(cartTax([{ price: 100, quantity: 2, taxPercent: 8 }]), 16);
  });

  it("ignores lines without a positive tax percent", () => {
    assert.equal(
      cartTax([
        { price: 100, quantity: 1 },
        { price: 50, quantity: 3, taxPercent: 0 },
        { price: 25, quantity: 1, taxPercent: 8 },
      ]),
      2
    );
    assert.equal(productTaxPercent(undefined), 0);
    assert.equal(productTaxPercent(0), 0);
    assert.equal(productTaxPercent(-5), 0);
  });

  it("does not tax add-ons", () => {
    const line: CartItem = {
      productSlug: "bouquet",
      name: "Bouquet",
      price: 100,
      currency: "USD",
      quantity: 1,
      taxPercent: 8,
      addons: [{ id: "choc", name: "Chocolate", price: 20, quantity: 1 }],
    };
    assert.equal(cartTax([line]), 8);
  });

  it("keeps the tax percent after currency conversion", () => {
    const [line] = convertCartItemsToCurrency(
      [{ productSlug: "bouquet", name: "Bouquet", price: 100, currency: "USD", quantity: 1, taxPercent: 8 }],
      "INR",
      90
    );
    assert.equal(cartTax([line!], "INR"), 720);
  });
});

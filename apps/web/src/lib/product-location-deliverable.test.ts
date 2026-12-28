import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { productPageLocationAllowsPurchase } from "./product-location-deliverable";

const rose = { slug: "50-red-roses", vendorSlug: "fnp" };

describe("product page location purchase", () => {
  it("keeps an in-stock product purchasable when only the country is selected", () => {
    assert.equal(
      productPageLocationAllowsPurchase({
        locationSet: true,
        checking: false,
        postalCode: "",
        countryCode: "US",
        vendorSlugs: [],
        serviceable: true,
        product: rose,
      }),
      true
    );
  });

  it("requires the product vendor after a ZIP check", () => {
    assert.equal(
      productPageLocationAllowsPurchase({
        locationSet: true,
        checking: false,
        postalCode: "92612",
        countryCode: "US",
        vendorSlugs: ["blossompot", "fnp"],
        serviceable: true,
        product: rose,
      }),
      true
    );
    assert.equal(
      productPageLocationAllowsPurchase({
        locationSet: true,
        checking: false,
        postalCode: "92612",
        countryCode: "US",
        vendorSlugs: ["blossompot"],
        serviceable: true,
        product: rose,
      }),
      false
    );
  });

  it("blocks purchase when the ZIP check failed", () => {
    assert.equal(
      productPageLocationAllowsPurchase({
        locationSet: true,
        checking: false,
        postalCode: "92612",
        countryCode: "US",
        vendorSlugs: [],
        serviceable: null,
        checkError: "Could not check this location",
        product: rose,
      }),
      false
    );
  });
});

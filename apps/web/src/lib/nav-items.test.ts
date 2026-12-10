import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { navItems } from "./site";

describe("main navigation", () => {
  it("places Hampers after Valentine's and Flower & Cake Combo after Hampers", () => {
    const labels = navItems.map((item) => item.label);
    assert.deepEqual(labels, [
      "Home",
      "Flowers",
      "Bouquets",
      "Cakes",
      "Birthday",
      "Anniversary",
      "Christmas",
      "New Year",
      "Valentine's",
      "Hampers",
      "Flower & Cake Combo",
    ]);
    assert.equal(labels.includes("Combos to USA"), false);
    assert.equal(labels.some((label) => label.toLowerCase().includes("combo to usa")), false);

    const christmas = navItems.find((item) => item.label === "Christmas");
    const newYear = navItems.find((item) => item.label === "New Year");
    const valentines = navItems.find((item) => item.label === "Valentine's");
    const hampers = navItems.find((item) => item.label === "Hampers");
    const flowerCake = navItems.find((item) => item.label === "Flower & Cake Combo");
    assert.equal(christmas?.href, "/christmas-gifts");
    assert.equal(newYear?.href, "/new-year-gifts");
    assert.equal(valentines?.href, "/valentines-day-gifts");
    assert.equal(hampers?.href, "/hampers-to-usa");
    assert.equal(hampers && "category" in hampers ? hampers.category : undefined, "gift-hampers");
    assert.equal(flowerCake?.href, "/flower-cake-combos-to-usa");
    assert.ok(labels.indexOf("Christmas") === labels.indexOf("New Year") - 1);
    assert.ok(labels.indexOf("New Year") === labels.indexOf("Valentine's") - 1);
    assert.ok(labels.indexOf("Valentine's") === labels.indexOf("Hampers") - 1);
    assert.ok(labels.indexOf("Hampers") === labels.indexOf("Flower & Cake Combo") - 1);
  });
});

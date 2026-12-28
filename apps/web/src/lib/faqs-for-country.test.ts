import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { faqsForCountry } from "./faqs-for-country";

describe("faqsForCountry", () => {
  it("uses USA-only delivery timing for every storefront country", () => {
    const uk = faqsForCountry("GB");
    const timing = uk.find((item) => item.q === "How long does delivery take?");
    assert.ok(timing);
    assert.match(timing.a, /United States address/);
    assert.match(timing.a, /\$18/);
    assert.match(timing.a, /\$16/);
    assert.match(timing.a, /Same-day delivery is not available/);
    assert.doesNotMatch(timing.a, /worldwide/i);
  });

  it("uses US recipient-address timing copy for the USA", () => {
    const us = faqsForCountry("US");
    const timing = us.find((item) => item.q === "How long does delivery take?");
    assert.ok(timing);
    assert.match(timing.a, /United States address/);
    assert.match(timing.a, /Same-day delivery is not available/);
    assert.doesNotMatch(timing.a, /worldwide/i);
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  GIFTING_MARKETING_EMAIL_CONFIG,
  GIFTING_MARKETING_EMAIL_SUBJECT,
  buildGiftingMarketingEmailHtml,
} from "./gifting-marketing-email";

describe("gifting marketing email", () => {
  it("includes hero, three categories, worldwide CTA, featured product, and unsubscribe", () => {
    const html = buildGiftingMarketingEmailHtml();
    assert.equal(GIFTING_MARKETING_EMAIL_SUBJECT.length > 20, true);
    assert.match(html, /Send a Gift They&#39;ll Never Forget/);
    assert.match(html, /Shop Now/);
    assert.match(html, /https:\/\/www\.blossompot\.com\/flowers/);
    assert.match(html, /https:\/\/www\.blossompot\.com\/cakes/);
    assert.match(html, /https:\/\/www\.blossompot\.com\/gift-hampers/);
    assert.match(html, /Send a Surprise Anywhere in the World/);
    assert.match(html, /200\+ countries worldwide/);
    assert.match(html, /Send a Gift/);
    assert.match(html, /Garden Romance Premium/);
    assert.match(html, /Meant To Be Bouquet Deluxe/);
    assert.match(html, /The CONGRATS Cake/);
    assert.match(html, /Elegant Rose Indulgence Hamper/);
    assert.match(html, /\$89\.49/);
    assert.match(html, /\$68\.49/);
    assert.match(html, /\$82\.49/);
    assert.match(html, /https:\/\/www\.blossompot\.com\/products\/garden-romance-premium/);
    assert.match(html, /https:\/\/www\.blossompot\.com\/products\/meant-to-be-bouquet-deluxe/);
    assert.match(html, /https:\/\/www\.blossompot\.com\/products\/the-congrats-cake/);
    assert.match(html, /https:\/\/www\.blossompot\.com\/products\/elegant-rose-indulgence-hamper/);
    assert.match(html, /email-templates\/products\/garden-romance-premium\.jpg/);
    assert.doesNotMatch(html, /banners\/home-banner/);
    assert.doesNotMatch(html, /banner-independence-day/);
    assert.doesNotMatch(html, /cloudfront\.net/);
    assert.doesNotMatch(html, /uploads\/catalog\//);
    assert.match(html, /{{unsubscribe}}/);
    assert.match(html, /support@blossompot\.com/);
    assert.doesNotMatch(html, /16692603819/);
    assert.doesNotMatch(html, /<script/i);
  });

  it("allows hero and featured overrides without changing other defaults", () => {
    const html = buildGiftingMarketingEmailHtml({
      hero: { ...GIFTING_MARKETING_EMAIL_CONFIG.hero, headline: "Limited Spring Offer" },
      featured: { ...GIFTING_MARKETING_EMAIL_CONFIG.featured, name: "Pink Rose Bouquet", priceLabel: "" },
    });
    assert.match(html, /Limited Spring Offer/);
    assert.match(html, /Pink Rose Bouquet/);
    assert.doesNotMatch(html, /\$49\.99/);
  });
});

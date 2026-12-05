import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CHRISTMAS_CAMPAIGN,
  CHRISTMAS_CAMPAIGN_EMPTY_MARKER,
  buildChristmasCampaignEmailHtml,
  christmasCampaignCanSend,
  selectSeasonalCampaignProducts,
  type SeasonalCampaignProductInput,
} from "./seasonal-campaign";
import { ANNIVERSARY_EMAIL_CONFIG, BIRTHDAY_EMAIL_CONFIG } from "./marketing-campaign-emails";

function product(overrides: SeasonalCampaignProductInput): SeasonalCampaignProductInput {
  return {
    slug: "christmas-hamper",
    name: "Christmas Hamper",
    price: 48.5,
    currency: "USD",
    images: ["https://static-assets-prod.fnp.com/images/pr/usa/m/christmas-hamper.jpg"],
    categorySlug: "celebration-gifts",
    tags: ["fnp-usa-import"],
    published: true,
    inventory: 12,
    ...overrides,
  };
}

describe("Christmas campaign product selection", () => {
  const catalog: SeasonalCampaignProductInput[] = [
    product({}),
    product({
      slug: "appetizing-treats-christmas-hamper",
      name: "Appetizing Treats Christmas Hamper",
      price: 79,
      images: ["https://cdn.example.com/christmas-hamper.jpg"],
    }),
    product({
      slug: "birthday-blooms",
      name: "Birthday Blooms",
      categorySlug: "flowers",
      images: ["https://cdn.example.com/birthday.jpg"],
    }),
    product({
      slug: "anniversary-roses",
      name: "Anniversary Roses",
      categorySlug: "flowers",
      images: ["https://cdn.example.com/anniversary.jpg"],
    }),
    product({
      slug: "classic-cake",
      name: "Classic Celebration Cake",
      categorySlug: "cakes",
      images: ["https://cdn.example.com/cake.jpg"],
    }),
    product({
      slug: "red-roses",
      name: "Red Roses",
      categorySlug: "flowers",
      images: ["https://cdn.example.com/roses.jpg"],
    }),
    product({
      slug: "hidden-poinsettia",
      name: "Poinsettia Plant",
      categorySlug: "plants",
      additionalCategorySlugs: ["christmas"],
      images: ["https://cdn.example.com/poinsettia.jpg"],
    }),
    product({
      slug: "tagged-wreath",
      name: "Evergreen Wreath",
      occasion: "Christmas",
      images: ["https://cdn.example.com/wreath.jpg"],
    }),
    product({
      slug: "sold-out-christmas-cake",
      name: "Sold Out Christmas Cake",
      inventory: 0,
      images: ["https://cdn.example.com/sold-out.jpg"],
    }),
    product({
      slug: "draft-christmas-box",
      name: "Draft Christmas Box",
      published: false,
      images: ["https://cdn.example.com/draft.jpg"],
    }),
    product({
      slug: "christmas-birthday-cake",
      name: "Christmas Birthday Cake",
      images: ["https://cdn.example.com/mixed.jpg"],
    }),
    product({ slug: "christmas-hamper" }),
  ];

  it("keeps Christmas products and drops birthday, anniversary, and general gifts", () => {
    const selected = selectSeasonalCampaignProducts(catalog, "christmas");
    const slugs = selected.map((card) => card.slug);
    assert.deepEqual(slugs, [
      "christmas-hamper",
      "appetizing-treats-christmas-hamper",
      "hidden-poinsettia",
      "tagged-wreath",
    ]);
    assert.equal(new Set(slugs).size, slugs.length);
    assert.equal(selected[0]?.priceLabel, "$48.50");
    assert.equal(selected[0]?.href, "https://www.blossompot.com/products/christmas-hamper");
    assert.equal(selected[0]?.imageUrl.startsWith("https://"), true);
  });

  it("returns no products for a season that is not active yet", () => {
    assert.deepEqual(selectSeasonalCampaignProducts(catalog, "diwali"), []);
  });

  it("stops at eight products", () => {
    const many = Array.from({ length: 10 }, (_, index) =>
      product({
        slug: `christmas-gift-${index}`,
        name: `Christmas Gift ${index}`,
        images: [`https://cdn.example.com/${index}.jpg`],
      })
    );
    assert.equal(selectSeasonalCampaignProducts(many, "christmas").length, 8);
  });
});

describe("Christmas campaign email", () => {
  const cards = selectSeasonalCampaignProducts(
    [
      product({
        slug: "deluxe-christmas-chocolates",
        name: "Deluxe Christmas Chocolates",
        price: 64,
        images: ["https://cdn.example.com/chocolates.jpg"],
      }),
    ],
    "christmas"
  );

  it("renders the festive email without product names or prices", () => {
    const html = buildChristmasCampaignEmailHtml(cards);
    assert.match(html, /Make This Christmas Extra Special!/);
    assert.match(html, /Spread happiness and festive cheer/);
    assert.match(html, /Shop Christmas Collection/);
    assert.match(html, /www\.blossompot\.com/);
    assert.match(html, /\{\{unsubscribe\}\}/);
    assert.match(html, /max-width: 620px/);
    assert.match(html, /seasonal-campaign:christmas/);
    assert.equal(christmasCampaignCanSend(html), true);
    assert.doesNotMatch(html, /Deluxe Christmas Chocolates/);
    assert.doesNotMatch(html, /\$64\.00/);
    assert.doesNotMatch(html, /chocolates\.jpg/);
    assert.doesNotMatch(html, /View Product/);
    assert.doesNotMatch(html, /Birthday Blooms/);
  });

  it("keeps the festive email sendable when no products are passed", () => {
    const html = buildChristmasCampaignEmailHtml([]);
    assert.doesNotMatch(html, new RegExp(CHRISTMAS_CAMPAIGN_EMPTY_MARKER));
    assert.match(html, /Make This Christmas Extra Special!/);
    assert.doesNotMatch(html, /View Product/);
    assert.equal(christmasCampaignCanSend(html), true);
  });

  it("blocks a Christmas draft marked empty", () => {
    assert.equal(christmasCampaignCanSend(`<!-- ${CHRISTMAS_CAMPAIGN_EMPTY_MARKER} -->`), false);
  });

  it("leaves the birthday and anniversary template ids in place", () => {
    assert.equal(BIRTHDAY_EMAIL_CONFIG.templateId, "birthday-gifts");
    assert.equal(BIRTHDAY_EMAIL_CONFIG.name, "Birthday Gifts");
    assert.equal(ANNIVERSARY_EMAIL_CONFIG.templateId, "anniversary-gifts");
    assert.equal(ANNIVERSARY_EMAIL_CONFIG.name, "Anniversary Gifts");
    assert.equal(CHRISTMAS_CAMPAIGN.templateId, "christmas-special");
    assert.equal(CHRISTMAS_CAMPAIGN.name, "Christmas Special");
  });
});

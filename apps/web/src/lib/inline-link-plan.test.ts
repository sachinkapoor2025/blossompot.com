import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CATEGORY_PUBLIC_SLUG } from "@/lib/category-urls";
import { blogPosts } from "@/lib/content/blog-posts";
import { categoryRichContent } from "@/lib/content/category-rich-content";
import { approvedDocLinks, getApprovedDoc } from "@/lib/content/approved-doc-copy";
import { countrySeoContent, countrySeoHrefs, type CountrySeoPage } from "@/lib/content/country-seo-registry";
import {
  flowerDeliveryCountryIso,
  getCountryFlowerDelivery,
  type CountryFlowerDeliverySlug,
} from "@/lib/content/country-flower-delivery";
import { occasionPages } from "@/lib/content/occasions";
import { cityMenuForCountry } from "@/lib/city-menu-for-location";
import { cityNavHref } from "@/lib/site";
import { flowerGuideNav, getPublishedGuide } from "@/lib/content/flower-guide";
import { publishedGeoLocations } from "@/lib/content/geo/locations";
import { internationalPath, publishedInternationalLocations } from "@/lib/content/geo/international";
import {
  blogPageInlineLinks,
  storefrontPageNameLinks,
  categoryPageInlineLinks,
  cityPageInlineLinks,
  countryPageInlineLinks,
  marketingPageInlineLinks,
  seoArticleInlineLinks,
} from "@/lib/content/page-inline-links";
import { locationPublicPath } from "@/lib/content/seo-data";
import { categoryLocationHref, giftsCatalogLocationHref } from "@/lib/location-seo-urls";
import { exploreMoreLinksForProduct } from "@/lib/explore-more-links";
import {
  MAX_INLINE_LINKS,
  MIN_INLINE_LINKS,
  planFirstOccurrences,
  planInlineLinks,
  planInlineLinksAcross,
  normalizeInternalPath,
  type PhraseLink,
} from "@/lib/inline-link-plan";

const STATIC = new Set([
  "/",
  "/products",
  "/about",
  "/about/team",
  "/shipping",
  "/faq",
  "/contact",
  "/corporate-gifting",
  "/press",
  "/privacy",
  "/returns",
  "/terms",
  "/blog",
  "/flower-guide",
  "/delivery-locations",
  "/locations",
  "/occasions",
  "/gifts",
  "/remember",
  "/forgot-occasion",
  "/combos",
  "/reviews",
  "/editorial-policy",
  "/become-a-vendor",
  "/gift-catalog",
  "/flower-cake-combos-to-usa",
  "/flower-delivery-usa",
  "/flower-delivery-uk",
  "/flower-delivery-canada",
  "/flower-delivery-australia",
  "/flower-delivery-uae",
]);

const categoryPaths = new Set(Object.values(CATEGORY_PUBLIC_SLUG).map((slug) => `/${slug}`));
const locationCategoryPaths = new Set(
  (["US", "GB", "CA", "AU", "AE", "IN"] as const).flatMap((iso) => [
    ...Object.keys(CATEGORY_PUBLIC_SLUG).map((slug) => categoryLocationHref(slug, iso)),
    giftsCatalogLocationHref(iso),
  ])
);
const geoPaths = new Set(publishedGeoLocations().map((geo) => locationPublicPath(geo.slug)));
const intlPaths = new Set(publishedInternationalLocations().map((loc) => internationalPath(loc)));
const blogSlugs = new Set(blogPosts.map((post) => post.slug));
const occasionPaths = new Set(occasionPages.map((page) => `/occasions/${page.slug}`));
const flowerHubs = new Set(flowerGuideNav.map((item) => item.href));

function isLiveInternalPath(href: string): boolean {
  const path = normalizeInternalPath(href);
  if (STATIC.has(path) || categoryPaths.has(path) || locationCategoryPaths.has(path) || geoPaths.has(path) || intlPaths.has(path)) return true;
  if (path.startsWith("/blog/")) return blogSlugs.has(path.slice("/blog/".length));
  if (occasionPaths.has(path)) return true;
  if (flowerHubs.has(path)) return true;
  if (path.startsWith("/flower-guide/")) {
    const slug = path.slice("/flower-guide/".length);
    if (slug.includes("/")) return flowerHubs.has(path) || path.startsWith("/flower-guide/flower-care/") || path.startsWith("/flower-guide/flowers-by-");
    return Boolean(getPublishedGuide(slug));
  }
  return false;
}

function assertBudget(label: string, matches: { phrase: string; href: string }[], minimum = 0) {
  assert.ok(matches.length <= MAX_INLINE_LINKS, `${label} has ${matches.length} inline links`);
  assert.ok(matches.length >= minimum, `${label} has only ${matches.length} inline links`);
  const anchors = matches.map((match) => match.phrase.toLowerCase());
  assert.equal(new Set(anchors).size, anchors.length, `${label} repeats an anchor: ${anchors.join(", ")}`);
  const hrefs = matches.map((match) => match.href);
  assert.equal(new Set(hrefs).size, hrefs.length, `${label} repeats a destination: ${hrefs.join(", ")}`);
  for (const match of matches) {
    assert.equal(isLiveInternalPath(match.href), true, `${label} links “${match.phrase}” to unknown ${match.href}`);
  }
}

describe("planInlineLinks", () => {
  it("links at most five unique phrases and skips single words", () => {
    const links: PhraseLink[] = [
      { phrase: "cake", href: "/cakes" },
      { phrase: "birthday gifts", href: "/birthday-gifts" },
      { phrase: "flower delivery", href: "/flowers" },
      { phrase: "gift hampers", href: "/gift-hampers" },
      { phrase: "flower bouquets", href: "/bouquets" },
      { phrase: "same-day delivery", href: "/same-day-delivery" },
    ];
    const text = "Send a cake and flower delivery with gift hampers, birthday gifts, flower bouquets, and same-day delivery.";
    const matches = planInlineLinks(text, links);
    assertBudget("sample", matches);
    assert.equal(matches.some((match) => match.phrase === "cake"), false);
    assert.equal(matches.some((match) => match.phrase === "gift hampers"), true);
    assert.equal(matches.length, 5);
  });

  it("links the homepage phrases marked for internal links", () => {
    const text = [
      "reliable flower delivery to USA.",
      "convenient cake delivery to USA.",
      "Our gift hampers delivery to USA is perfect",
      "Explore our birthday gifts to USA collection",
      "Our anniversary gifts to USA help you",
      "Explore our Valentine’s Day gifts delivery to USA collection",
    ].join(" ");
    const matches = planInlineLinks(text, storefrontPageNameLinks, { allOccurrences: true });
    assert.deepEqual(
      matches.map((match) => [match.phrase, match.href]),
      [
        ["flower delivery to USA", "/flowers-to-usa"],
        ["cake delivery to USA", "/cakes-to-usa"],
        ["gift hampers delivery to USA", "/hampers-to-usa"],
        ["birthday gifts to USA", "/birthday-gifts-to-usa"],
        ["anniversary gifts to USA", "/anniversary-gifts-to-usa"],
        ["Valentine’s Day gifts delivery to USA", "/valentines-day-gifts-to-usa"],
      ]
    );
  });

  it("links phrase names and skips single words", () => {
    const text = "Order a cake for an anniversary or New Year, then another cake. Skip cheesecake. Send flowers to USA.";
    const matches = planInlineLinks(text, storefrontPageNameLinks, { allOccurrences: true });
    assert.deepEqual(
      matches.map((match) => [match.phrase, match.href]),
      [
        ["New Year", "/new-year-gifts"],
        ["Send flowers to USA", "/flowers-to-usa"],
      ]
    );
    assert.equal(matches.some((match) => match.phrase.toLowerCase() === "cake"), false);
    assert.equal(matches.some((match) => match.phrase.toLowerCase() === "flowers"), false);
    assert.equal(matches.some((match) => text.slice(match.start, match.end) === "cheesecake"), false);
  });

  it("links each USA category phrase once on a page", () => {
    const text = "Send cakes to USA today. Later, send cakes to USA again, plus flowers to USA and flowers to USA.";
    const usedHrefs = new Set<string>();
    const usedPhrases = new Set<string>();
    const first = planFirstOccurrences(text, storefrontPageNameLinks, { usedHrefs, usedPhrases });
    for (const match of first) {
      usedHrefs.add(match.href);
      usedPhrases.add(match.phrase.toLowerCase());
    }
    const second = planFirstOccurrences("More cakes to USA and birthday gifts to USA.", storefrontPageNameLinks, {
      usedHrefs,
      usedPhrases,
    });
    assert.equal(first.filter((match) => match.phrase.toLowerCase() === "send cakes to usa").length, 1);
    assert.equal(first.some((match) => match.phrase.toLowerCase() === "cakes to usa"), false);
    assert.equal(first.some((match) => match.href === "/flowers-to-usa"), true);
    assert.equal(second.some((match) => match.href === "/cakes-to-usa" || match.href === "/flowers-to-usa"), false);
    assert.equal(second.some((match) => match.href === "/birthday-gifts-to-usa"), true);
  });

  it("does not repeat an anchor or destination across paragraphs", () => {
    const links: PhraseLink[] = [
      { phrase: "flower delivery", href: "/flowers" },
      { phrase: "Flower delivery", href: "/bouquets" },
      { phrase: "celebration cakes", href: "/cakes" },
    ];
    const matches = planInlineLinksAcross(
      ["Shop flower delivery today.", "Flower delivery and celebration cakes tomorrow."],
      links
    );
    assertBudget("paragraphs", matches);
    assert.equal(matches.filter((match) => match.phrase.toLowerCase() === "flower delivery").length, 1);
  });
});

describe("configured contextual links", () => {
  const groups: { label: string; links: readonly PhraseLink[] }[] = [
    ...Object.entries(categoryPageInlineLinks).map(([key, links]) => ({ label: `category:${key}`, links })),
    ...Object.entries(countryPageInlineLinks).map(([key, links]) => ({ label: `country:${key}`, links })),
    ...Object.entries(marketingPageInlineLinks).map(([key, links]) => ({ label: `page:${key}`, links })),
    ...Object.entries(seoArticleInlineLinks).map(([key, links]) => ({ label: `seo:${key}`, links })),
    ...Object.entries(blogPageInlineLinks).map(([key, links]) => ({ label: `blog-config:${key}`, links })),
  ];

  for (const group of groups) {
    it(`${group.label} points at live pages`, () => {
      for (const link of group.links) {
        assert.equal(isLiveInternalPath(link.href), true, `${group.label} “${link.phrase}” -> ${link.href}`);
      }
    });
  }

  it("keeps each blog article within three to five unique contextual links", () => {
    const problems: string[] = [];
    for (const post of blogPosts) {
      const paragraphs = post.sections.flatMap((section) => section.paragraphs);
      const matches = planInlineLinksAcross(paragraphs, blogPageInlineLinks[post.slug] ?? [], {
        currentPath: `/blog/${post.slug}`,
      });
      if (matches.length > MAX_INLINE_LINKS) {
        problems.push(`${post.slug}: ${matches.length} links (${matches.map((match) => match.phrase).join(", ")})`);
      }
      if (matches.some((match) => match.phrase.trim().split(/\s+/).length < 2)) {
        problems.push(`${post.slug}: single-word link`);
      }
      const anchors = matches.map((match) => match.phrase.toLowerCase());
      if (new Set(anchors).size !== anchors.length) problems.push(`${post.slug}: duplicate anchor`);
      const hrefs = matches.map((match) => match.href);
      if (new Set(hrefs).size !== hrefs.length) problems.push(`${post.slug}: duplicate href`);
      for (const match of matches) {
        if (!isLiveInternalPath(match.href)) problems.push(`${post.slug}: bad ${match.href}`);
      }
    }
    assert.deepEqual(problems, []);
  });

  it("keeps USA SEO articles within three to five contextual links", () => {
    const pages: CountrySeoPage[] = [
      "home",
      "flowers",
      "delivery-locations",
      "bouquets",
      "cakes",
      "birthday-gifts",
      "anniversary-gifts",
      "valentines-day-gifts",
      "hampers",
      "combos",
    ];
    for (const page of pages) {
      const article = countrySeoContent("US", page);
      const paragraphs = [
        ...article.intro,
        ...article.sections.flatMap((section) => [...section.paragraphs, ...(section.paragraphsAfter ?? [])]),
        ...article.closing.paragraphs,
      ];
      if (page === "home") {
        const links = approvedDocLinks(getApprovedDoc("/")!);
        const hrefFor = (phrase: string) => links.find((link) => link.label.toLowerCase() === phrase)?.href;
        assert.equal(hrefFor("send flowers to usa"), "/flowers-to-usa");
        assert.equal(hrefFor("flower delivery to usa"), "/flowers-to-usa");
        assert.equal(hrefFor("gift hampers delivery to usa"), "/hampers-to-usa");
        assert.equal(hrefFor("birthday gifts to usa"), "/birthday-gifts-to-usa");
        assert.equal(hrefFor("cake delivery to usa"), undefined);
        assert.equal(hrefFor("anniversary gifts to usa"), undefined);
        assert.equal(links.length, 4);
        continue;
      }
      const blocked = new Set(countrySeoHrefs(article).map(normalizeInternalPath));
      const matches = planInlineLinksAcross(paragraphs, seoArticleInlineLinks[page] ?? [], { blockedHrefs: blocked });
      assertBudget(`seo:${page}`, matches);
      assert.equal(matches.some((match) => match.phrase.trim().split(/\s+/).length < 2), false);
    }
  });

  it("keeps country, category, and location copy within three to five contextual links", () => {
    const countries: CountryFlowerDeliverySlug[] = ["usa", "uk", "canada", "australia", "uae"];
    for (const country of countries) {
      const page = getCountryFlowerDelivery(country);
      const blocked = new Set(
        [
          ...page.categories,
          ...cityMenuForCountry(flowerDeliveryCountryIso(country)).links.map((city) => ({ href: cityNavHref(city) })),
          page.primaryCta,
          page.secondaryCta,
          ...page.relatedHubs,
        ].map((link) => normalizeInternalPath(link.href))
      );
      const matches = planInlineLinksAcross(
        [page.intro, page.howItWorks, page.categoriesIntro, page.citiesIntro, ...page.occasions.map((item) => item.text)],
        countryPageInlineLinks[country] ?? [],
        { blockedHrefs: blocked, currentPath: page.href }
      );
      assertBudget(`country:${country}`, matches);
      assert.equal(matches.some((match) => match.phrase.trim().split(/\s+/).length < 2), false);
    }

    for (const [slug, content] of Object.entries(categoryRichContent)) {
      const matches = planInlineLinksAcross(
        [
          ...content.intro,
          ...content.delivery.paragraphs,
          ...content.highlights.items,
          ...(content.tradition?.paragraphs ?? []),
        ],
        categoryPageInlineLinks[slug] ?? [],
        { currentPath: `/${slug === "flower-bouquets" ? "bouquets" : slug}` }
      );
      assertBudget(`category:${slug}`, matches);
      assert.equal(matches.some((match) => match.phrase.trim().split(/\s+/).length < 2), false);
    }

    const thinGeo: string[] = [];
    for (const geo of publishedGeoLocations()) {
      const matches = planInlineLinksAcross([geo.introParagraph], cityPageInlineLinks, {
        currentPath: locationPublicPath(geo.slug),
      });
      if (matches.length > MAX_INLINE_LINKS || matches.some((match) => match.phrase.trim().split(/\s+/).length < 2)) {
        thinGeo.push(`${geo.slug}:${matches.length}`);
      }
    }
    assert.deepEqual(thinGeo, []);
  });

  it("links the Christmas and New Year phrases marked in the page content", () => {
    function hrefFor(matches: { phrase: string; href: string }[], phrase: string): string | undefined {
      return matches.find((match) => match.phrase.toLowerCase() === phrase.toLowerCase())?.href;
    }

    const christmas = approvedDocLinks(getApprovedDoc("/christmas-gifts-to-usa")!).map((link) => ({
      phrase: link.label,
      href: link.href,
    }));
    assert.equal(hrefFor(christmas, "gift hampers to USA"), "/hampers-to-usa");
    assert.equal(hrefFor(christmas, "cakes to USA"), "/cakes-to-usa");
    assert.equal(hrefFor(christmas, "send flowers to USA"), "/flowers-to-usa");
    assert.equal(hrefFor(christmas, "new year gifts to USA"), "/new-year-gifts-to-usa");

    const newYear = approvedDocLinks(getApprovedDoc("/new-year-gifts-to-usa")!).map((link) => ({
      phrase: link.label,
      href: link.href,
    }));
    assert.equal(hrefFor(newYear, "flower bouquet to USA"), "/bouquets-to-usa");
    assert.equal(hrefFor(newYear, "send flowers to USA"), "/flowers-to-usa");
    assert.equal(hrefFor(newYear, "gift hampers to USA"), undefined);
    assert.equal(hrefFor(newYear, "cakes to USA"), undefined);
    assert.equal(hrefFor(newYear, "Christmas gifts to USA"), "/christmas-gifts-to-usa");
  });

  it("caps product explore-more links at five live destinations", () => {
    for (const slug of ["flowers", "cakes", "gift-hampers", "anniversary-gifts", "mothers-day-gifts", undefined]) {
      const links = exploreMoreLinksForProduct("sample-roses", slug, "birthday");
      assert.ok(links.length >= MIN_INLINE_LINKS && links.length <= MAX_INLINE_LINKS, `${slug ?? "default"} explore more has ${links.length}`);
      assert.equal(new Set(links.map((link) => link.href)).size, links.length);
      assert.equal(new Set(links.map((link) => link.label.toLowerCase())).size, links.length);
      for (const link of links) {
        assert.equal(isLiveInternalPath(link.href), true, link.href);
      }
    }
  });
});

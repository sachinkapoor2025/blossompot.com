import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { localCityMenu, shoppingSafeCityMenu } from "./city-menu-core";
import { cityLinks, cityNavHref } from "./site";
import { cityMenuForCountry, footerCityColumns } from "./city-menu-for-location";

describe("US city nav list", () => {
  it("keeps featured metros after New Jersey on gifts-to URLs", () => {
    const jersey = cityLinks.findIndex((link) => link.slug === "new-jersey");
    assert.ok(jersey >= 0);
    const after = cityLinks.slice(jersey + 1).map((link) => link.slug);
    for (const slug of ["los-angeles", "chicago", "miami", "denver"]) {
      assert.ok(after.includes(slug), slug);
      const link = cityLinks.find((row) => row.slug === slug);
      assert.equal(cityNavHref(link!), `/gifts-to-${slug}`);
    }
  });

  it("scopes the Cities menu to the selected country", () => {
    const us = cityMenuForCountry("US");
    assert.ok(us.links.some((link) => link.slug === "los-angeles"));
    const gb = cityMenuForCountry("GB");
    assert.equal(
      gb.links.some((link) => link.slug === "los-angeles"),
      false
    );
    assert.ok(gb.links.some((link) => link.slug === "london" || link.slug === "united-kingdom"));
    const au = cityMenuForCountry("AU");
    assert.ok(au.links.some((link) => /south-wales|victoria|queensland|sydney|melbourne/i.test(link.slug)));
    assert.equal(
      au.links.some((link) => link.slug === "los-angeles"),
      false
    );
    const ca = cityMenuForCountry("CA");
    assert.ok(ca.links.some((link) => /ontario|toronto|british-columbia|vancouver/i.test(link.slug)));
    assert.equal(
      ca.links.some((link) => link.slug === "los-angeles"),
      false
    );
  });

  it("drops UAE city links that would 404 while UAE shopping is disabled", () => {
    const live = shoppingSafeCityMenu(localCityMenu("AE"), "AE", ["US", "AE"]);
    assert.equal(live.allHref, "/delivery-locations");
    assert.equal(live.links.length, 0);

    const hidden = shoppingSafeCityMenu(localCityMenu("AE"), "AE", ["US"]);
    assert.equal(hidden.allHref, "/delivery-locations");
    assert.equal(hidden.links.length, 0);
    assert.equal(hidden.links.some((link) => link.href === "/flower-delivery-uae"), false);
  });

  it("previews six US footer cities and expands the rest alphabetically once", () => {
    const { preview, all } = footerCityColumns(cityLinks, "US");
    assert.deepEqual(
      preview.map((link) => link.slug),
      ["california", "florida", "new-york", "texas", "chicago", "dallas"]
    );
    assert.equal(all.length, cityLinks.length);
    assert.deepEqual(
      all.map((link) => link.slug),
      [...cityLinks].sort((a, b) => a.label.localeCompare(b.label)).map((link) => link.slug)
    );
    const seen = new Set(all.map((link) => link.slug));
    assert.equal(seen.size, all.length);
  });
});

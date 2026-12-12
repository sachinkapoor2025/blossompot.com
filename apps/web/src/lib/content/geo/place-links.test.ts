import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cityListItemHref, hrefForPlaceName, linkListedPlaceNames } from "./place-links";

process.env.GEO_PUBLISH_WAVE = "all";

describe("place list links", () => {
  it("links a city list item to its page", () => {
    assert.equal(cityListItemHref("San Diego"), "/gifts-to-san-diego");
    assert.equal(cityListItemHref("Send flowers to Los Angeles"), "/gifts-to-los-angeles");
    assert.equal(cityListItemHref("Wide collection of flowers, cakes and gift hampers."), null);
  });

  it("links a comma-separated city list and leaves the trailing words", () => {
    const linked = linkListedPlaceNames(
      "Delivery locations include Los Angeles, San Diego, San Jose and other supported cities."
    );
    assert.match(linked, /\[Los Angeles\]\(\/gifts-to-los-angeles\)/);
    assert.match(linked, /\[San Diego\]\(\/gifts-to-san-diego\)/);
    assert.match(linked, /\[San Jose\]\(\/gifts-to-san-jose\)/);
    assert.match(linked, /and other supported cities\.$/);
  });

  it("does not guess when two places share a name", () => {
    assert.equal(hrefForPlaceName("Springfield"), null);
  });
});

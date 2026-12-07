import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  LISTING_BATCH_SIZE,
  advanceListingWindow,
  listingSignature,
  nextShownCount,
  openListingWindow,
  syncListingWindow,
} from "./infinite-batch";

describe("listing batches", () => {
  it("opens on the first batch and stops at the end of the list", () => {
    assert.equal(nextShownCount(0, 0), 0);
    assert.equal(nextShownCount(0, 10), 10);
    assert.equal(nextShownCount(0, 24), 24);
    assert.equal(nextShownCount(0, 25), 24);
    assert.equal(nextShownCount(24, 25), 25);
    assert.equal(nextShownCount(25, 25), 25);
    assert.equal(LISTING_BATCH_SIZE, 24);
  });

  it("appends each batch in order without duplicates", () => {
    const ids = Array.from({ length: 60 }, (_, index) => `sku-${index}`);
    let window = openListingWindow(listingSignature(ids, "featured"), ids.length);
    const seen: string[] = [];
    let steps = 0;
    while (steps < 10) {
      const batch = ids.slice(seen.length, window.shown);
      assert.equal(batch.some((id) => seen.includes(id)), false);
      seen.push(...batch);
      if (window.shown >= ids.length) break;
      const next = advanceListingWindow(window, ids.length);
      assert.notEqual(next, window);
      assert.equal(next.shown, Math.min(window.shown + LISTING_BATCH_SIZE, ids.length));
      window = next;
      steps += 1;
    }
    assert.deepEqual(seen, ids);
    assert.equal(window.shown, 60);
    assert.equal(advanceListingWindow(window, ids.length), window);
  });

  it("starts over when the sort or the product set changes", () => {
    const flowers = ["rose", "lily", "tulip"];
    const cakes = ["chocolate", "vanilla"];
    const opened = openListingWindow(listingSignature(flowers, "featured"), flowers.length);
    const advanced = advanceListingWindow(
      openListingWindow(listingSignature(Array.from({ length: 40 }, (_, i) => `p-${i}`), "featured"), 40),
      40
    );
    assert.equal(advanced.shown, 40);
    const resorted = syncListingWindow(
      advanced,
      listingSignature(
        Array.from({ length: 40 }, (_, i) => `p-${i}`),
        "price-asc"
      ),
      40
    );
    assert.equal(resorted.shown, 24);
    const recategorized = syncListingWindow(opened, listingSignature(cakes, "featured"), cakes.length);
    assert.deepEqual(
      cakes.slice(0, recategorized.shown),
      cakes
    );
    assert.equal(recategorized.signature.includes("rose"), false);
  });

  it("keeps the window when the same result set is rendered again", () => {
    const ids = Array.from({ length: 30 }, (_, index) => `sku-${index}`);
    const signature = listingSignature(ids, "name-asc");
    const opened = openListingWindow(signature, ids.length);
    const advanced = advanceListingWindow(opened, ids.length);
    assert.equal(syncListingWindow(advanced, signature, ids.length), advanced);
    const shrunk = syncListingWindow(advanced, signature, 10);
    assert.equal(shrunk.shown, 10);
    assert.notEqual(shrunk, advanced);
  });
});

describe("listing scroll markup", () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");

  it("replaces page controls with one intersection observer and keeps lazy gallery loading", () => {
    const grid = readFileSync(join(root, "components/ProductGrid.tsx"), "utf8");
    const hook = readFileSync(join(root, "components/useInfiniteBatch.ts"), "utf8");
    const list = readFileSync(join(root, "components/HomeProductList.tsx"), "utf8");
    const combos = readFileSync(join(root, "components/ComboListing.tsx"), "utf8");
    assert.match(grid, /useInfiniteBatch/);
    assert.match(grid, /loadGalleryWhenVisible/);
    assert.doesNotMatch(grid, /Product pages/);
    assert.doesNotMatch(grid, />Previous</);
    assert.doesNotMatch(grid, />Next</);
    assert.match(hook, /new IntersectionObserver/);
    assert.match(hook, /observer\.disconnect\(\)/);
    assert.doesNotMatch(hook, /addEventListener\(\s*["']scroll["']/);
    assert.match(list, /useInfiniteBatch/);
    assert.match(combos, /useInfiniteBatch/);
  });
});

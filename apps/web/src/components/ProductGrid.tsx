"use client";

import { Suspense } from "react";
import { HomeProductCard } from "@/components/HomeProductCard";
import { ListingFilterBar } from "@/components/ListingFilterBar";
import { LocationEmptyHint, useLocationFilteredProducts } from "@/components/LocationFilteredProducts";
import { sortProducts, type ProductSort } from "@/components/ProductSortBar";
import { useInfiniteBatch } from "@/components/useInfiniteBatch";
import { LISTING_BATCH_SIZE, listingSignature } from "@/lib/infinite-batch";
import type { Product } from "@blossompot/shared";
import { dedupeStorefrontProducts } from "@blossompot/shared";

export const PRODUCT_PAGE_SIZE = LISTING_BATCH_SIZE;

export function ProductGrid({
  products,
  showSort = true,
  sort = "featured",
  layout = "standard",
}: {
  products: Product[];
  showSort?: boolean;
  sort?: ProductSort;
  /**
   * `combo` matches the UsaRakhi combo catalog: two columns on a phone,
   * three from the tablet breakpoint, five on a desktop, with the same gap.
   */
  layout?: "standard" | "combo";
}) {
  const unique = dedupeStorefrontProducts(products);
  const visible = useLocationFilteredProducts(unique);
  const sorted = sortProducts(visible.products, sort);
  const batch = useInfiniteBatch(sorted.length, listingSignature(
    sorted.map((product) => product.slug),
    sort
  ));
  const pageItems = sorted.slice(0, batch.shown);

  return (
    <>
      {showSort && visible.products.length > 0 ? (
        <Suspense fallback={<div className="mb-4 h-9" aria-hidden />}>
          <ListingFilterBar count={pageItems.length} total={sorted.length} />
        </Suspense>
      ) : null}
      {visible.emptyBecauseLocation ? <LocationEmptyHint /> : null}
      <div
        className={
          layout === "combo"
            ? "mt-8 grid grid-cols-2 items-stretch gap-4 md:grid-cols-3 lg:grid-cols-5"
            : "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 items-stretch"
        }
      >
        {pageItems.map((p) => (
          <HomeProductCard key={p.slug} product={p} loadGalleryWhenVisible />
        ))}
      </div>
      {batch.hasMore ? <div ref={batch.sentinelRef} className="h-px w-full" aria-hidden /> : null}
    </>
  );
}

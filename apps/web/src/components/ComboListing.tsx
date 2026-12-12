"use client";

import { Suspense } from "react";
import { HomeProductCard } from "@/components/HomeProductCard";
import { ListingFilterBar } from "@/components/ListingFilterBar";
import { useInfiniteBatch } from "@/components/useInfiniteBatch";
import { listingSignature } from "@/lib/infinite-batch";
import type { StorefrontCombo } from "@/lib/combos-page";

export function ComboListing({ combos, sort }: { combos: StorefrontCombo[]; sort: string }) {
  const batch = useInfiniteBatch(combos.length, listingSignature(
    combos.map((combo) => combo.slug),
    sort
  ));
  const visible = combos.slice(0, batch.shown);

  return (
    <>
      <Suspense fallback={<div className="mb-4 h-9" aria-hidden />}>
        <ListingFilterBar count={visible.length} total={combos.length} />
      </Suspense>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 items-stretch">
        {visible.map((combo) => (
          <HomeProductCard key={combo.slug} combo={combo} />
        ))}
      </div>
      {batch.hasMore ? <div ref={batch.sentinelRef} className="h-px w-full" aria-hidden /> : null}
    </>
  );
}

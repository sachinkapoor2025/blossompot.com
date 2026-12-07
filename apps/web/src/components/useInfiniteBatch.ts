"use client";

import { useEffect, useRef, useState } from "react";
import {
  LISTING_BATCH_SIZE,
  advanceListingWindow,
  openListingWindow,
  syncListingWindow,
  type ListingWindow,
} from "@/lib/infinite-batch";

/**
 * Reveals an already loaded list in fixed batches.
 * The catalog request stays the one the page already made. Scrolling does not
 * start another API or DynamoDB read. The sentinel uses Intersection Observer
 * and is disconnected on cleanup.
 */
export function useInfiniteBatch(total: number, signature: string, batchSize = LISTING_BATCH_SIZE) {
  const [listingWindow, setListingWindow] = useState<ListingWindow>(() =>
    openListingWindow(signature, total, batchSize)
  );
  const synced = syncListingWindow(listingWindow, signature, total, batchSize);
  if (synced !== listingWindow) setListingWindow(synced);

  const shown = synced.shown;
  const hasMore = shown < total;
  const sentinelRef = useRef<HTMLDivElement>(null);
  const lockRef = useRef(false);
  const signatureRef = useRef(signature);
  signatureRef.current = signature;

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore) return;
    lockRef.current = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (signatureRef.current !== signature) return;
        if (!entries.some((entry) => entry.isIntersecting)) return;
        if (lockRef.current) return;
        lockRef.current = true;
        setListingWindow((current) => {
          if (signatureRef.current !== signature) return current;
          const aligned = syncListingWindow(current, signature, total, batchSize);
          return advanceListingWindow(aligned, total, batchSize);
        });
      },
      { root: null, rootMargin: "600px 0px", threshold: 0 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, signature, total, batchSize, shown]);

  return { shown, hasMore, sentinelRef };
}

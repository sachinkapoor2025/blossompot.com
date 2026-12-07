/** Cards mounted on the first paint and on each scroll step. */
export const LISTING_BATCH_SIZE = 24;

export type ListingWindow = {
  signature: string;
  shown: number;
};

/**
 * Identity of one filtered, sorted result set.
 * A new signature drops the previous window so two collections are never mixed.
 */
export function listingSignature(ids: readonly string[], sort = ""): string {
  return `${sort}\0${ids.join("\0")}`;
}

/** How many cards to mount after one more step. Stops at the end of the list. */
export function nextShownCount(shown: number, total: number, batchSize = LISTING_BATCH_SIZE): number {
  const safeTotal = Math.max(0, total);
  const safeShown = Math.min(Math.max(0, shown), safeTotal);
  if (safeShown >= safeTotal) return safeTotal;
  const size = Math.max(1, batchSize);
  return Math.min(safeShown + size, safeTotal);
}

export function openListingWindow(
  signature: string,
  total: number,
  batchSize = LISTING_BATCH_SIZE
): ListingWindow {
  return { signature, shown: nextShownCount(0, total, batchSize) };
}

/** One batch. Returns the same window when nothing remains. */
export function advanceListingWindow(
  window: ListingWindow,
  total: number,
  batchSize = LISTING_BATCH_SIZE
): ListingWindow {
  const shown = nextShownCount(window.shown, total, batchSize);
  if (shown === window.shown) return window;
  return { signature: window.signature, shown };
}

/** Keep the window when the result set is unchanged. Otherwise start again at the first batch. */
export function syncListingWindow(
  window: ListingWindow,
  signature: string,
  total: number,
  batchSize = LISTING_BATCH_SIZE
): ListingWindow {
  const safeTotal = Math.max(0, total);
  if (window.signature === signature) {
    if (window.shown <= safeTotal) return window;
    return { signature, shown: safeTotal };
  }
  return openListingWindow(signature, safeTotal, batchSize);
}

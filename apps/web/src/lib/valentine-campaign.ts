/**
 * Valentine's Day 2027 campaign settings.
 * Edit these values to change the landing page. Prices and discounts stay off
 * until a later approval.
 */
export const VALENTINE_DAY = "2027-02-14";

/** Proposed last delivery day. Not shown as a confirmed deadline until vendorConfirmed is true. */
export const VALENTINE_PROPOSED_LAST_DELIVERY = "2027-02-12";

/** Set true only after the vendor confirms the last ordering date. */
export const VALENTINE_DEADLINE_CONFIRMED = false;

/** Confirmed last order date, used only when VALENTINE_DEADLINE_CONFIRMED is true. */
export const VALENTINE_LAST_ORDER_DATE = "";

/**
 * Promotional pricing. Keep enabled false. Do not change vendor price formulas here.
 */
export const VALENTINE_PROMO = {
  enabled: false,
  heroProductSlugs: [] as string[],
  heroMarginPercent: 10,
  freeDeliveryMinUsd: null as number | null,
  roseChocolateDiscountPercent: null as number | null,
  earlyBirdJanuaryPercent: null as number | null,
} as const;

export const VALENTINE_GIFT_FINDER = [
  { id: "for-her", label: "Gifts for Her", match: /rose|bouquet|flower|chocolate|cake|hamper/i },
  { id: "for-him", label: "Gifts for Him", match: /hamper|chocolate|gourmet|cookie|basket/i },
  { id: "for-wife", label: "Gifts for Wife", match: /rose|bouquet|luxury|premium/i },
  { id: "for-girlfriend", label: "Gifts for Girlfriend", match: /rose|chocolate|teddy|bouquet/i },
  { id: "for-parents", label: "Gifts for Parents", match: /hamper|cake|flower|basket/i },
  { id: "long-distance", label: "Long Distance Gifts", match: /rose|cake|hamper|chocolate/i },
] as const;

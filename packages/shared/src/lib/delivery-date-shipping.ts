import {
  convertCurrency,
  roundDisplayAmount,
  type DisplayCurrency,
} from "./currency-display";
import {
  calendarDayKeyAmericaNy,
  isScheduleDeliveryClosedDay,
  scheduleDeliveryMaxDate,
  scheduleDeliveryMinDate,
} from "./early-bird";

/** Next open delivery day (tomorrow, or Monday when tomorrow is a weekend). */
export const NEXT_DAY_SHIPPING_USD = 18;
/** The next two open delivery days after next-day. */
export const WITHIN_3_DAYS_SHIPPING_USD = 16;
/** The fourth and fifth open delivery days, and any later scheduled date. */
export const WITHIN_5_DAYS_SHIPPING_USD = 0;

export type DeliveryDateShippingTier =
  | "next_day"
  | "within_3_days"
  | "within_5_days"
  | "later";

function addIsoDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const next = new Date(Date.UTC(y!, m! - 1, d! + days));
  return next.toISOString().slice(0, 10);
}

/** First weekday the calendar can select. Same-day is closed. */
export function earliestOpenScheduleDeliveryDate(now = new Date()): string {
  let cursor = scheduleDeliveryMinDate(now);
  const max = scheduleDeliveryMaxDate(now);
  while (cursor <= max && isScheduleDeliveryClosedDay(cursor)) {
    cursor = addIsoDays(cursor, 1);
  }
  return cursor;
}

/**
 * Date used to price shipping. A valid calendar selection wins; otherwise the
 * soonest open weekday, which is what the picker offers first.
 */
export function effectiveScheduleDeliveryDate(selected: string, now = new Date()): string {
  const trimmed = selected.trim();
  const earliest = earliestOpenScheduleDeliveryDate(now);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed) || isScheduleDeliveryClosedDay(trimmed)) {
    return earliest;
  }
  const max = scheduleDeliveryMaxDate(now);
  if (trimmed >= earliest && trimmed <= max) return trimmed;
  return earliest;
}

/** Calendar days from today (America/New_York) until `deliveryYmd`. */
export function calendarDaysUntilDelivery(deliveryYmd: string, now = new Date()): number {
  const today = calendarDayKeyAmericaNy(now);
  const [y1, m1, d1] = today.split("-").map(Number);
  const [y2, m2, d2] = deliveryYmd.split("-").map(Number);
  const from = Date.UTC(y1!, m1! - 1, d1!);
  const to = Date.UTC(y2!, m2! - 1, d2!);
  return Math.round((to - from) / 86_400_000);
}

function openDeliveryDays(now: Date): Array<{ ymd: string; days: number }> {
  const today = calendarDayKeyAmericaNy(now);
  const max = scheduleDeliveryMaxDate(now);
  const open: Array<{ ymd: string; days: number }> = [];
  let cursor = addIsoDays(today, 1);
  while (cursor <= max) {
    if (!isScheduleDeliveryClosedDay(cursor)) {
      open.push({ ymd: cursor, days: calendarDaysUntilDelivery(cursor, now) });
    }
    cursor = addIsoDays(cursor, 1);
  }
  return open;
}

/**
 * Next-day is the next open weekday. Within 3 days is calendar days 2–3, and
 * within 5 days is calendar days 4–5. If a window is only Saturday and Sunday,
 * that option moves to the next open weekday so it still appears.
 */
export function deliveryDateShippingTier(deliveryYmd: string, now = new Date()): DeliveryDateShippingTier {
  const open = openDeliveryDays(now);
  const claimed = new Map<string, DeliveryDateShippingTier>();
  const claim = (ymd: string | undefined, tier: DeliveryDateShippingTier) => {
    if (ymd && !claimed.has(ymd)) claimed.set(ymd, tier);
  };

  claim(open[0]?.ymd, "next_day");

  const within3 = open.filter((day) => day.days >= 2 && day.days <= 3 && !claimed.has(day.ymd));
  if (within3.length > 0) {
    for (const day of within3) claim(day.ymd, "within_3_days");
  } else {
    claim(open.find((day) => day.days > 3 && !claimed.has(day.ymd))?.ymd, "within_3_days");
  }

  const within5 = open.filter((day) => day.days >= 4 && day.days <= 5 && !claimed.has(day.ymd));
  if (within5.length > 0) {
    for (const day of within5) claim(day.ymd, "within_5_days");
  } else {
    claim(open.find((day) => day.days > 5 && !claimed.has(day.ymd))?.ymd, "within_5_days");
  }

  return claimed.get(deliveryYmd) ?? "later";
}

export function deliveryDateShippingUsd(tier: DeliveryDateShippingTier): number {
  switch (tier) {
    case "next_day":
      return NEXT_DAY_SHIPPING_USD;
    case "within_3_days":
      return WITHIN_3_DAYS_SHIPPING_USD;
    case "within_5_days":
    case "later":
      return WITHIN_5_DAYS_SHIPPING_USD;
  }
}

/** Storefront delivery wording. Fees stay the checkout constants above. */
export function usaScheduledDeliveryPolicyCopy(): string {
  return (
    `Choose a delivery date at checkout for a United States address. Same-day delivery is not available. ` +
    `Saturday and Sunday are closed. The next open delivery day is $${NEXT_DAY_SHIPPING_USD}, ` +
    `delivery within 3 days is $${WITHIN_3_DAYS_SHIPPING_USD}, and delivery within 5 days or a later open date is $${WITHIN_5_DAYS_SHIPPING_USD}. ` +
    `The delivery charge and earliest open date are shown on the product page, cart, and checkout before you pay.`
  );
}

export function deliveryDateShippingLabel(tier: DeliveryDateShippingTier): string {
  switch (tier) {
    case "next_day":
      return "Next-day delivery";
    case "within_3_days":
      return "Delivery within 3 days";
    case "within_5_days":
      return "Delivery within 5 days";
    case "later":
      return "Scheduled delivery";
  }
}

/**
 * Shipping for every product in the cart, from the selected delivery date.
 * Each unit pays the same date fee. The product price is not changed.
 */
export function quoteCartDeliveryDateShipping(input: {
  items: Array<{ quantity: number }>;
  deliveryDate: string;
  currency: DisplayCurrency;
  usdInrRate: number;
  now?: Date;
}): {
  deliveryDate: string;
  daysFromToday: number;
  tier: DeliveryDateShippingTier;
  label: string;
  perUnitUsd: number;
  totalCharge: number;
} {
  const now = input.now ?? new Date();
  const deliveryDate = effectiveScheduleDeliveryDate(input.deliveryDate, now);
  const daysFromToday = calendarDaysUntilDelivery(deliveryDate, now);
  const tier = deliveryDateShippingTier(deliveryDate, now);
  const perUnitUsd = deliveryDateShippingUsd(tier);
  const units = input.items.reduce((sum, item) => sum + Math.max(0, item.quantity), 0);
  const totalCharge = convertCurrency(perUnitUsd * units, "USD", input.currency, input.usdInrRate);
  return {
    deliveryDate,
    daysFromToday,
    tier,
    label: deliveryDateShippingLabel(tier),
    perUnitUsd,
    totalCharge: roundDisplayAmount(totalCharge, input.currency),
  };
}

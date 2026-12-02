/** Early Bird promo: fixed 15% off until end of this calendar day (America/New_York). */
export const EARLY_BIRD_DISCOUNT_PERCENT = 15 as const;

/** Last day the Early Bird popup / coupon claim is available (inclusive). */
export const EARLY_BIRD_ENDS_DATE = "2026-08-10";

/**
 * How far ahead customers can schedule delivery (America/New_York calendar days).
 * A fixed 2026-08-28 cap left every date greyed out after that campaign ended.
 */
export const SCHEDULE_DELIVERY_HORIZON_DAYS = 90;

/**
 * @deprecated Campaign-era cap. Use `scheduleDeliveryMaxDate()` for the live picker.
 */
export const SCHEDULE_DELIVERY_MAX_DATE = "2026-08-28";

/** Coupon validity window for Early Bird / welcome codes (hours). */
export const WELCOME_COUPON_HOURS = 1;

/** Calendar day key in America/New_York (YYYY-MM-DD). */
export function calendarDayKeyAmericaNy(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** True while Early Bird claims are still allowed (through EARLY_BIRD_ENDS_DATE inclusive). */
export function isEarlyBirdPromoActive(date = new Date()): boolean {
  return calendarDayKeyAmericaNy(date) <= EARLY_BIRD_ENDS_DATE;
}

function addIsoDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const next = new Date(Date.UTC(y!, m! - 1, d! + days));
  return next.toISOString().slice(0, 10);
}

/**
 * First selectable delivery date = the next open weekday after today
 * in America/New_York. Same-day is not offered. Saturday and Sunday are closed.
 */
export function scheduleDeliveryMinDate(date = new Date()): string {
  let cursor = addIsoDays(calendarDayKeyAmericaNy(date), 1);
  const max = scheduleDeliveryMaxDate(date);
  while (cursor <= max && isScheduleDeliveryClosedDay(cursor)) {
    cursor = addIsoDays(cursor, 1);
  }
  return cursor;
}

/** Latest selectable delivery date (inclusive) = today in America/New_York + horizon. */
export function scheduleDeliveryMaxDate(date = new Date()): string {
  return addIsoDays(calendarDayKeyAmericaNy(date), SCHEDULE_DELIVERY_HORIZON_DAYS);
}

/** Saturday and Sunday are closed. Weekday is taken from the calendar date itself. */
export function isScheduleDeliveryClosedDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const weekday = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
  return weekday === 0 || weekday === 6;
}

export function isValidScheduleDeliveryDate(
  value: string,
  now = new Date()
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  if (isScheduleDeliveryClosedDay(value)) return false;
  const min = scheduleDeliveryMinDate(now);
  const max = scheduleDeliveryMaxDate(now);
  return value >= min && value <= max;
}

/** ISO timestamp at end of the selected America/New_York calendar day (approx 23:59:59.999 ET). */
export function preferredDeliveryDateToIso(dateYmd: string): string {
  // Store noon UTC on that date so vendor APIs get a stable calendar day.
  return `${dateYmd}T16:00:00.000Z`;
}

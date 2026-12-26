"use client";

import {
  earliestOpenScheduleDeliveryDate,
  quoteCartDeliveryDateShipping,
} from "@blossompot/shared";
import { useCurrency } from "@/lib/currency-context";

function formatDate(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Earliest open delivery date and the fee for that date. Fees come from checkout rules. */
export function ProductDeliverySummary({ className = "" }: { className?: string }) {
  const { formatDisplay, displayCurrency, usdInrRate } = useCurrency();
  const earliest = earliestOpenScheduleDeliveryDate();
  const quote = quoteCartDeliveryDateShipping({
    items: [{ quantity: 1 }],
    deliveryDate: earliest,
    currency: displayCurrency,
    usdInrRate,
  });
  const fee = quote.totalCharge <= 0 ? "Free" : formatDisplay(quote.totalCharge);

  return (
    <p className={`text-sm text-slate-700 ${className}`}>
      Earliest delivery: <span className="font-semibold text-slate-900">{formatDate(earliest)}</span>
      {" · "}
      {quote.label}: <span className="font-semibold text-slate-900">{fee}</span>
      . Same-day delivery is not available. Saturday and Sunday are closed.
    </p>
  );
}

import { faqs } from "./site";

export type FaqItem = { q: string; a: string };

/**
 * Storefront FAQs. Delivery is United States only; the checkout date sets the shipping charge.
 */
export function faqsForCountry(_countryIso: string | null | undefined): FaqItem[] {
  const timing =
    "Shipping follows the delivery date chosen at checkout for a United States address. Next-day delivery is $18, delivery within 3 days is $16, and delivery within 5 days or later is $0. If a same-day date is available, that rate is $20. Deliveries are paused on Saturdays, Sundays, and U.S. national holidays.";
  const where =
    "BlossomPot delivers to addresses in the United States. You can order from anywhere. Enter the US recipient address at checkout to see the delivery date and shipping charge for that order.";

  return faqs.map((item) => {
    if (item.q === "How long does delivery take?") return { q: item.q, a: timing };
    if (item.q === "Where does BlossomPot deliver?") return { q: item.q, a: where };
    if (item.q === "Can I send a gift to a USA address?" || item.q === "Can I send a gift to the USA?") {
      return {
        q: item.q,
        a: "Yes. Orders can be placed from anywhere, and the recipient address must be in the United States. Delivery dates and shipping charges are shown at checkout.",
      };
    }
    return { q: item.q, a: item.a };
  });
}

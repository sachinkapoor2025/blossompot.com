import { faqs } from "./site";

export type FaqItem = { q: string; a: string };

/**
 * Storefront FAQs. Delivery coverage is the United States.
 */
export function faqsForCountry(_countryIso: string | null | undefined): FaqItem[] {
  const timing =
    "Delivery windows depend on the product and the US recipient address. Estimated timing is shown on the product page and at checkout.";
  const where =
    "We deliver flowers, cakes, and gifts to addresses across the United States. Enter the US recipient address at checkout to see available delivery windows.";

  return faqs.map((item) => {
    if (item.q === "How long does delivery take?") return { q: item.q, a: timing };
    if (item.q === "Where does BlossomPot deliver?") return { q: item.q, a: where };
    if (item.q === "Can I send a gift to a USA address?") {
      return {
        q: item.q,
        a: "Yes. BlossomPot delivers flowers, cakes, and gifts to addresses across the United States. Availability and estimated delivery times are shown on the product page and at checkout.",
      };
    }
    return { q: item.q, a: item.a };
  });
}

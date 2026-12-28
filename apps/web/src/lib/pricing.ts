import { cartTax, productTaxPercent, type CartItem } from "@blossompot/shared";

export function getDiscountPercent(price: number, compareAtPrice?: number): number | null {
  if (!compareAtPrice || compareAtPrice <= price) return null;
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}

/** Tax on taxed cart lines in the shopper's display currency. */
export function displayCartTax(
  items: readonly CartItem[],
  convert: (amount: number, from: string) => number,
  displayCurrency: string
): number {
  const taxed = items
    .filter((item) => productTaxPercent(item.taxPercent) > 0)
    .map((item) => ({
      price: convert(item.price, item.currency ?? "USD"),
      quantity: item.quantity,
      taxPercent: item.taxPercent,
    }));
  return taxed.length ? cartTax(taxed, displayCurrency) : 0;
}

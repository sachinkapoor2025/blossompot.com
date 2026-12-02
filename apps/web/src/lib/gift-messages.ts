/** Checkout gift-note suggestions. Add lines here; the picker shows up to seven. */
export const GIFT_MESSAGE_LIBRARY = [
  "Sending you lots of love and happiness. Hope this little surprise makes your day special!",
  "Thinking of you and wishing you endless smiles. With love!",
  "Distance means nothing when someone means everything. Sending you love!",
  "May this gift bring happiness, warmth, and beautiful memories to your life.",
  "Just a little something to remind you how special you are to me.",
  "Life is more beautiful with you in it. Sending hugs and lots of love!",
  "Hope this surprise brightens your day as much as you brighten mine.",
] as const;

const CHECKOUT_GIFT_MESSAGE_KEY = "blossompot_checkout_gift_messages";

export function pickGiftMessages(
  library: readonly string[] = GIFT_MESSAGE_LIBRARY,
  count = 7,
  random: () => number = Math.random
): string[] {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const message of library) {
    const text = message.trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    unique.push(text);
  }
  if (unique.length <= count) return unique;

  const copy = [...unique];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const swap = copy[i];
    copy[i] = copy[j];
    copy[j] = swap;
  }
  return copy.slice(0, count);
}

/** Same seven messages for this browser tab's checkout visit. */
export function loadCheckoutGiftMessages(): string[] {
  if (typeof window === "undefined") return pickGiftMessages();
  try {
    const raw = sessionStorage.getItem(CHECKOUT_GIFT_MESSAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (isStoredSuggestionList(parsed)) return parsed;
    }
  } catch {
    /* ignore unreadable session storage */
  }
  const picked = pickGiftMessages();
  try {
    sessionStorage.setItem(CHECKOUT_GIFT_MESSAGE_KEY, JSON.stringify(picked));
  } catch {
    /* private mode can reject session storage */
  }
  return picked;
}

function isStoredSuggestionList(value: unknown): value is string[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 7) return false;
  const allowed = new Set<string>(GIFT_MESSAGE_LIBRARY);
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string" || !allowed.has(item) || seen.has(item)) return false;
    seen.add(item);
  }
  return true;
}

export type GiftMessageChoice = number | "custom" | "unset";

/** Match a stored note to one of the visible suggestions, or treat it as custom. */
export function giftMessageChoice(message: string, suggestions: readonly string[]): GiftMessageChoice {
  const current = message.trim();
  if (!current) return "unset";
  const index = suggestions.indexOf(current);
  return index >= 0 ? index : "custom";
}

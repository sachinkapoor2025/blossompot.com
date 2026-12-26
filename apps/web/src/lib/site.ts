import { usaScheduledDeliveryPolicyCopy } from "@blossompot/shared";
import { categoryHref } from "./category-urls";
import { editorialCdnUrl } from "./editorial-cdn";

const BLOCKED_SUPPORT_PHONE_DIGITS = new Set(["16692603819", "6692603819"]);

function isBlockedSupportPhone(digits: string): boolean {
  const compact = digits.replace(/\D/g, "");
  if (!compact) return false;
  return BLOCKED_SUPPORT_PHONE_DIGITS.has(compact) || BLOCKED_SUPPORT_PHONE_DIGITS.has(compact.replace(/^1/, ""));
}

const DEFAULT_SUPPORT_PHONE_DISPLAY = "+91 92664 67887";
const DEFAULT_SUPPORT_PHONE_DIGITS = "919266467887";

/**
 * Customer WhatsApp / support phone. Defaults to +91 92664 67887.
 * The former +1 (669) 260-3819 number is never shown or used in wa.me links.
 */
const RAW_SUPPORT_PHONE = process.env.NEXT_PUBLIC_SUPPORT_PHONE?.trim() || DEFAULT_SUPPORT_PHONE_DISPLAY;
const SUPPORT_PHONE_DIGITS_RAW = RAW_SUPPORT_PHONE.replace(/\D/g, "");
const SUPPORT_PHONE_BLOCKED = isBlockedSupportPhone(SUPPORT_PHONE_DIGITS_RAW);
const SUPPORT_PHONE_DISPLAY = SUPPORT_PHONE_BLOCKED
  ? DEFAULT_SUPPORT_PHONE_DISPLAY
  : RAW_SUPPORT_PHONE;
const SUPPORT_PHONE_DIGITS = SUPPORT_PHONE_BLOCKED
  ? DEFAULT_SUPPORT_PHONE_DIGITS
  : SUPPORT_PHONE_DIGITS_RAW || DEFAULT_SUPPORT_PHONE_DIGITS;

if (
  process.env.NODE_ENV === "production" &&
  SUPPORT_PHONE_DIGITS &&
  /55501\d{2}$/.test(SUPPORT_PHONE_DIGITS)
) {
  throw new Error(
    "NEXT_PUBLIC_SUPPORT_PHONE must be set to a real phone number (555 placeholders are not allowed)."
  );
}

/** Optional US callback number. Shown only when NEXT_PUBLIC_US_SUPPORT_PHONE is set. */
const US_SUPPORT_PHONE = process.env.NEXT_PUBLIC_US_SUPPORT_PHONE?.trim() || "";
/** Optional verified business address. Shown only when NEXT_PUBLIC_BUSINESS_ADDRESS is set. */
const BUSINESS_ADDRESS = process.env.NEXT_PUBLIC_BUSINESS_ADDRESS?.trim() || "";

export const site = {
  name: "BlossomPot",
  domain: "blossompot.com",
  legalName: "Divit Global Ventures",
  foundingDate: "2024",
  tagline: "Flowers ♥ Cakes ♥ Gifts — Delivering Smiles",
  description:
    "BlossomPot.com — premium online gifting for flowers, bouquets, cakes, and curated gifts with USA delivery. Elegant designs for birthdays, anniversaries, Valentine's Day, Mother's Day, and more.",
  supportEmail: "support@blossompot.com",
  phone: SUPPORT_PHONE_DISPLAY,
  whatsapp: SUPPORT_PHONE_DIGITS,
  whatsappDisplay: SUPPORT_PHONE_DISPLAY,
  usPhone: US_SUPPORT_PHONE,
  businessAddress: BUSINESS_ADDRESS,
  whatsappGroupInviteUrl: "",
  logoSrc: "/logo.png",
  /** Square B+flowerpot mark for favicons / app icons (no wordmark, no taglines). */
  logoMarkSrc: "/icon-512.png",
  /** Full B+Blossompot logo on white — Open Graph / social share (1200×630). */
  logoPngSrc: "/logo-og.png",
  primaryColor: "#C23A6B",
  navBlue: "#E07A9A",
  accentColor: "#1A3D34",
} as const;

/** Public URL for the “Send Flower & Cake Combos to USA” page. */
export const flowerCakeCombosPath = "/flower-cake-combos-to-usa";

/** Featured gift collections in the header mega-menu style. */
export const giftSetsMenu = {
  label: "Gift Collections",
  items: [
    { label: "Flowers", href: categoryHref("flowers"), category: "flowers" },
    { label: "Flower Bouquets", href: categoryHref("flower-bouquets"), category: "flower-bouquets" },
    { label: "Cakes", href: categoryHref("cakes"), category: "cakes" },
    { label: "Gift Hampers", href: categoryHref("gift-hampers"), category: "gift-hampers" },
    { label: "Gift Catalog", href: flowerCakeCombosPath },
  ],
} as const;

/** @deprecated Use giftSetsMenu — kept for transitional imports. */

export const navItems = [
  { label: "Home", href: "/" },
  { label: "Flowers", href: categoryHref("flowers"), category: "flowers" },
  { label: "Bouquets", href: categoryHref("flower-bouquets"), category: "flower-bouquets" },
  { label: "Cakes", href: categoryHref("cakes"), category: "cakes" },
  { label: "Birthday", href: categoryHref("birthday-gifts"), category: "birthday-gifts" },
  { label: "Anniversary", href: categoryHref("anniversary-gifts"), category: "anniversary-gifts" },
  { label: "New Year", href: categoryHref("new-year"), category: "new-year" },
  { label: "Valentine's", href: "/valentines-day", category: "valentines-day-gifts" },
  { label: "Hampers", href: categoryHref("gift-hampers"), category: "gift-hampers" },
  { label: "Flower & Cake Combo", href: flowerCakeCombosPath },
] as const;

export type CityNavLink = {
  label: string;
  slug: string;
  href?: string;
  menuLabel?: string;
};

export const cityLinks: readonly CityNavLink[] = [
  { label: "California", slug: "california" },
  { label: "New York", slug: "new-york" },
  { label: "Texas", slug: "texas" },
  { label: "Florida", slug: "florida" },
  { label: "New Jersey", slug: "new-jersey" },
  { label: "Los Angeles", slug: "los-angeles" },
  { label: "San Francisco", slug: "san-francisco" },
  { label: "Chicago", slug: "chicago" },
  { label: "Houston", slug: "houston" },
  { label: "Dallas", slug: "dallas" },
  { label: "Austin", slug: "austin" },
  { label: "Atlanta", slug: "atlanta" },
  { label: "Seattle", slug: "seattle" },
  { label: "Miami", slug: "miami" },
  { label: "Boston", slug: "boston" },
  { label: "Denver", slug: "denver" },
];

export function cityNavHref(link: CityNavLink): string {
  return link.href ?? `/gifts-to-${link.slug}`;
}

export function cityNavMenuLabel(link: CityNavLink): string {
  return link.menuLabel ?? `Gifts to ${link.label}`;
}

export function isUsCityNavLink(link: CityNavLink): boolean {
  return !link.href;
}

export const usCityLinks = cityLinks.filter(isUsCityNavLink);

/** USA flower delivery. International flower-delivery URLs redirect here. */
export const countriesMenu = {
  label: "Delivery",
  items: [{ label: "Flower Delivery in USA", href: "/flower-delivery-usa", slug: "usa" as const }],
} as const;

const newYearBanner = {
  src: "/banners/home-banner-happy-new-year.jpg",
  alt: "BlossomPot Happy New Year — new dreams, new celebrations, and new happiness, delivered across the USA",
  href: categoryHref("new-year"),
  layout: "full" as const,
  eyebrow: "BLOSSOMPOT",
  title: "Happy",
  titleAccent: "New Year",
  description: "New dreams, new celebrations, new happiness.",
  cta: "Shop New Year Gifts",
  pill: "Flowers · Cakes · Gifts",
};

const valentinesBanner = {
  src: "/banners/home-banner-valentines-day.jpg",
  alt: "BlossomPot Valentine's Day — flowers, cakes, gifts, and more, delivered across the USA",
  href: "/valentines-day",
  layout: "full" as const,
  eyebrow: "BLOSSOMPOT",
  title: "Valentine's",
  titleAccent: "Day",
  description: "Flowers, cakes, gifts, and more.",
  cta: "Shop Valentine's Gifts",
  pill: "Flowers · Cakes · Gifts",
};

/**
 * Homepage banners. Edit the objects above to change artwork or copy.
 * New Year stays through 7 January 2027. Valentine's Day is prepared to appear
 * from 1 January 2027 through 14 February 2027. Christmas is not shown.
 */
export function activeHomeBanners(now = new Date()): Array<typeof newYearBanner | typeof valentinesBanner> {
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const banners: Array<typeof newYearBanner | typeof valentinesBanner> = [];
  if (day <= "2027-01-07") banners.push(newYearBanner);
  if (day >= "2027-01-01" && day <= "2027-02-14") banners.push(valentinesBanner);
  if (banners.length === 0) banners.push(valentinesBanner);
  return banners;
}

/** @deprecated Use activeHomeBanners() so seasonal slides follow the calendar. */
export const homeBanners = [newYearBanner, valentinesBanner] as const;

export const homeCategoryOrder = [
  "flowers",
  "flower-bouquets",
  "cakes",
  "birthday-gifts",
  "anniversary-gifts",
  "gift-hampers",
  "personalized-gifts",
] as const;

export const setSizeCategoryOrder = [] as const;

/** All public storefront category slugs (SEO routes + homepage sections). */
export const categoryOrder = [
  ...homeCategoryOrder,
  "christmas",
  "new-year",
  "valentines-day-gifts",
  "mothers-day-gifts",
  "wedding-gifts",
  "celebration-gifts",
] as const;

export function orderCategories<T extends { slug: string }>(categories: readonly T[]): T[] {
  const rank = new Map<string, number>(homeCategoryOrder.map((slug, index) => [slug, index]));
  return [...categories].sort((a, b) => (rank.get(a.slug) ?? 99) - (rank.get(b.slug) ?? 99));
}

/** Visible WhatsApp CTA text. Never prints the retired +1 (669) 260-3819 number. */
export function whatsappLinkLabel(fallback = "Chat on WhatsApp"): string {
  const display = site.whatsappDisplay.trim();
  return display || fallback;
}

export function whatsappChatUrl(message = "Hi BlossomPot, I need help with a gift order."): string {
  const digits = (site.whatsapp.replace(/\D/g, "") || DEFAULT_SUPPORT_PHONE_DIGITS).replace(/^0+/, "");
  const text = message.trim() || "Hi BlossomPot, I need help with a gift order.";
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export const testimonials = [
  {
    name: "Emily",
    country: "USA",
    city: "New York",
    rating: 5,
    timeAgo: "3 days ago",
    image: editorialCdnUrl("testimonial-emily.jpg"),
    text: "I sent an anniversary bouquet to my sister in New York. The roses arrived fresh, beautifully arranged, and she said they looked just like the photos. BlossomPot made the gift feel effortless.",
  },
  {
    name: "Sarah",
    country: "USA",
    city: "Chicago",
    rating: 5,
    timeAgo: "1 week ago",
    image: editorialCdnUrl("testimonial-sarah.jpg"),
    text: "I sent a birthday bouquet to my mum in Chicago. It arrived on the day we chose, looked lovely, and the handwritten card made her morning. Delivery was smooth the whole way.",
  },
  {
    name: "Priya",
    country: "USA",
    city: "Houston",
    rating: 5,
    timeAgo: "2 weeks ago",
    image: editorialCdnUrl("testimonial-priya.jpg"),
    text: "I ordered flowers and a small cake for my wife in Houston. Everything arrived beautifully presented on her birthday, and the gift looked as elegant as the photos. She was thrilled.",
  },
  {
    name: "Jessica",
    country: "USA",
    city: "Seattle",
    rating: 5,
    timeAgo: "3 weeks ago",
    image: editorialCdnUrl("testimonial-jessica.jpg"),
    text: "I sent a bouquet to my friend in Seattle for her new home. The flowers were fresh and elegant, carefully packed, and looked just like the listing. It made the house feel welcoming.",
  },
  {
    name: "Amanda",
    country: "USA",
    city: "Miami",
    rating: 5,
    timeAgo: "1 month ago",
    image: editorialCdnUrl("testimonial-amanda.jpg"),
    text: "I ordered a surprise flower hamper for my sister in Miami. It arrived beautifully packed on the date we picked, and she loved the mix of blooms. I'll order again for her birthday.",
  },
] as const;

export const faqs = [
  {
    q: "What does BlossomPot deliver?",
    a: "Flowers, bouquets, cakes, gift hampers, personalized gifts, plants, and occasion collections for birthdays, anniversaries, Valentine's Day, Mother's Day, weddings, and more — with delivery across the USA.",
  },
  {
    q: "How long does delivery take?",
    a: usaScheduledDeliveryPolicyCopy(),
  },
  {
    q: "Can I add a gift message?",
    a: "Yes. Most products support a personal gift message and delivery date preferences at checkout.",
  },
  {
    q: "Where does BlossomPot deliver?",
    a: "We deliver flowers, cakes, and gifts to addresses across the United States. Enter the US recipient address at checkout to see available delivery windows.",
  },
  {
    q: "What payment methods do you accept?",
    a: "Secure checkout via Stripe (USD cards) and Razorpay (INR — UPI, cards, netbanking) where enabled.",
  },
  {
    q: "Can I track my order?",
    a: "Yes. After purchase you receive order confirmation and can track status from your account or order page.",
  },
  {
    q: "What is BlossomPot's delivery charge?",
    a: usaScheduledDeliveryPolicyCopy(),
  },
  {
    q: "Can I choose a delivery date for my gift?",
    a: "Yes. Select your preferred delivery date at checkout where available. Delivery dates and timeslots are subject to change based on product and recipient location.",
  },
  {
    q: "Can I change or cancel my order once it is placed?",
    a: "If your order has not been processed or prepared for delivery, you may be able to modify or cancel it. Please contact our support team right away with your order information.",
  },
  {
    q: "What if the recipient is not there at the time of delivery?",
    a: "If the recipient is not available, the delivery partner may follow the available delivery instructions or attempt delivery again. For assistance with a specific order, please contact our support team.",
  },
  {
    q: "What if my gift is received damaged or with a problem?",
    a: "Please contact BlossomPot support immediately if your order arrives damaged or if there is an issue with the product. Providing your order information and photos of the product and packaging can assist us in investigating and resolving the matter.",
  },
  {
    q: "How fresh are flowers from BlossomPot?",
    a: "Our goal is to provide fresh flowers and arrangements that are carefully prepared. The flowers are seasonal and naturally unique so exact varieties, colours or appearance may differ from time to time based on local availability.",
  },
  {
    q: "Can I send a gift to a USA address?",
    a: "Yes. BlossomPot delivers flowers, cakes, and gifts to addresses across the United States. Availability and estimated delivery times are shown on the product page and at checkout.",
  },
  {
    q: "Can I order flowers, cakes and other gifts in same order?",
    a: "Yes. You can browse through flowers, cakes, gift hampers, personalized gifts, plants and other products on BlossomPot. The products available and the delivery options may differ depending on the items you select.",
  },
  {
    q: "How can I contact BlossomPot if I need help with my order?",
    a: "If you need any help with an order, delivery or any other question please contact the BlossomPot support team via the email or WhatsApp support options on our website.",
  },
] as const;

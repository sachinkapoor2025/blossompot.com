/**
 * Conversion-focused marketing email templates for BlossomPot.
 *
 * Edit the CONFIG objects below to update images, copy, CTAs, and links —
 * then rebuild / open Admin → Email → Templates to sync starters.
 *
 * Both builders emit table + inline-CSS HTML for Gmail / Outlook / Apple Mail.
 */

import {
  HOME_PAGE_INDEPENDENCE_DAY_BANNER_ALT,
  HOME_PAGE_INDEPENDENCE_DAY_BANNER_URL,
} from "./home-page-banners";
import { EMAIL_IMAGES, emailCardImage, emailDisplayHeight, emailImgAttributes } from "./email-images";
import { cdnUploadUrl } from "./image-url";

const SITE = "https://www.blossompot.com";
const SITE_SHORT = "https://blossompot.com";
const SHOP = `${SITE}/products`;
const HAMPERS = `${SITE}/gift-hampers`;
const LOGO = `${SITE}/logo.png`;
const HERO = `${SITE}/banners/banner-independence-day-2026.png`;
const FB = `${SITE}/email-templates/icons/facebook.png`;
const IG = `${SITE}/email-templates/icons/instagram.png`;

// ─── Palette ───────────────────────────────────────────────────────────────
const NAVY = "#183a68";
const GOLD = "#c9a227";
const RED = "#c41e3a";
const CREAM = "#fff8ef";
const PAGE_BG = "#f3eee6";
const WHITE = "#ffffff";
/** Tiranga-inspired accents for Independence Day emails */
const SAFFRON = "#ff9933";
const INDIA_GREEN = "#138808";

export type CampaignCard = {
  name: string;
  description: string;
  imageUrl: string;
  href: string;
  buttonText: string;
  badge?: string;
  priceLabel?: string;
  /**
   * Display height at width 260. Set only when the intrinsic ratio is known.
   * Outlook uses this attribute; other clients keep height:auto.
   */
  imageHeight?: number;
};

export type CampaignBenefit = {
  icon: string;
  title: string;
  description: string;
};

/** Shared shape for offer-style campaign emails (hero, benefits, 4 category cards, mid-CTA). */
export type OfferStyleEmailConfig = {
  preheader: string;
  logoUrl: string;
  logoHref: string;
  heroImageUrl: string;
  heroImageHref: string;
  heroImageAlt: string;
  /** Display height at width 600. Outlook uses the attribute; others keep height:auto. */
  heroImageHeight?: number;
  /** Fallback behind the hero while the image loads. */
  heroImageBg?: string;
  /**
   * When false, the email does not include a homepage hero image.
   * Birthday gifts uses catalogue product cards instead of the storefront banner.
   */
  includeHeroImage?: boolean;
  /** Display height of the header logo at width 168. */
  logoDisplayHeight?: number;
  offerEyebrow: string;
  offerHeadline: string;
  offerSubhead: string;
  offerBody: string;
  ctaText: string;
  ctaHref: string;
  benefitsHeading: string;
  benefits: readonly CampaignBenefit[];
  categoriesHeading: string;
  categoriesSubheading: string;
  categories: readonly CampaignCard[];
  midCtaHeading: string;
  midCtaBody: string;
  midCtaText: string;
  midCtaHref: string;
  footerTagline: string;
  websiteUrl: string;
  websiteLabel: string;
  orderEmail: string;
  facebookUrl: string;
  facebookIconUrl: string;
  instagramUrl: string;
  instagramIconUrl: string;
  copyrightText: string;
  unsubscribeLabel: string;
  footerLogoUrl?: string;
};

/** ═══════════════ TEMPLATE 1 — Free Shipping Above $7 ═══════════════ */
export const FREE_SHIPPING_EMAIL_CONFIG = {
  templateId: "free-shipping-above-7",
  name: "Free Shipping Above $7",
  subject: "FREE SHIPPING on Orders Above $7 (₹667.73) — BlossomPot",
  preheader: "Free shipping on orders above $7 (₹667.73). Premium gifts ships from the USA.",
  logoUrl: LOGO,
  logoHref: SITE,
  heroImageUrl: HERO,
  heroImageHref: SHOP,
  heroImageAlt: "BlossomPot — Free shipping on gift orders above $7",
  logoDisplayHeight: emailDisplayHeight(EMAIL_IMAGES.logo, 168),
  heroImageHeight: emailDisplayHeight(EMAIL_IMAGES.independenceHero, 600),
  offerEyebrow: "RAKSHA BANDHAN OFFER",
  offerHeadline: "FREE SHIPPING",
  offerSubhead: "On Orders Above $7 (₹667.73)",
  offerBody:
    "Send love across America with premium flowers and gifts — and enjoy free domestic shipping when your order is $7 or more. Ships from California. No customs delays.",
  ctaText: "Shop Now",
  ctaHref: SHOP,
  benefitsHeading: "Why Shop BlossomPot",
  benefits: [
    { icon: "🚚", title: "Fast USA Delivery", description: "5–7 business days to all 50 states." },
    { icon: "✨", title: "Premium Quality gifts", description: "Designer threads, gift-ready packaging." },
    { icon: "🔒", title: "Secure Checkout", description: "Pay safely with Stripe or Razorpay." },
    { icon: "🇺🇸", title: "Ships From USA", description: "California fulfillment — no customs." },
  ] satisfies CampaignBenefit[],
  categoriesHeading: "Featured gift Categories",
  categoriesSubheading: "Pick the perfect gift for every bond this celebration.",
  categories: [
    {
      name: "Single gift",
      description: "Classic & designer threads for brother.",
      ...emailCardImage(EMAIL_IMAGES.flowers),
      href: `${SITE}/flowers`,
      buttonText: "Shop Now",
    },
    {
      name: "gift Combo",
      description: "gift with chocolates & festive treats.",
      ...emailCardImage(EMAIL_IMAGES.gourmetGifts),
      href: `${SITE}/gift-hampers`,
      buttonText: "Shop Now",
    },
    {
      name: "Kids gift",
      description: "Fun designs little brothers love.",
      ...emailCardImage(EMAIL_IMAGES.cakes),
      href: `${SITE}/cakes`,
      buttonText: "Shop Now",
    },
    {
      name: "Bhaiya Bhabhi",
      description: "Matching sets for brother & bhabhi.",
      ...emailCardImage(EMAIL_IMAGES.freshFlowers),
      href: `${SITE}/anniversary-gifts`,
      buttonText: "Shop Now",
    },
  ] satisfies CampaignCard[],
  midCtaHeading: "Ready to Send Your gift?",
  midCtaBody: "Orders $7+ ship free across the USA. Shop the festive collection today.",
  midCtaText: "Shop Free Shipping Deals",
  midCtaHref: SHOP,
  footerTagline: "Connecting Hearts Across Borders",
  websiteUrl: SITE,
  websiteLabel: "www.blossompot.com",
  orderEmail: "support@blossompot.com",
  facebookUrl: "https://www.facebook.com/profile.php?id=61594220485535",
  facebookIconUrl: FB,
  instagramUrl: "https://www.instagram.com/blossompot_official/",
  instagramIconUrl: IG,
  copyrightText: "© 2026 BlossomPot. All Rights Reserved.",
  unsubscribeLabel: "Unsubscribe",
} as const;

/** ═══════════════ TEMPLATE — Anniversary gifts ═══════════════ */
export const ANNIVERSARY_EMAIL_CONFIG = {
  templateId: "anniversary-gifts",
  name: "Anniversary Gifts",
  subject: "Celebrate your anniversary with flowers, cakes & gifts — BlossomPot",
  preheader:
    "Romantic roses, celebration cakes, and gift hampers delivered across the USA. Make this anniversary unforgettable.",
  logoUrl: LOGO,
  logoHref: SITE,
  logoDisplayHeight: 120,
  heroImageUrl: cdnUploadUrl("editorial/tile-anniversary.jpg"),
  heroImageHref: `${SITE}/anniversary-gifts`,
  heroImageAlt: "Anniversary roses and gifts from BlossomPot",
  /** 1800×1671 editorial JPEG, displayed at 600px wide. */
  heroImageHeight: 557,
  heroImageBg: CREAM,
  offerEyebrow: "ANNIVERSARY COLLECTION",
  offerHeadline: "Celebrate Your Love Story",
  offerSubhead: "Flowers, cakes & gifts made for anniversaries",
  offerBody:
    "Mark another year together with florist-quality roses, elegant cakes, and curated hampers. Nationwide USA delivery with estimated windows shown at checkout.",
  ctaText: "Shop Anniversary Gifts",
  ctaHref: `${SITE}/anniversary-gifts`,
  benefitsHeading: "Why Couples Choose BlossomPot",
  benefits: [
    { icon: "🌹", title: "Romantic florals", description: "Roses, mixed bouquets, and premium arrangements." },
    { icon: "🎂", title: "Celebration cakes", description: "Pair blooms with a cake they will remember." },
    { icon: "🚚", title: "USA delivery", description: "Reliable nationwide shipping with estimated windows at checkout." },
    { icon: "💌", title: "Personal gift note", description: "Add a message at checkout — we handle the rest." },
  ] satisfies CampaignBenefit[],
  categoriesHeading: "Gifts They Will Treasure",
  categoriesSubheading: "Choose flowers, cakes, or a hamper — or combine them for a complete surprise.",
  categories: [
    {
      name: "Anniversary Gifts",
      description: "Curated roses, combos, and keepsakes for the date that matters.",
      imageUrl: cdnUploadUrl("editorial/tile-anniversary.jpg"),
      imageHeight: 241,
      href: `${SITE}/anniversary-gifts`,
      buttonText: "Shop Now",
    },
    {
      name: "Flower Bouquets",
      description: "Hand-tied bouquets that arrive fresh and gift-ready.",
      imageUrl: cdnUploadUrl("editorial/tile-bouquets.jpg"),
      imageHeight: 184,
      href: `${SITE}/bouquets`,
      buttonText: "Shop Now",
    },
    {
      name: "Cakes",
      description: "Celebration cakes to share after the bouquet is opened.",
      imageUrl: cdnUploadUrl("editorial/tile-cakes.jpg"),
      imageHeight: 202,
      href: `${SITE}/cakes`,
      buttonText: "Shop Now",
    },
    {
      name: "Gift Hampers",
      description: "Gourmet hampers for a fuller, more memorable gift.",
      imageUrl: cdnUploadUrl("editorial/tile-hampers.jpg"),
      imageHeight: 195,
      href: `${SITE}/gift-hampers`,
      buttonText: "Shop Now",
    },
  ] satisfies CampaignCard[],
  midCtaHeading: "Make This Anniversary Unforgettable",
  midCtaBody: "Choose a delivery date, add a personal note, and we will take care of the rest.",
  midCtaText: "Browse Anniversary Gifts",
  midCtaHref: `${SITE}/anniversary-gifts`,
  footerTagline: "Thoughtful gifts for meaningful moments",
  websiteUrl: SITE,
  websiteLabel: "www.blossompot.com",
  orderEmail: "support@blossompot.com",
  facebookUrl: "https://www.facebook.com/profile.php?id=61594220485535",
  facebookIconUrl: FB,
  instagramUrl: "https://www.instagram.com/blossompot_official/",
  instagramIconUrl: IG,
  copyrightText: "© 2026 BlossomPot. All Rights Reserved.",
  unsubscribeLabel: "Unsubscribe",
} as const;

/**
 * Published catalogue products used in the birthday email.
 * Identity and price match `blossompot-catalog.json`.
 * Photos are the same-origin JPEGs in EMAIL_IMAGES — Outlook does not render WebP,
 * and several catalogue `.jpg` URLs are not safe to embed.
 */
export const BIRTHDAY_EMAIL_PRODUCTS = [
  {
    slug: "garden-romance-premium",
    name: "Garden Romance Premium",
    description: "Send Garden Romance Premium across the USA with BlossomPot.",
    price: 89.49,
    image: EMAIL_IMAGES.gardenRomance,
  },
  {
    slug: "meant-to-be-bouquet-deluxe",
    name: "Meant To Be Bouquet Deluxe",
    description: "Send Meant To Be Bouquet Deluxe across the USA with BlossomPot.",
    price: 89.49,
    image: EMAIL_IMAGES.meantToBeBouquet,
  },
  {
    slug: "the-congrats-cake",
    name: "The CONGRATS Cake",
    description: "Send The CONGRATS Cake across the USA with BlossomPot.",
    price: 68.49,
    image: EMAIL_IMAGES.congratsCake,
  },
  {
    slug: "elegant-rose-indulgence-hamper",
    name: "Elegant Rose Indulgence Hamper",
    description: "Send Elegant Rose Indulgence Hamper across the USA with BlossomPot.",
    price: 82.49,
    image: EMAIL_IMAGES.elegantRoseHamper,
  },
] as const;

function birthdayProductCards(): CampaignCard[] {
  return BIRTHDAY_EMAIL_PRODUCTS.map((product) => ({
    name: product.name,
    description: product.description,
    ...emailCardImage(product.image),
    href: `${SITE}/products/${product.slug}`,
    buttonText: "Buy Now",
    priceLabel: `$${product.price.toFixed(2)}`,
  }));
}

/** ═══════════════ TEMPLATE — Birthday gifts ═══════════════ */
export const BIRTHDAY_EMAIL_CONFIG = {
  templateId: "birthday-gifts",
  name: "Birthday Gifts",
  subject: "Make their birthday bloom — cakes, flowers & gifts from BlossomPot",
  preheader:
    "Birthday cakes, bright bouquets, and gift hampers delivered across the USA.",
  logoUrl: LOGO,
  logoHref: SITE,
  /** Homepage hero is not included. These fields stay so the shared offer type is satisfied. */
  includeHeroImage: false,
  heroImageUrl: EMAIL_IMAGES.gardenRomance.url,
  heroImageHref: `${SITE}/products/garden-romance-premium`,
  heroImageAlt: "Garden Romance Premium",
  logoDisplayHeight: emailDisplayHeight(EMAIL_IMAGES.logo, 168),
  offerEyebrow: "BIRTHDAY COLLECTION",
  offerHeadline: "Make Their Birthday Bloom",
  offerSubhead: "Cakes, flowers & gifts delivered on the day they celebrate",
  offerBody:
    "Send a birthday they will talk about — designer cakes, colorful bouquets, and thoughtful hampers with USA delivery. Pick a date at checkout and add a personal message.",
  ctaText: "Shop Birthday Gifts",
  ctaHref: `${SITE}/birthday-gifts`,
  benefitsHeading: "Birthday Gifting, Made Simple",
  benefits: [
    { icon: "🎂", title: "Celebration cakes", description: "Chocolate, floral, and designer birthday cakes." },
    { icon: "🌸", title: "Fresh flowers", description: "Bright bouquets that arrive looking their best." },
    { icon: "🚚", title: "On-time delivery", description: "Nationwide USA shipping with estimated windows at checkout." },
    { icon: "🎁", title: "Hampers & extras", description: "Complete the surprise with a curated gift box." },
  ] satisfies CampaignBenefit[],
  categoriesHeading: "Everything for the Birthday",
  categoriesSubheading: "Fresh flowers, a celebration cake, and a rose hamper — each ready to send.",
  categories: birthdayProductCards(),
  midCtaHeading: "Do Not Miss Their Special Day",
  midCtaBody: "Choose a delivery date, add a cake or bouquet, and we will deliver the celebration.",
  midCtaText: "Browse Birthday Gifts",
  midCtaHref: `${SITE}/birthday-gifts`,
  footerTagline: "Thoughtful gifts for meaningful moments",
  websiteUrl: SITE,
  websiteLabel: "www.blossompot.com",
  orderEmail: "support@blossompot.com",
  facebookUrl: "https://www.facebook.com/profile.php?id=61594220485535",
  facebookIconUrl: FB,
  instagramUrl: "https://www.instagram.com/blossompot_official/",
  instagramIconUrl: IG,
  copyrightText: "© 2026 BlossomPot. All Rights Reserved.",
  unsubscribeLabel: "Unsubscribe",
} as const;

/** ═══════════════ TEMPLATE 2 — Starting at ₹343 / $3.99 ═══════════════ */
export const STARTING_PRICE_EMAIL_CONFIG = {
  templateId: "rakhi-starting-265",
  name: "Gifts Starting at ₹343",
  subject: "Beautiful Gifts Starting at Only ₹343 ($3.99) — Limited Time",
  preheader: "Limited time: beautiful gifts from ₹343 ($3.99). Grab this celebration offer.",
  logoUrl: LOGO,
  logoHref: SITE,
  heroImageUrl: HERO,
  heroImageHref: SHOP,
  heroImageAlt: "Beautiful gifts starting at ₹343 ($3.99) — BlossomPot",
  urgencyText: "⚡ Limited Time Offer",
  offerEyebrow: "FESTIVE DEAL",
  offerHeadline: "Beautiful gifts",
  offerSubhead: "Starting at Only ₹343 ($3.99)",
  offerBody:
    "Celebrate celebration without stretching your budget. Explore premium designs — singles, sets, kids styles, and Bhaiya-Bhabhi pairs — with festive packaging and USA delivery.",
  ctaText: "Grab This Offer",
  ctaHref: SHOP,
  sections: [
    {
      heading: "Best Sellers",
      subheading: "Most-loved designs sisters order again and again.",
      cards: [
        {
          name: "Pink Multi-Stone gift",
          description: "Elegant festive favorite for brother.",
          ...emailCardImage(EMAIL_IMAGES.flowers),
          href: `${SITE}/flowers`,
          buttonText: "Shop Now",
          badge: "BEST SELLER",
          priceLabel: "From $3.99",
        },
        {
          name: "Om Designer gift",
          description: "Spiritual motif with premium finish.",
          ...emailCardImage(EMAIL_IMAGES.freshFlowers),
          href: `${SITE}/flowers`,
          buttonText: "Shop Now",
          badge: "HOT",
          priceLabel: "From $3.99",
        },
      ] satisfies CampaignCard[],
    },
    {
      heading: "gift Sets",
      subheading: "Multi-piece packs for more than one brother.",
      cards: [
        {
          name: "Set of 2 gifts",
          description: "Coordinated twin packs — one delivery.",
          ...emailCardImage(EMAIL_IMAGES.gourmet),
          href: `${SITE}/products`,
          buttonText: "Shop Sets",
          badge: "SET",
          priceLabel: "Value pack",
        },
        {
          name: "Set of 3 gifts",
          description: "Perfect for multi-brother households.",
          ...emailCardImage(EMAIL_IMAGES.gourmetGifts),
          href: `${SITE}/products`,
          buttonText: "Shop Sets",
          badge: "SET",
          priceLabel: "Value pack",
        },
      ] satisfies CampaignCard[],
    },
    {
      heading: "Kids gifts",
      subheading: "Cartoon-bright styles for little brothers.",
      cards: [
        {
          name: "BRO Kids gift",
          description: "Soft, playful, child-friendly threads.",
          ...emailCardImage(EMAIL_IMAGES.cakes),
          href: `${SITE}/cakes`,
          buttonText: "Shop Kids",
          badge: "KIDS",
          priceLabel: "From $3.99",
        },
        {
          name: "Chhota Bheem Kids",
          description: "Fun character designs kids adore.",
          ...emailCardImage(EMAIL_IMAGES.birthdayExtra),
          href: `${SITE}/cakes`,
          buttonText: "Shop Kids",
          badge: "KIDS",
          priceLabel: "Combo deals",
        },
      ] satisfies CampaignCard[],
    },
    {
      heading: "Bhaiya-Bhabhi gifts",
      subheading: "Matching rakhi + lumba sets for the couple.",
      cards: [
        {
          name: "Bhaiya Bhabhi Set",
          description: "Coordinated designs for brother & bhabhi.",
          ...emailCardImage(EMAIL_IMAGES.anniversary),
          href: `${SITE}/anniversary-gifts`,
          buttonText: "Shop Sets",
          badge: "SET",
          priceLabel: "Gift ready",
        },
        {
          name: "Lumba gift",
          description: "Bracelet-style elegance for bhabhi.",
          ...emailCardImage(EMAIL_IMAGES.bouquets),
          href: `${SITE}/products`,
          buttonText: "Shop Lumba",
          badge: "NEW",
          priceLabel: "Premium",
        },
      ] satisfies CampaignCard[],
    },
  ],
  midCtaHeading: "Don't Miss This Festive Deal",
  midCtaBody: "Beautiful giftss from ₹343 ($3.99). Limited-time pricing — order for USA delivery today.",
  midCtaText: "Grab This Offer",
  midCtaHref: SHOP,
  footerTagline: "Connecting Hearts Across Borders",
  websiteUrl: SITE,
  websiteLabel: "www.blossompot.com",
  orderEmail: "support@blossompot.com",
  facebookUrl: "https://www.facebook.com/profile.php?id=61594220485535",
  facebookIconUrl: FB,
  instagramUrl: "https://www.instagram.com/blossompot_official/",
  instagramIconUrl: IG,
  copyrightText: "© 2026 BlossomPot. All Rights Reserved.",
  unsubscribeLabel: "Unsubscribe",
} as const;

/** ═══════════════ TEMPLATE 3 — Shop More, Save More ($10.99 / ₹1,046) ═══════════════ */
export const SHOP_MORE_SAVE_MORE_EMAIL_CONFIG = {
  templateId: "shop-more-save-more",
  name: "Are you Looking to Send gifts to USA?",
  subject: "Are you Looking to Send gifts to USA? 💝✨",
  preheader:
    "Are you looking to send gift to USA? Shop more, save more on cart value above $10.99 / ₹1,046. Premium gifts with USA delivery.",
  logoUrl: LOGO,
  logoHref: SITE_SHORT,
  logoTagline: "Connecting Hearts Across Borders",
  heroImageUrl: `${SITE}/email-templates/shop-more-save-more-hero-1046.png`,
  heroImageHref: SITE_SHORT,
  heroImageAlt: "Are you Looking to Send gifts to USA? Shop More, Save More — Cart value above $10.99 / ₹1,046",
  offerEyebrow: "RAKSHA BANDHAN SPECIAL",
  offerHeadline: "Are you Looking to Send gifts to USA? 💝✨",
  offerSubhead: "Shop More, Save More",
  offerThreshold: "Cart Value Above $10.99 / ₹1,046",
  offerBody:
    "Celebrate celebration with premium flowers and gifts, combos, and hampers — delivered across America from our California warehouse. Add more to your cart and unlock festive savings.",
  ctaText: "Shop Now",
  ctaHref: SITE_SHORT,
  categoriesHeading: "Shop by Category",
  categoriesSubheading: "Tap a collection to find the perfect gift for every bond.",
  categories: [
    {
      name: "Single gift",
      description: "Classic & designer threads for brother.",
      ...emailCardImage(EMAIL_IMAGES.flowers),
      href: `${SITE}/flowers`,
      buttonText: "Shop Now",
    },
    {
      name: "Bhaiya Bhabhi gift",
      description: "Matching sets for brother & bhabhi.",
      ...emailCardImage(EMAIL_IMAGES.freshFlowers),
      href: `${SITE}/anniversary-gifts`,
      buttonText: "Shop Now",
    },
    {
      name: "Kids gift",
      description: "Fun designs little brothers love.",
      ...emailCardImage(EMAIL_IMAGES.cakes),
      href: `${SITE}/cakes`,
      buttonText: "Shop Now",
    },
    {
      name: "Lumba gift",
      description: "Elegant bracelet styles for bhabhi.",
      ...emailCardImage(EMAIL_IMAGES.birthdayExtra),
      href: `${SITE}/products`,
      buttonText: "Shop Now",
    },
    {
      name: "gift Sets",
      description: "Multi-piece packs & chocolate combos.",
      ...emailCardImage(EMAIL_IMAGES.gourmet),
      href: `${SITE}/gift-hampers`,
      buttonText: "Shop Now",
    },
    {
      name: "gift Hampers",
      description: "Premium gift boxes with sweets & dry fruits.",
      ...emailCardImage(EMAIL_IMAGES.gourmetGifts),
      href: `${SITE}/gift-hampers`,
      buttonText: "Shop Now",
    },
  ] satisfies CampaignCard[],
  productsHeading: "Featured gifts",
  productsSubheading: "Handpicked bestsellers — tap Shop Now to order for USA delivery.",
  // The original product files are not on the CDN. These cards use verified
  // banners so the email renders; product names and links are unchanged.
  products: [
    {
      name: "Blue Sapphire Pearl Single gift",
      description: "Royal blue stone & pearl elegance.",
      ...emailCardImage(EMAIL_IMAGES.flowers),
      href: `${SITE}/products/blue-sapphire-pearl-single-rakhi`,
      buttonText: "Shop Now",
      priceLabel: "$28.00",
      badge: "BESTSELLER",
    },
    {
      name: "Pearl Single gift",
      description: "Timeless pearl design with roli chawal.",
      ...emailCardImage(EMAIL_IMAGES.freshFlowers),
      href: `${SITE}/products/pearl-single-rakhi`,
      buttonText: "Shop Now",
      priceLabel: "$17.00",
      badge: "CLASSIC",
    },
    {
      name: "Bhai & Bhabhi Lumba Set",
      description: "Coordinated set with chocolates.",
      ...emailCardImage(EMAIL_IMAGES.birthdayExtra),
      href: `${SITE}/products/bhai-bhabhi-lumba-rakhi-set`,
      buttonText: "Shop Now",
      priceLabel: "$39.00",
      badge: "SET",
    },
    {
      name: "BRO Kids gift",
      description: "Playful design for little brother.",
      ...emailCardImage(EMAIL_IMAGES.cakes),
      href: `${SITE}/products/bro-kids-rakhi-for-little-brother`,
      buttonText: "Shop Now",
      priceLabel: "$25.00",
      badge: "KIDS",
    },
    {
      name: "Designer Peach Lumba",
      description: "Soft pastel elegance for bhabhi.",
      ...emailCardImage(EMAIL_IMAGES.gourmet),
      href: `${SITE}/products/designer-peach-lumba-rakhi-for-bhabhi`,
      buttonText: "Shop Now",
      priceLabel: "From $2.99",
      badge: "LUMBA",
    },
    {
      name: "Festive Om Shree Gift Set",
      description: "Spiritual rakhi with chocolate treats.",
      ...emailCardImage(EMAIL_IMAGES.gourmetGifts),
      href: `${SITE}/products/festive-om-shree-rakhi-chocolate-gift-set`,
      buttonText: "Shop Now",
      priceLabel: "Combo deal",
      badge: "COMBO",
    },
  ] satisfies CampaignCard[],
  whyHeading: "Why Choose BlossomPot",
  whySubheading: "Trusted by sisters worldwide for celebration USA delivery.",
  whyBenefits: [
    { icon: "🚚", title: "Fast USA Delivery", description: "5–7 day domestic shipping to all 50 states." },
    { icon: "🔒", title: "Secure Payments", description: "Safe checkout with Stripe & Razorpay." },
    { icon: "✨", title: "Premium Quality", description: "Designer rakhis with gift-ready packaging." },
    { icon: "🤝", title: "Trusted Service", description: "WhatsApp support before & after delivery." },
  ] satisfies CampaignBenefit[],
  midCtaHeading: "Don't Miss This Festive Offer",
  midCtaBody:
    "Shop more, save more when your cart is above $10.99 / ₹1,046. Send love across borders — order your gift today.",
  midCtaText: "Shop Now",
  midCtaHref: SITE_SHORT,
  footerTagline: "Connecting Hearts Across Borders",
  footerLogoUrl: LOGO,
  websiteUrl: SITE_SHORT,
  websiteLabel: "blossompot.com",
  orderEmail: "support@blossompot.com",
  facebookUrl: "https://www.facebook.com/profile.php?id=61594220485535",
  facebookIconUrl: FB,
  instagramUrl: "https://www.instagram.com/blossompot_official/",
  instagramIconUrl: IG,
  copyrightText: "© 2026 BlossomPot. All Rights Reserved.",
  unsubscribeLabel: "Unsubscribe",
} as const;

/** ═══════════════ TEMPLATE 4 — Gift Hampers to USA ═══════════════ */
export const RAKHI_HAMPERS_USA_EMAIL_CONFIG = {
  templateId: "rakhi-hampers-to-usa",
  name: "Gift Hampers to USA 🎁",
  subject: "Make celebration Special – Send Beautiful gifts Hampers to USA 🎁",
  preheader:
    "Premium gift hamper collection for your brother in the USA — sweets, dry fruits & designer rakhis with fast domestic delivery.",
  logoUrl: LOGO,
  logoHref: SITE,
  logoTagline: "Connecting Hearts Across Borders",
  title: "Premium gift Hamper Collection for Your Brother in the USA",
  introEyebrow: "RAKSHA BANDHAN 2026",
  introBody:
    "Make this celebration unforgettable with a ready-to-gift gift hamper. Each box pairs designer rakhis with sweets, dry fruits, and festive treats — packed with care and shipped from California to every state in America.",
  introCtaText: "Shop All Hampers",
  introCtaHref: HAMPERS,
  productsHeading: "Featured gift Hampers",
  productsSubheading: "Handpicked gift boxes your brother will love — tap Shop Now to order for USA delivery.",
  products: [
    {
      name: "Nuts & Love gift Hamper",
      description: "Designer rakhi with almonds, cashews & Ferrero.",
      ...emailCardImage(EMAIL_IMAGES.hamperNutsLove),
      href: `${SITE}/products/nuts-love-rakhi-hamper`,
      buttonText: "Shop Now",
      priceLabel: "$41.00",
      badge: "BEST VALUE",
    },
    {
      name: "gift Dry Fruit Celebration Combo",
      description: "gift, Kaju Katli, cashews, pistachios & tikka set.",
      ...emailCardImage(EMAIL_IMAGES.hamperDryFruit),
      href: `${SITE}/products/rakhi-dry-fruit-celebration-combo`,
      buttonText: "Shop Now",
      priceLabel: "$59.90",
      badge: "POPULAR",
    },
    {
      name: "Grand gift Dry Fruit Indulgence Box",
      description: "gift with Kaju Katli, almonds, cashews & pistachios.",
      ...emailCardImage(EMAIL_IMAGES.hamperGrand),
      href: `${SITE}/products/grand-rakhi-dry-fruit-indulgence-box`,
      buttonText: "Shop Now",
      priceLabel: "$63.90",
      badge: "PREMIUM",
    },
    {
      name: "gift 3-in-1 Festive Hamper",
      description: "Set of 3 rakhis, Kaju Katli, cashews & Ferrero.",
      ...emailCardImage(EMAIL_IMAGES.hamperFestive),
      href: `${SITE}/products/rakhi-3-in-1-festive-hamper`,
      buttonText: "Shop Now",
      priceLabel: "$65.00",
      badge: "FAMILY",
    },
    {
      name: "Kaju Katli Elegance Hamper",
      description: "Set of 2 designer rakhis, mithai & dry fruits.",
      ...emailCardImage(EMAIL_IMAGES.hamperKaju),
      href: `${SITE}/products/kaju-katli-elegance-hamper`,
      buttonText: "Shop Now",
      priceLabel: "$69.00",
      badge: "ELEGANT",
    },
    {
      name: "Think of me gift Hamper",
      description: "Set of 2 rakhis with cashews, pistachios & almonds.",
      ...emailCardImage(EMAIL_IMAGES.hamperThinkOfMe),
      href: `${SITE}/products/think-of-me-rakhi-hamper`,
      buttonText: "Shop Now",
      priceLabel: "$69.00",
      badge: "GIFT READY",
    },
  ] satisfies CampaignCard[],
  benefitsHeading: "Why Sisters Choose BlossomPot Hampers",
  benefitsSubheading: "Premium gift hampers with reliable USA delivery — from our California warehouse.",
  benefits: [
    { icon: "🚚", title: "Fast USA Delivery", description: "5–7 business days to all 50 states." },
    { icon: "✨", title: "Premium Quality", description: "Designer rakhis, sweets & dry fruits." },
    { icon: "🔒", title: "Secure Payment", description: "Safe checkout with Stripe & Razorpay." },
    { icon: "🎁", title: "Fresh Packaging", description: "Festive gift boxes packed with care." },
    { icon: "✅", title: "Easy Ordering", description: "Order online in minutes — we deliver." },
  ] satisfies CampaignBenefit[],
  midCtaHeading: "Order Before celebration",
  midCtaBody:
    "Don't wait until the last minute. Choose a beautiful gift hamper today and send love across miles — delivered fresh to your brother in the USA.",
  midCtaText: "Shop gift Hampers Now",
  midCtaHref: HAMPERS,
  footerTagline: "Connecting Hearts Across Borders",
  footerLogoUrl: LOGO,
  websiteUrl: SITE,
  websiteLabel: "www.blossompot.com",
  orderEmail: "support@blossompot.com",
  facebookUrl: "https://www.facebook.com/profile.php?id=61594220485535",
  facebookIconUrl: FB,
  instagramUrl: "https://www.instagram.com/blossompot_official/",
  instagramIconUrl: IG,
  copyrightText: "© 2026 BlossomPot. All Rights Reserved.",
  unsubscribeLabel: "Unsubscribe",
} as const;

/** ═══════════════ TEMPLATE 5 — India Independence Day Offer ═══════════════ */
const independenceDayHomeBanner = {
  src: HOME_PAGE_INDEPENDENCE_DAY_BANNER_URL,
  href: `${SITE}/products`,
  alt: HOME_PAGE_INDEPENDENCE_DAY_BANNER_ALT,
};

export const INDEPENDENCE_DAY_EMAIL_CONFIG = {
  templateId: "india-independence-day-offer",
  name: "Celebrate Independence Day with Love from India to USA 🇺🇸",
  subject: "🇮🇳 Independence Day Special Offer – Celebrate with gift Gifts from USA gift",
  preheader:
    "Celebrate India's Independence Day with 15% OFF gift gifts in the USA — Single gift, Bhaiya-Bhabhi, Kids, Lumba, combos & hampers for celebration.",
  logoUrl: LOGO,
  logoHref: SITE,
  logoTagline: "Connecting Hearts Across Borders",
  /** Same first homepage banner used by `getHomeBanners()` during the campaign. */
  heroImageUrl: independenceDayHomeBanner.src,
  heroImageHref: independenceDayHomeBanner.href,
  heroImageAlt: independenceDayHomeBanner.alt,
  title: " Celebrate Independence Day with Love from India to USA 🇺🇸",
  introEyebrow: "INDEPENDENCE DAY · 15 AUGUST",
  introBody:
    "From every corner of India to homes across America, Independence Day reminds us of freedom, family, and the bonds that hold us together. This season of pride and love, send a meaningful gift for Brother, Bhaiya-Bhabhi gift, or a festive gift Hamper — premium gift Gifts in USA, shipped domestically for celebration.",
  offerBadge: "15% OFF",
  offerLabel: "Independence Day Special Offer",
  offerBody:
    "Shop BlossomPot’s Independence Day collection and enjoy 15% OFF on gift gifts — designer threads, combos, and hampers for every sibling bond.",
  ctaText: "Shop Now & Save 15%",
  ctaHref: SHOP,
  categoriesHeading: "Shop gift Gifts in USA",
  categoriesSubheading:
    "Explore Single gift, Bhaiya Bhabhi gift, Kids gift, Lumba gift, gift Combos, and gift Hampers — all ready for USA delivery.",
  categories: [
    {
      name: "Single gift",
      description: "Classic & designer gift for Brother.",
      ...emailCardImage(EMAIL_IMAGES.flowers),
      href: `${SITE}/flowers`,
      buttonText: "Shop Now",
    },
    {
      name: "Bhaiya Bhabhi gift",
      description: "Matching sets for brother & bhabhi.",
      ...emailCardImage(EMAIL_IMAGES.freshFlowers),
      href: `${SITE}/anniversary-gifts`,
      buttonText: "Shop Now",
    },
    {
      name: "Kids gift",
      description: "Fun designs little brothers love.",
      ...emailCardImage(EMAIL_IMAGES.cakes),
      href: `${SITE}/cakes`,
      buttonText: "Shop Now",
    },
    {
      name: "Lumba gift",
      description: "Elegant bracelet styles for bhabhi.",
      ...emailCardImage(EMAIL_IMAGES.birthdayExtra),
      href: `${SITE}/products`,
      buttonText: "Shop Now",
    },
    {
      name: "gift Combo",
      description: "gift with chocolates & festive treats.",
      ...emailCardImage(EMAIL_IMAGES.gourmet),
      href: `${SITE}/gift-hampers`,
      buttonText: "Shop Now",
    },
    {
      name: "gift Hamper",
      description: "Premium gift boxes with sweets & dry fruits.",
      ...emailCardImage(EMAIL_IMAGES.gourmetGifts),
      href: `${SITE}/gift-hampers`,
      buttonText: "Shop Now",
    },
  ] satisfies CampaignCard[],
  midCtaHeading: "Shop gift Collection — Save 15%",
  midCtaBody:
    "Don’t miss this Independence Day offer. Order your USA gift gifts today and celebrate freedom, family, and celebration across miles.",
  midCtaText: "Shop gift Collection",
  midCtaHref: SHOP,
  footerTagline: "Connecting Hearts Across Borders",
  footerLogoUrl: LOGO,
  websiteUrl: SITE,
  websiteLabel: "www.blossompot.com",
  orderEmail: "support@blossompot.com",
  facebookUrl: "https://www.facebook.com/profile.php?id=61594220485535",
  facebookIconUrl: FB,
  instagramUrl: "https://www.instagram.com/blossompot_official/",
  instagramIconUrl: IG,
  copyrightText: "© 2026 BlossomPot. All Rights Reserved.",
  unsubscribeLabel: "Unsubscribe",
} as const;

// ─── Shared HTML helpers ───────────────────────────────────────────────────

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escAttr(value: string): string {
  return escapeHtml(value);
}

function ctaButton(
  href: string,
  label: string,
  opts?: { fill?: string; textColor?: string; width?: number; pad?: string; fontSize?: string }
) {
  const fill = opts?.fill ?? RED;
  const textColor = opts?.textColor ?? "#ffffff";
  const width = opts?.width ?? 200;
  const pad = opts?.pad ?? "15px 32px";
  const fontSize = opts?.fontSize ?? "16px";
  const safeHref = escAttr(href);
  const safeLabel = escapeHtml(label);
  return `
                    <!--[if mso]>
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${safeHref}" style="height:50px;v-text-anchor:middle;width:${width}px;" arcsize="16%" stroke="f" fillcolor="${fill}">
                      <w:anchorlock/>
                      <center style="color:${textColor};font-family:Arial,Helvetica,sans-serif;font-size:${fontSize};font-weight:bold;">${safeLabel}</center>
                    </v:roundrect>
                    <![endif]-->
                    <!--[if !mso]><!-- -->
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 auto;">
                      <tr>
                        <td align="center" bgcolor="${fill}" style="background-color:${fill};border-radius:10px;">
                          <a href="${safeHref}" target="_blank" style="display:inline-block;padding:${pad};font-family:Arial,Helvetica,sans-serif;font-size:${fontSize};line-height:20px;font-weight:bold;color:${textColor};text-decoration:none;border-radius:10px;">
                            ${safeLabel}
                          </a>
                        </td>
                      </tr>
                    </table>
                    <!--<![endif]-->`;
}

function productCard(card: CampaignCard, opts?: { showBadge?: boolean }): string {
  const href = escAttr(card.href);
  const img = escAttr(card.imageUrl);
  const name = escapeHtml(card.name);
  const heightAttr = card.imageHeight ? ` height="${card.imageHeight}" border="0"` : "";
  const desc = escapeHtml(card.description);
  const btn = escapeHtml(card.buttonText);
  const badge = card.badge ? escapeHtml(card.badge) : "";
  const price = card.priceLabel ? escapeHtml(card.priceLabel) : "";
  return `
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;background-color:#ffffff;border:1px solid #efe6d6;border-radius:12px;overflow:hidden;">
                      <tr>
                        <td align="center" style="padding:0;line-height:0;font-size:0;background-color:${CREAM};position:relative;">
                          <a href="${href}" target="_blank" style="text-decoration:none;">
                            <img class="card-img fluid" src="${img}" width="260"${heightAttr} alt="${name}" style="display:block;width:100%;max-width:260px;height:auto;border:0;margin:0 auto;" />
                          </a>
                        </td>
                      </tr>
                      ${
                        opts?.showBadge !== false && badge
                          ? `<tr>
                        <td align="center" style="padding:10px 12px 0 12px;">
                          <span style="display:inline-block;padding:4px 10px;background-color:${RED};color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:bold;letter-spacing:0.5px;border-radius:999px;">${badge}</span>
                        </td>
                      </tr>`
                          : ""
                      }
                      <tr>
                        <td align="center" style="padding:12px 14px 18px 14px;">
                          <div style="font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:22px;font-weight:bold;color:${NAVY};padding-bottom:6px;">${name}</div>
                          ${price ? `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:18px;font-weight:bold;color:${RED};padding-bottom:6px;">${price}</div>` : ""}
                          <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#6b5e4e;padding-bottom:12px;">${desc}</div>
                          <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
                            <tr>
                              <td align="center" bgcolor="${GOLD}" style="background-color:${GOLD};border-radius:8px;">
                                <a href="${href}" target="_blank" style="display:inline-block;padding:10px 16px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:16px;font-weight:bold;color:${NAVY};text-decoration:none;border-radius:8px;">${btn}</a>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>`;
}

function twoColCards(cards: CampaignCard[]): string {
  const a = cards[0];
  const b = cards[1];
  if (!a) return "";
  return `
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;">
                <tr>
                  <td class="stack-col" width="50%" valign="top" style="width:50%;padding:0 6px 14px 0;">
                    ${productCard(a)}
                  </td>
                  <td class="stack-col" width="50%" valign="top" style="width:50%;padding:0 0 14px 6px;">
                    ${b ? productCard(b) : "&nbsp;"}
                  </td>
                </tr>
              </table>`;
}

function benefitCard(b: CampaignBenefit): string {
  return `
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;background-color:#ffffff;border:1px solid #efe6d6;border-radius:12px;">
                      <tr>
                        <td align="center" style="padding:16px 10px;">
                          <div style="font-size:22px;line-height:28px;padding-bottom:8px;">${escapeHtml(b.icon)}</div>
                          <div style="font-family:Georgia,'Times New Roman',serif;font-size:13px;line-height:17px;font-weight:bold;color:${NAVY};padding-bottom:4px;">${escapeHtml(b.title)}</div>
                          <div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:15px;color:#6b5e4e;">${escapeHtml(b.description)}</div>
                        </td>
                      </tr>
                    </table>`;
}

function benefitsRow(benefits: readonly CampaignBenefit[]): string {
  const cells = benefits
    .slice(0, 4)
    .map(
      (b, i) => `
                  <td class="stack-col-25" width="25%" valign="top" style="width:25%;padding:${i === 0 ? "0 4px 10px 0" : i === 3 ? "0 0 10px 4px" : "0 4px 10px 4px"};">
                    ${benefitCard(b)}
                  </td>`
    )
    .join("");
  return `
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;">
                <tr>${cells}</tr>
              </table>`;
}

/** Five benefits: 3 on the first row, 2 centered on the second (stacks on mobile). */
function fiveBenefitsGrid(benefits: readonly CampaignBenefit[]): string {
  const list = benefits.slice(0, 5);
  const top = list.slice(0, 3);
  const bottom = list.slice(3, 5);
  const topCells = top
    .map(
      (b, i) => `
                  <td class="stack-col" width="33.33%" valign="top" style="width:33.33%;padding:${i === 0 ? "0 4px 10px 0" : i === 2 ? "0 0 10px 4px" : "0 4px 10px 4px"};">
                    ${benefitCard(b)}
                  </td>`
    )
    .join("");
  const bottomCells = bottom
    .map(
      (b, i) => `
                  <td class="stack-col" width="50%" valign="top" style="width:50%;padding:${i === 0 ? "0 4px 10px 0" : "0 0 10px 4px"};">
                    ${benefitCard(b)}
                  </td>`
    )
    .join("");
  return `
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;">
                <tr>${topCells}</tr>
              </table>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;">
                <tr>
                  <td width="8.5%" style="width:8.5%;font-size:0;line-height:0;">&nbsp;</td>
                  <td width="83%" style="width:83%;padding:0;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;">
                      <tr>${bottomCells}</tr>
                    </table>
                  </td>
                  <td width="8.5%" style="width:8.5%;font-size:0;line-height:0;">&nbsp;</td>
                </tr>
              </table>`;
}

function emailShell(opts: {
  title: string;
  preheader: string;
  logoUrl: string;
  logoHref: string;
  /** Display height at width 168. Omitted unless the caller knows the ratio. */
  logoDisplayHeight?: number;
  /** Optional brand tagline under the header logo. */
  logoTagline?: string;
  /** Outer page background (default festive cream). */
  pageBg?: string;
  /** Logo header background (default soft cream). */
  headerBg?: string;
  /** Optional border around the 600px card (e.g. white-on-white layouts). */
  containerBorder?: string;
  bodyRows: string;
  footer: {
    tagline: string;
    websiteUrl: string;
    websiteLabel: string;
    orderEmail: string;
    facebookUrl: string;
    facebookIconUrl: string;
    instagramUrl: string;
    instagramIconUrl: string;
    copyrightText: string;
    unsubscribeLabel: string;
    logoUrl?: string;
    /** Display height at width 140. Omitted unless the caller knows the ratio. */
    logoHeight?: number;
  };
}): string {
  const f = opts.footer;
  const pageBg = opts.pageBg ?? PAGE_BG;
  const headerBg = opts.headerBg ?? "#fffdf8";
  const containerBorder = opts.containerBorder ? `border:${opts.containerBorder};` : "";
  const logoTagline = opts.logoTagline
    ? `
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:13px;line-height:18px;font-style:italic;color:${NAVY};padding-top:10px;">
                ${escapeHtml(opts.logoTagline)}
              </div>`
    : "";
  const footerLogoHeight = f.logoHeight ? ` height="${f.logoHeight}" border="0"` : "";
  const footerLogo = f.logoUrl
    ? `
                <tr>
                  <td align="center" style="padding:0 0 14px 0;">
                    <a href="${escAttr(f.websiteUrl)}" target="_blank" style="text-decoration:none;">
                      <img src="${escAttr(f.logoUrl)}" width="140"${footerLogoHeight} alt="BlossomPot" style="display:block;width:140px;max-width:55%;height:auto;border:0;margin:0 auto;background-color:#ffffff;border-radius:8px;padding:8px;" />
                    </a>
                  </td>
                </tr>`
    : "";
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no" />
  <title>${escapeHtml(opts.title)}</title>
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:AllowPNG/>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <style type="text/css">
    table { border-collapse: collapse; }
    td, th, div, p, a, h1, h2, h3, span { font-family: Arial, Helvetica, sans-serif !important; }
  </style>
  <![endif]-->
  <style type="text/css">
    @media only screen and (max-width: 620px) {
      .email-container { width: 100% !important; max-width: 100% !important; }
      .fluid { width: 100% !important; max-width: 100% !important; height: auto !important; }
      .stack-col { display: block !important; width: 100% !important; max-width: 100% !important; padding-left: 0 !important; padding-right: 0 !important; }
      .stack-col-25 { display: inline-block !important; width: 50% !important; max-width: 50% !important; box-sizing: border-box !important; }
      .mobile-pad { padding-left: 18px !important; padding-right: 18px !important; }
      .hero-title { font-size: 30px !important; line-height: 36px !important; }
      .section-title { font-size: 22px !important; line-height: 28px !important; }
      .card-img { width: 100% !important; max-width: 100% !important; height: auto !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${pageBg};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">
    ${escapeHtml(opts.preheader)}
  </div>
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;background-color:${pageBg};">
    <tr>
      <td align="center" style="padding:20px 10px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" class="email-container" style="border-collapse:collapse;width:600px;max-width:600px;background-color:#ffffff;border-radius:16px;overflow:hidden;${containerBorder}">
          <!-- Logo -->
          <tr>
            <td align="center" bgcolor="${headerBg}" style="padding:20px 24px 14px 24px;background-color:${headerBg};">
              <a href="${escAttr(opts.logoHref)}" target="_blank" style="text-decoration:none;">
                <img src="${escAttr(opts.logoUrl)}" width="168"${opts.logoDisplayHeight ? ` height="${opts.logoDisplayHeight}" border="0"` : ""} alt="BlossomPot — Connecting Hearts Across Borders" style="display:block;width:168px;max-width:70%;height:auto;border:0;margin:0 auto;${opts.logoDisplayHeight ? `background-color:${headerBg};` : ""}" />
              </a>
              ${logoTagline}
            </td>
          </tr>
          <tr>
            <td height="5" style="height:5px;line-height:5px;font-size:0;background-color:${NAVY};">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
                <tr>
                  <td width="70%" height="5" bgcolor="${NAVY}" style="background-color:${NAVY};font-size:0;line-height:5px;">&nbsp;</td>
                  <td width="30%" height="5" bgcolor="${GOLD}" style="background-color:${GOLD};font-size:0;line-height:5px;">&nbsp;</td>
                </tr>
              </table>
            </td>
          </tr>
          ${opts.bodyRows}
          <!-- Footer -->
          <tr>
            <td class="mobile-pad" style="padding:32px 28px 36px 28px;background-color:${NAVY};text-align:center;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;">
                ${footerLogo}
                <tr>
                  <td align="center" style="padding:0 0 14px 0;font-family:Georgia,'Times New Roman',serif;font-size:14px;line-height:20px;color:#f0d78c;">
                    ${escapeHtml(f.tagline)}
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding:0 0 6px 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;color:#d7dde8;">
                    Website:
                    <a href="${escAttr(f.websiteUrl)}" target="_blank" style="color:#f0d78c;text-decoration:underline;">${escapeHtml(f.websiteLabel)}</a>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding:0 0 16px 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;color:#d7dde8;">
                    Orders:
                    <a href="mailto:${escAttr(f.orderEmail)}" style="color:#f0d78c;text-decoration:underline;">${escapeHtml(f.orderEmail)}</a>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding:0 0 8px 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#9aa8c0;">
                    Follow us
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding:0 0 16px 0;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 auto;">
                      <tr>
                        <td style="padding:0 8px;">
                          <a href="${escAttr(f.facebookUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">
                            <img src="${escAttr(f.facebookIconUrl)}" width="36" height="36" alt="Facebook" style="display:block;border:0;width:36px;height:36px;" />
                          </a>
                        </td>
                        <td style="padding:0 8px;">
                          <a href="${escAttr(f.instagramUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">
                            <img src="${escAttr(f.instagramIconUrl)}" width="36" height="36" alt="Instagram" style="display:block;border:0;width:36px;height:36px;" />
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding:0 0 12px 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#9aa8c0;">
                    ${escapeHtml(f.copyrightText)}
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#9aa8c0;">
                    <a href="{{unsubscribe}}" target="_blank" style="color:#f0d78c;text-decoration:underline;">${escapeHtml(f.unsubscribeLabel)}</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function footerFrom(cfg: {
  footerTagline: string;
  websiteUrl: string;
  websiteLabel: string;
  orderEmail: string;
  facebookUrl: string;
  facebookIconUrl: string;
  instagramUrl: string;
  instagramIconUrl: string;
  copyrightText: string;
  unsubscribeLabel: string;
  footerLogoUrl?: string;
}) {
  return {
    tagline: cfg.footerTagline,
    websiteUrl: cfg.websiteUrl,
    websiteLabel: cfg.websiteLabel,
    orderEmail: cfg.orderEmail,
    facebookUrl: cfg.facebookUrl,
    facebookIconUrl: cfg.facebookIconUrl,
    instagramUrl: cfg.instagramUrl,
    instagramIconUrl: cfg.instagramIconUrl,
    copyrightText: cfg.copyrightText,
    unsubscribeLabel: cfg.unsubscribeLabel,
    logoUrl: cfg.footerLogoUrl,
  };
}

/** Template 1 HTML — Free shipping above $7. */
export function buildFreeShippingEmailHtml(
  cfg: OfferStyleEmailConfig = FREE_SHIPPING_EMAIL_CONFIG
): string {
  const heroHeight = cfg.heroImageHeight ? ` height="${cfg.heroImageHeight}" border="0"` : "";
  const heroCell = cfg.heroImageBg
    ? ` align="center" bgcolor="${cfg.heroImageBg}" style="padding:0;line-height:0;font-size:0;background-color:${cfg.heroImageBg};"`
    : ` align="center" style="padding:0;line-height:0;font-size:0;"`;
  const heroRow =
    cfg.includeHeroImage === false
      ? ""
      : `
          <!-- Hero image -->
          <tr>
            <td${heroCell}>
              <a href="${escAttr(cfg.heroImageHref)}" target="_blank" style="text-decoration:none;">
                <img class="fluid" src="${escAttr(cfg.heroImageUrl)}" width="600"${heroHeight} alt="${escAttr(cfg.heroImageAlt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;" />
              </a>
            </td>
          </tr>`;
  const bodyRows = `${heroRow}
          <!-- Offer hero -->
          <tr>
            <td class="mobile-pad" align="center" bgcolor="${CREAM}" style="padding:36px 28px 32px 28px;background-color:${CREAM};border-bottom:1px solid #efe6d6;">
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:16px;letter-spacing:2px;text-transform:uppercase;color:${GOLD};font-weight:bold;padding-bottom:10px;">
                ${escapeHtml(cfg.offerEyebrow)}
              </div>
              <div class="hero-title" style="font-family:Georgia,'Times New Roman',serif;font-size:38px;line-height:44px;font-weight:bold;color:${RED};padding-bottom:8px;">
                ${escapeHtml(cfg.offerHeadline)}
              </div>
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:30px;font-weight:bold;color:${NAVY};padding-bottom:14px;">
                ${escapeHtml(cfg.offerSubhead)}
              </div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:24px;color:#5c5348;padding:0 8px 22px 8px;max-width:480px;margin:0 auto;">
                ${escapeHtml(cfg.offerBody)}
              </div>
              ${ctaButton(cfg.ctaHref, cfg.ctaText, { fill: RED, width: 180 })}
            </td>
          </tr>
          <!-- Benefits -->
          <tr>
            <td class="mobile-pad" style="padding:32px 20px 12px 20px;background-color:#ffffff;">
              <div class="section-title" style="font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:30px;font-weight:bold;color:${NAVY};text-align:center;padding-bottom:18px;">
                ${escapeHtml(cfg.benefitsHeading)}
              </div>
              ${benefitsRow(cfg.benefits)}
            </td>
          </tr>
          <!-- Categories -->
          <tr>
            <td class="mobile-pad" style="padding:20px 20px 8px 20px;background-color:#ffffff;">
              <div class="section-title" style="font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:30px;font-weight:bold;color:${NAVY};text-align:center;padding-bottom:6px;">
                ${escapeHtml(cfg.categoriesHeading)}
              </div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;color:#6b5e4e;text-align:center;padding-bottom:18px;">
                ${escapeHtml(cfg.categoriesSubheading)}
              </div>
              ${twoColCards([cfg.categories[0], cfg.categories[1]])}
              ${twoColCards([cfg.categories[2], cfg.categories[3]])}
            </td>
          </tr>
          <!-- Mid CTA -->
          <tr>
            <td class="mobile-pad" style="padding:16px 24px 36px 24px;background-color:#ffffff;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;background-color:${NAVY};border-radius:14px;">
                <tr>
                  <td align="center" style="padding:32px 22px;">
                    <div class="section-title" style="font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:28px;font-weight:bold;color:#ffffff;padding-bottom:8px;">
                      ${escapeHtml(cfg.midCtaHeading)}
                    </div>
                    <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:22px;color:#e8e0d0;padding-bottom:18px;">
                      ${escapeHtml(cfg.midCtaBody)}
                    </div>
                    ${ctaButton(cfg.midCtaHref, cfg.midCtaText, { fill: GOLD, textColor: NAVY, width: 240 })}
                  </td>
                </tr>
              </table>
            </td>
          </tr>`;

  return emailShell({
    title: `${cfg.offerHeadline} | BlossomPot`,
    preheader: cfg.preheader,
    logoUrl: cfg.logoUrl,
    logoHref: cfg.logoHref,
    logoDisplayHeight: cfg.logoDisplayHeight,
    bodyRows,
    footer: footerFrom(cfg),
  });
}

export function buildAnniversaryEmailHtml(
  cfg: OfferStyleEmailConfig = ANNIVERSARY_EMAIL_CONFIG
): string {
  return buildFreeShippingEmailHtml(cfg);
}

const BIRTHDAY_PRODUCT_IMAGE_PREFIX = `${SITE}/email-templates/products/`;

function birthdayProductImageOrigin(assetOrigin?: string): string | null {
  const trimmed = assetOrigin?.trim();
  if (!trimmed) return null;
  let origin: string;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    origin = url.origin;
  } catch {
    return null;
  }
  if (origin === SITE) return null;
  if (origin === "http://localhost:3000" || origin === "http://127.0.0.1:3000") return null;
  return origin;
}

export function buildBirthdayEmailHtml(
  cfg: OfferStyleEmailConfig = BIRTHDAY_EMAIL_CONFIG,
  options?: { assetOrigin?: string }
): string {
  const html = buildFreeShippingEmailHtml(cfg);
  const origin = birthdayProductImageOrigin(options?.assetOrigin);
  if (!origin) return html;
  return html.replaceAll(BIRTHDAY_PRODUCT_IMAGE_PREFIX, `${origin}/email-templates/products/`);
}

/** Template 2 HTML — Starting at ₹343 / $3.99. */
export function buildStartingPriceEmailHtml(
  cfg: typeof STARTING_PRICE_EMAIL_CONFIG = STARTING_PRICE_EMAIL_CONFIG
): string {
  const sectionBlocks = cfg.sections
    .map((section) => {
      return `
          <tr>
            <td class="mobile-pad" style="padding:24px 20px 4px 20px;background-color:#ffffff;">
              <div class="section-title" style="font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:30px;font-weight:bold;color:${NAVY};text-align:center;padding-bottom:6px;">
                ${escapeHtml(section.heading)}
              </div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;color:#6b5e4e;text-align:center;padding-bottom:16px;">
                ${escapeHtml(section.subheading)}
              </div>
              ${twoColCards([...section.cards])}
            </td>
          </tr>`;
    })
    .join("");

  const bodyRows = `
          <!-- Urgency strip -->
          <tr>
            <td align="center" bgcolor="${RED}" style="padding:10px 16px;background-color:${RED};">
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:18px;font-weight:bold;letter-spacing:0.5px;color:#ffffff;">
                ${escapeHtml(cfg.urgencyText)}
              </div>
            </td>
          </tr>
          <!-- Hero image -->
          <tr>
            <td align="center" style="padding:0;line-height:0;font-size:0;">
              <a href="${escAttr(cfg.heroImageHref)}" target="_blank" style="text-decoration:none;">
                <img class="fluid" src="${escAttr(cfg.heroImageUrl)}" ${emailImgAttributes(cfg.heroImageUrl, 600)} alt="${escAttr(cfg.heroImageAlt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;" />
              </a>
            </td>
          </tr>
          <!-- Offer hero -->
          <tr>
            <td class="mobile-pad" align="center" bgcolor="${CREAM}" style="padding:34px 28px 30px 28px;background-color:${CREAM};border-bottom:1px solid #efe6d6;">
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:16px;letter-spacing:2px;text-transform:uppercase;color:${GOLD};font-weight:bold;padding-bottom:10px;">
                ${escapeHtml(cfg.offerEyebrow)}
              </div>
              <div class="hero-title" style="font-family:Georgia,'Times New Roman',serif;font-size:34px;line-height:40px;font-weight:bold;color:${NAVY};padding-bottom:8px;">
                ${escapeHtml(cfg.offerHeadline)}
              </div>
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:32px;font-weight:bold;color:${RED};padding-bottom:14px;">
                ${escapeHtml(cfg.offerSubhead)}
              </div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:24px;color:#5c5348;padding:0 8px 22px 8px;">
                ${escapeHtml(cfg.offerBody)}
              </div>
              ${ctaButton(cfg.ctaHref, cfg.ctaText, { fill: RED, width: 200 })}
            </td>
          </tr>
          ${sectionBlocks}
          <!-- Mid CTA -->
          <tr>
            <td class="mobile-pad" style="padding:12px 24px 36px 24px;background-color:#ffffff;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;background-color:${RED};border-radius:14px;">
                <tr>
                  <td align="center" style="padding:32px 22px;">
                    <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#ffd7de;font-weight:bold;padding-bottom:8px;">
                      ${escapeHtml(cfg.urgencyText)}
                    </div>
                    <div class="section-title" style="font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:28px;font-weight:bold;color:#ffffff;padding-bottom:8px;">
                      ${escapeHtml(cfg.midCtaHeading)}
                    </div>
                    <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:22px;color:#ffe8ec;padding-bottom:18px;">
                      ${escapeHtml(cfg.midCtaBody)}
                    </div>
                    ${ctaButton(cfg.midCtaHref, cfg.midCtaText, { fill: GOLD, textColor: NAVY, width: 200 })}
                  </td>
                </tr>
              </table>
            </td>
          </tr>`;

  return emailShell({
    title: `${cfg.offerSubhead} | BlossomPot`,
    preheader: cfg.preheader,
    logoUrl: cfg.logoUrl,
    logoHref: cfg.logoHref,
    logoDisplayHeight: emailDisplayHeight(EMAIL_IMAGES.logo, 168),
    bodyRows,
    footer: footerFrom(cfg),
  });
}

/** Template 3 HTML — Shop More, Save More (cart above $10.99 / ₹1,046). */
export function buildShopMoreSaveMoreEmailHtml(
  cfg: typeof SHOP_MORE_SAVE_MORE_EMAIL_CONFIG = SHOP_MORE_SAVE_MORE_EMAIL_CONFIG
): string {
  const categoryBlocks = [
    twoColCards([cfg.categories[0], cfg.categories[1]]),
    twoColCards([cfg.categories[2], cfg.categories[3]]),
    twoColCards([cfg.categories[4], cfg.categories[5]]),
  ].join("");

  const productBlocks = [
    twoColCards([cfg.products[0], cfg.products[1]]),
    twoColCards([cfg.products[2], cfg.products[3]]),
    twoColCards([cfg.products[4], cfg.products[5]]),
  ].join("");

  const bodyRows = `
          <!-- Hero image -->
          <tr>
            <td align="center" style="padding:0;line-height:0;font-size:0;">
              <a href="${escAttr(cfg.heroImageHref)}" target="_blank" style="text-decoration:none;">
                <img class="fluid" src="${escAttr(cfg.heroImageUrl)}" ${emailImgAttributes(cfg.heroImageUrl, 600)} alt="${escAttr(cfg.heroImageAlt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;" />
              </a>
            </td>
          </tr>
          <!-- Offer hero -->
          <tr>
            <td class="mobile-pad" align="center" bgcolor="${CREAM}" style="padding:36px 28px 34px 28px;background-color:${CREAM};border-bottom:1px solid #efe6d6;">
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:16px;letter-spacing:2px;text-transform:uppercase;color:${GOLD};font-weight:bold;padding-bottom:10px;">
                ${escapeHtml(cfg.offerEyebrow)}
              </div>
              <div class="hero-title" style="font-family:Georgia,'Times New Roman',serif;font-size:34px;line-height:40px;font-weight:bold;color:${NAVY};padding-bottom:8px;">
                ${escapeHtml(cfg.offerHeadline)}
              </div>
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:32px;font-weight:bold;color:${RED};padding-bottom:10px;">
                ${escapeHtml(cfg.offerSubhead)}
              </div>
              <div style="display:inline-block;padding:8px 16px;margin-bottom:14px;background-color:${NAVY};border-radius:999px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:18px;font-weight:bold;color:#ffffff;">
                ${escapeHtml(cfg.offerThreshold)}
              </div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:24px;color:#5c5348;padding:0 8px 22px 8px;max-width:480px;margin:0 auto;">
                ${escapeHtml(cfg.offerBody)}
              </div>
              ${ctaButton(cfg.ctaHref, cfg.ctaText, { fill: RED, width: 200, pad: "16px 36px", fontSize: "17px" })}
            </td>
          </tr>
          <!-- Categories -->
          <tr>
            <td class="mobile-pad" style="padding:28px 20px 8px 20px;background-color:#ffffff;">
              <div class="section-title" style="font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:30px;font-weight:bold;color:${NAVY};text-align:center;padding-bottom:6px;">
                ${escapeHtml(cfg.categoriesHeading)}
              </div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;color:#6b5e4e;text-align:center;padding-bottom:18px;">
                ${escapeHtml(cfg.categoriesSubheading)}
              </div>
              ${categoryBlocks}
            </td>
          </tr>
          <!-- Featured products -->
          <tr>
            <td class="mobile-pad" style="padding:16px 20px 8px 20px;background-color:#ffffff;">
              <div class="section-title" style="font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:30px;font-weight:bold;color:${NAVY};text-align:center;padding-bottom:6px;">
                ${escapeHtml(cfg.productsHeading)}
              </div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;color:#6b5e4e;text-align:center;padding-bottom:18px;">
                ${escapeHtml(cfg.productsSubheading)}
              </div>
              ${productBlocks}
            </td>
          </tr>
          <!-- Why Choose -->
          <tr>
            <td class="mobile-pad" style="padding:24px 20px 12px 20px;background-color:#ffffff;">
              <div class="section-title" style="font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:30px;font-weight:bold;color:${NAVY};text-align:center;padding-bottom:6px;">
                ${escapeHtml(cfg.whyHeading)}
              </div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;color:#6b5e4e;text-align:center;padding-bottom:18px;">
                ${escapeHtml(cfg.whySubheading)}
              </div>
              ${benefitsRow(cfg.whyBenefits)}
            </td>
          </tr>
          <!-- Festive mid CTA -->
          <tr>
            <td class="mobile-pad" style="padding:12px 24px 36px 24px;background-color:#ffffff;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;background:linear-gradient(135deg, ${NAVY} 0%, #2a5080 100%);background-color:${NAVY};border-radius:14px;">
                <tr>
                  <td align="center" style="padding:34px 22px;">
                    <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#f0d78c;font-weight:bold;padding-bottom:8px;">
                      ${escapeHtml(cfg.offerThreshold)}
                    </div>
                    <div class="section-title" style="font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:28px;font-weight:bold;color:#ffffff;padding-bottom:8px;">
                      ${escapeHtml(cfg.midCtaHeading)}
                    </div>
                    <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:22px;color:#e8e0d0;padding-bottom:18px;">
                      ${escapeHtml(cfg.midCtaBody)}
                    </div>
                    ${ctaButton(cfg.midCtaHref, cfg.midCtaText, { fill: GOLD, textColor: NAVY, width: 200 })}
                  </td>
                </tr>
              </table>
            </td>
          </tr>`;

  return emailShell({
    title: `${cfg.offerHeadline} | BlossomPot`,
    preheader: cfg.preheader,
    logoUrl: cfg.logoUrl,
    logoHref: cfg.logoHref,
    logoTagline: cfg.logoTagline,
    logoDisplayHeight: emailDisplayHeight(EMAIL_IMAGES.logo, 168),
    bodyRows,
    footer: { ...footerFrom(cfg), logoHeight: emailDisplayHeight(EMAIL_IMAGES.logo, 140) },
  });
}

/** Template 4 HTML — Gift Hampers to USA (no top banner; white premium layout). */
export function buildRakhiHampersUsaEmailHtml(
  cfg: typeof RAKHI_HAMPERS_USA_EMAIL_CONFIG = RAKHI_HAMPERS_USA_EMAIL_CONFIG
): string {
  const productBlocks = [
    twoColCards([cfg.products[0], cfg.products[1]]),
    twoColCards([cfg.products[2], cfg.products[3]]),
    twoColCards([cfg.products[4], cfg.products[5]]),
  ].join("");

  const bodyRows = `
          <!-- Title + introduction (no banner image) -->
          <tr>
            <td class="mobile-pad" align="center" bgcolor="${WHITE}" style="padding:32px 28px 28px 28px;background-color:${WHITE};border-bottom:1px solid #efe6d6;">
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:16px;letter-spacing:2px;text-transform:uppercase;color:${GOLD};font-weight:bold;padding-bottom:12px;">
                ${escapeHtml(cfg.introEyebrow)}
              </div>
              <h1 class="hero-title" style="margin:0;padding:0 0 14px 0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:36px;font-weight:bold;color:${NAVY};">
                ${escapeHtml(cfg.title)}
              </h1>
              <div style="width:56px;height:3px;background-color:${GOLD};margin:0 auto 16px auto;font-size:0;line-height:0;">&nbsp;</div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:24px;color:#5c5348;padding:0 4px 22px 4px;max-width:500px;margin:0 auto;">
                ${escapeHtml(cfg.introBody)}
              </div>
              ${ctaButton(cfg.introCtaHref, cfg.introCtaText, { fill: RED, width: 200, pad: "15px 28px", fontSize: "16px" })}
            </td>
          </tr>
          <!-- Hamper products -->
          <tr>
            <td class="mobile-pad" style="padding:28px 20px 8px 20px;background-color:${WHITE};">
              <div class="section-title" style="font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:30px;font-weight:bold;color:${NAVY};text-align:center;padding-bottom:6px;">
                ${escapeHtml(cfg.productsHeading)}
              </div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;color:#6b5e4e;text-align:center;padding-bottom:18px;">
                ${escapeHtml(cfg.productsSubheading)}
              </div>
              ${productBlocks}
            </td>
          </tr>
          <!-- Benefits -->
          <tr>
            <td class="mobile-pad" style="padding:20px 20px 12px 20px;background-color:${WHITE};">
              <div class="section-title" style="font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:30px;font-weight:bold;color:${NAVY};text-align:center;padding-bottom:6px;">
                ${escapeHtml(cfg.benefitsHeading)}
              </div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;color:#6b5e4e;text-align:center;padding-bottom:18px;">
                ${escapeHtml(cfg.benefitsSubheading)}
              </div>
              ${fiveBenefitsGrid(cfg.benefits)}
            </td>
          </tr>
          <!-- Strong CTA — order before celebration -->
          <tr>
            <td class="mobile-pad" style="padding:12px 24px 36px 24px;background-color:${WHITE};">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;background-color:${NAVY};border-radius:14px;">
                <tr>
                  <td align="center" style="padding:34px 22px;">
                    <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#f0d78c;font-weight:bold;padding-bottom:8px;">
                      Limited Time · celebration
                    </div>
                    <div class="section-title" style="font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:28px;font-weight:bold;color:#ffffff;padding-bottom:8px;">
                      ${escapeHtml(cfg.midCtaHeading)}
                    </div>
                    <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:22px;color:#e8e0d0;padding-bottom:18px;max-width:420px;margin:0 auto;">
                      ${escapeHtml(cfg.midCtaBody)}
                    </div>
                    ${ctaButton(cfg.midCtaHref, cfg.midCtaText, { fill: GOLD, textColor: NAVY, width: 240, pad: "16px 28px", fontSize: "16px" })}
                  </td>
                </tr>
              </table>
            </td>
          </tr>`;

  return emailShell({
    title: cfg.title,
    preheader: cfg.preheader,
    logoUrl: cfg.logoUrl,
    logoHref: cfg.logoHref,
    logoTagline: cfg.logoTagline,
    logoDisplayHeight: emailDisplayHeight(EMAIL_IMAGES.logo, 168),
    pageBg: WHITE,
    headerBg: WHITE,
    containerBorder: "1px solid #efe6d6",
    bodyRows,
    footer: { ...footerFrom(cfg), logoHeight: emailDisplayHeight(EMAIL_IMAGES.logo, 140) },
  });
}

/** Template 5 HTML — India Independence Day Offer (homepage first banner as hero). */
export function buildIndependenceDayEmailHtml(
  cfg: typeof INDEPENDENCE_DAY_EMAIL_CONFIG = INDEPENDENCE_DAY_EMAIL_CONFIG
): string {
  const categoryBlocks = [
    twoColCards([cfg.categories[0], cfg.categories[1]]),
    twoColCards([cfg.categories[2], cfg.categories[3]]),
    twoColCards([cfg.categories[4], cfg.categories[5]]),
  ].join("");

  const bodyRows = `
          <!-- Homepage first banner (Independence Day hero) -->
          <tr>
            <td align="center" style="padding:0;line-height:0;font-size:0;">
              <a href="${escAttr(cfg.heroImageHref)}" target="_blank" style="text-decoration:none;">
                <img class="fluid" src="${escAttr(cfg.heroImageUrl)}" ${emailImgAttributes(cfg.heroImageUrl, 600)} alt="${escAttr(cfg.heroImageAlt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;" />
              </a>
            </td>
          </tr>
          <!-- Tiranga accent bar -->
          <tr>
            <td style="padding:0;line-height:0;font-size:0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
                <tr>
                  <td width="33.33%" height="4" style="width:33.33%;height:4px;background-color:${SAFFRON};font-size:0;line-height:0;">&nbsp;</td>
                  <td width="33.33%" height="4" style="width:33.33%;height:4px;background-color:${WHITE};font-size:0;line-height:0;">&nbsp;</td>
                  <td width="33.33%" height="4" style="width:33.33%;height:4px;background-color:${INDIA_GREEN};font-size:0;line-height:0;">&nbsp;</td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Warm message + 15% OFF -->
          <tr>
            <td class="mobile-pad" align="center" bgcolor="${CREAM}" style="padding:36px 28px 34px 28px;background-color:${CREAM};border-bottom:1px solid #efe6d6;">
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:16px;letter-spacing:2px;text-transform:uppercase;color:${SAFFRON};font-weight:bold;padding-bottom:10px;">
                ${escapeHtml(cfg.introEyebrow)}
              </div>
              <h1 class="hero-title" style="margin:0;padding:0 0 12px 0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:36px;font-weight:bold;color:${NAVY};">
                ${escapeHtml(cfg.title)}
              </h1>
              <div style="width:56px;height:3px;background-color:${INDIA_GREEN};margin:0 auto 16px auto;font-size:0;line-height:0;">&nbsp;</div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:24px;color:#5c5348;padding:0 4px 20px 4px;max-width:500px;margin:0 auto;">
                ${escapeHtml(cfg.introBody)}
              </div>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 auto 16px auto;">
                <tr>
                  <td align="center" style="padding:18px 28px;background-color:${NAVY};border-radius:14px;border:2px solid ${SAFFRON};">
                    <div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#f0d78c;font-weight:bold;padding-bottom:6px;">
                      ${escapeHtml(cfg.offerLabel)}
                    </div>
                    <div style="font-family:Georgia,'Times New Roman',serif;font-size:40px;line-height:44px;font-weight:bold;color:${WHITE};padding-bottom:4px;">
                      ${escapeHtml(cfg.offerBadge)}
                    </div>
                    <div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;color:#e8e0d0;max-width:320px;">
                      ${escapeHtml(cfg.offerBody)}
                    </div>
                  </td>
                </tr>
              </table>
              ${ctaButton(cfg.ctaHref, cfg.ctaText, { fill: SAFFRON, textColor: NAVY, width: 240, pad: "16px 32px", fontSize: "17px" })}
            </td>
          </tr>
          <!-- Category sections -->
          <tr>
            <td class="mobile-pad" style="padding:28px 20px 8px 20px;background-color:${WHITE};">
              <div class="section-title" style="font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:30px;font-weight:bold;color:${NAVY};text-align:center;padding-bottom:6px;">
                ${escapeHtml(cfg.categoriesHeading)}
              </div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;color:#6b5e4e;text-align:center;padding-bottom:18px;">
                ${escapeHtml(cfg.categoriesSubheading)}
              </div>
              ${categoryBlocks}
            </td>
          </tr>
          <!-- Mid CTA -->
          <tr>
            <td class="mobile-pad" style="padding:12px 24px 36px 24px;background-color:${WHITE};">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;background-color:${NAVY};border-radius:14px;">
                <tr>
                  <td align="center" style="padding:34px 22px;">
                    <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:${SAFFRON};font-weight:bold;padding-bottom:8px;">
                      ${escapeHtml(cfg.offerBadge)} · Independence Day
                    </div>
                    <div class="section-title" style="font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:28px;font-weight:bold;color:#ffffff;padding-bottom:8px;">
                      ${escapeHtml(cfg.midCtaHeading)}
                    </div>
                    <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:22px;color:#e8e0d0;padding-bottom:18px;max-width:420px;margin:0 auto;">
                      ${escapeHtml(cfg.midCtaBody)}
                    </div>
                    ${ctaButton(cfg.midCtaHref, cfg.midCtaText, { fill: INDIA_GREEN, textColor: WHITE, width: 240, pad: "16px 28px", fontSize: "16px" })}
                  </td>
                </tr>
              </table>
            </td>
          </tr>`;

  return emailShell({
    title: cfg.title,
    preheader: cfg.preheader,
    logoUrl: cfg.logoUrl,
    logoHref: cfg.logoHref,
    logoTagline: cfg.logoTagline,
    logoDisplayHeight: emailDisplayHeight(EMAIL_IMAGES.logo, 168),
    bodyRows,
    footer: { ...footerFrom(cfg), logoHeight: emailDisplayHeight(EMAIL_IMAGES.logo, 140) },
  });
}

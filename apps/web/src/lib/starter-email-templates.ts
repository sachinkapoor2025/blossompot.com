/**
 * Starter marketing templates installed into Admin → Marketing Emails → Templates.
 * When a starter has buildHtml(), that HTML is what gets installed. htmlPath is only
 * a published copy. Saved campaign rows are not rewritten here — reselect the template
 * in Compose to copy the corrected HTML. Premium Gifts USA keeps stored content fields.
 */

import {
  DEFAULT_PREMIUM_MARKETING_EMAIL_CONTENT,
  PREMIUM_MARKETING_EMAIL_LAYOUT,
  buildPremiumMarketingEmailHtml,
  buildFreeShippingEmailHtml,
  buildShopMoreSaveMoreEmailHtml,
  buildAnniversaryEmailHtml,
  buildBirthdayEmailHtml,
  buildChristmasCampaignEmailHtml,
  CHRISTMAS_CAMPAIGN,
  buildCollection2026EmailHtml,
  buildCelebrateMomentsEmailHtml,
  buildCelebrateMomentsImageEmailHtml,
  CELEBRATE_MOMENTS_IMAGE_TEMPLATE_ID,
  CELEBRATE_MOMENTS_IMAGE_EMAIL_NAME,
  CELEBRATE_MOMENTS_IMAGE_EMAIL_SUBJECT,
  resolveCelebrateMomentsImageOrigin,
  buildGiftingMarketingEmailHtml,
  GIFTING_MARKETING_EMAIL_TEMPLATE_ID,
  GIFTING_MARKETING_EMAIL_NAME,
  GIFTING_MARKETING_EMAIL_SUBJECT,
  FREE_SHIPPING_EMAIL_CONFIG,
  SHOP_MORE_SAVE_MORE_EMAIL_CONFIG,
  ANNIVERSARY_EMAIL_CONFIG,
  BIRTHDAY_EMAIL_CONFIG,
  COLLECTION_2026_EMAIL_TEMPLATE_ID,
  COLLECTION_2026_EMAIL_NAME,
  COLLECTION_2026_EMAIL_SUBJECT,
  CELEBRATE_MOMENTS_EMAIL_TEMPLATE_ID,
  CELEBRATE_MOMENTS_EMAIL_NAME,
  CELEBRATE_MOMENTS_EMAIL_SUBJECT,
  type MarketingEmailContent,
} from "@blossompot/shared";

export type StarterEmailTemplateMeta = {
  templateId: string;
  name: string;
  subject: string;
  htmlPath?: string;
  layout?: typeof PREMIUM_MARKETING_EMAIL_LAYOUT;
  contentFields?: MarketingEmailContent;
  buildHtml?: () => string;
  preserveAdminEdits?: boolean;
};

export const PREMIUM_GIFTS_TEMPLATE_ID = "premium-gifts-usa";
/** @deprecated legacy id retained so old admin installs still resolve */
export const RAKSHA_BANDHAN_TEMPLATE_ID = PREMIUM_GIFTS_TEMPLATE_ID;
/** @deprecated */
export const PREMIUM_RAKSHA_BANDHAN_TEMPLATE_ID = PREMIUM_GIFTS_TEMPLATE_ID;
export const FREE_SHIPPING_TEMPLATE_ID = FREE_SHIPPING_EMAIL_CONFIG.templateId;
export const SHOP_MORE_SAVE_MORE_TEMPLATE_ID = SHOP_MORE_SAVE_MORE_EMAIL_CONFIG.templateId;
export const ANNIVERSARY_TEMPLATE_ID = ANNIVERSARY_EMAIL_CONFIG.templateId;
export const BIRTHDAY_TEMPLATE_ID = BIRTHDAY_EMAIL_CONFIG.templateId;
export const CHRISTMAS_TEMPLATE_ID = CHRISTMAS_CAMPAIGN.templateId;
export const COLLECTION_2026_TEMPLATE_ID = COLLECTION_2026_EMAIL_TEMPLATE_ID;
export const CELEBRATE_MOMENTS_TEMPLATE_ID = CELEBRATE_MOMENTS_EMAIL_TEMPLATE_ID;
/** @deprecated removed Rakhi starters */
export const STARTING_PRICE_TEMPLATE_ID = "gifts-starting-offer";
/** @deprecated */
export const RAKHI_HAMPERS_USA_TEMPLATE_ID = "gift-hampers-usa";
/** @deprecated */
export const INDEPENDENCE_DAY_TEMPLATE_ID = "celebration-sale-usa";

export const STARTER_EMAIL_TEMPLATES: StarterEmailTemplateMeta[] = [
  {
    templateId: GIFTING_MARKETING_EMAIL_TEMPLATE_ID,
    name: GIFTING_MARKETING_EMAIL_NAME,
    subject: GIFTING_MARKETING_EMAIL_SUBJECT,
    buildHtml: () => buildGiftingMarketingEmailHtml(),
  },
  {
    templateId: PREMIUM_GIFTS_TEMPLATE_ID,
    name: "Premium Gifts USA (Editable)",
    subject: "Send flowers, cakes & gifts across the USA — BlossomPot",
    layout: PREMIUM_MARKETING_EMAIL_LAYOUT,
    contentFields: DEFAULT_PREMIUM_MARKETING_EMAIL_CONTENT,
    preserveAdminEdits: true,
  },
  {
    templateId: FREE_SHIPPING_TEMPLATE_ID,
    name: FREE_SHIPPING_EMAIL_CONFIG.name,
    subject: FREE_SHIPPING_EMAIL_CONFIG.subject,
    buildHtml: () => buildFreeShippingEmailHtml(),
    htmlPath: "/email-templates/free-shipping-above-7.html",
  },
  {
    templateId: SHOP_MORE_SAVE_MORE_TEMPLATE_ID,
    name: SHOP_MORE_SAVE_MORE_EMAIL_CONFIG.name,
    subject: SHOP_MORE_SAVE_MORE_EMAIL_CONFIG.subject,
    buildHtml: () => buildShopMoreSaveMoreEmailHtml(),
    htmlPath: "/email-templates/shop-more-save-more.html",
  },
  {
    templateId: ANNIVERSARY_TEMPLATE_ID,
    name: ANNIVERSARY_EMAIL_CONFIG.name,
    subject: ANNIVERSARY_EMAIL_CONFIG.subject,
    // Installer uses buildHtml(), not the public file. The file is a published copy
    // of that HTML so the two cannot drift. Saved campaigns are not rewritten here.
    buildHtml: () => buildAnniversaryEmailHtml(),
    htmlPath: "/email-templates/anniversary-gifts.html",
  },
  {
    templateId: CHRISTMAS_TEMPLATE_ID,
    name: CHRISTMAS_CAMPAIGN.name,
    subject: CHRISTMAS_CAMPAIGN.subject,
    // Installed HTML is the shell. Compose replaces it with live Christmas products.
    buildHtml: () => buildChristmasCampaignEmailHtml([]),
  },
  {
    templateId: BIRTHDAY_TEMPLATE_ID,
    name: BIRTHDAY_EMAIL_CONFIG.name,
    subject: BIRTHDAY_EMAIL_CONFIG.subject,
    // Product JPEGs are served by the site that installed this template.
    // Production does not have these files yet, so a Dev send must not point at www.
    buildHtml: () =>
      buildBirthdayEmailHtml(BIRTHDAY_EMAIL_CONFIG, {
        assetOrigin: resolveCelebrateMomentsImageOrigin({
          windowOrigin: typeof window !== "undefined" ? window.location.origin : undefined,
          siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
        }),
      }),
    htmlPath: "/email-templates/birthday-gifts.html",
  },
  {
    templateId: COLLECTION_2026_TEMPLATE_ID,
    name: COLLECTION_2026_EMAIL_NAME,
    subject: COLLECTION_2026_EMAIL_SUBJECT,
    buildHtml: () => buildCollection2026EmailHtml(),
    htmlPath: "/email-templates/flowers-cakes-gifts-collection-2026.html",
  },
  {
    templateId: CELEBRATE_MOMENTS_TEMPLATE_ID,
    name: CELEBRATE_MOMENTS_EMAIL_NAME,
    subject: CELEBRATE_MOMENTS_EMAIL_SUBJECT,
    buildHtml: () => buildCelebrateMomentsEmailHtml(),
  },
  {
    templateId: CELEBRATE_MOMENTS_IMAGE_TEMPLATE_ID,
    name: CELEBRATE_MOMENTS_IMAGE_EMAIL_NAME,
    subject: CELEBRATE_MOMENTS_IMAGE_EMAIL_SUBJECT,
    buildHtml: () =>
      buildCelebrateMomentsImageEmailHtml(
        resolveCelebrateMomentsImageOrigin({
          windowOrigin: typeof window !== "undefined" ? window.location.origin : undefined,
          siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
        })
      ),
  },
];

export function resolveStarterHtmlBody(starter: StarterEmailTemplateMeta, fileHtml?: string): string {
  if (starter.buildHtml) {
    return starter.buildHtml();
  }
  if (starter.contentFields) {
    return buildPremiumMarketingEmailHtml(starter.contentFields);
  }
  return fileHtml ?? "<p>Hello {{name}}</p>";
}

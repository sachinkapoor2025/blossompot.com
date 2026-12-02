/**
 * Seasonal marketing campaigns. Christmas is active.
 * Valentine's Day, Mother's Day, Father's Day, Easter, New Year, and Diwali
 * can be added as another occasion rule without a new campaign engine.
 *
 * A product is Christmas only when the catalog says so: primary category,
 * an additional category, occasion, a Christmas tag, or the word Christmas
 * in the name or slug. The storefront Christmas page also guesses flowers
 * from words such as "red roses" or "festive". Those guesses are not used here.
 */

import { isProductStorefrontVisible } from "./product-images";

const SITE = "https://www.blossompot.com";

export const SEASONAL_CAMPAIGN_OCCASIONS = [
  "christmas",
  "valentines-day",
  "mothers-day",
  "fathers-day",
  "easter",
  "new-year",
  "diwali",
] as const;

export type SeasonalCampaignOccasion = (typeof SEASONAL_CAMPAIGN_OCCASIONS)[number];

export const CHRISTMAS_CAMPAIGN_TEMPLATE_ID = "christmas-special";
export const CHRISTMAS_CAMPAIGN_PRODUCT_LIMIT = 8;
export const CHRISTMAS_CAMPAIGN_EMPTY_MARKER = "seasonal-campaign:empty";

export const CHRISTMAS_CAMPAIGN_EMPTY_WARNING =
  "No eligible Christmas products are available. Unpublished, out-of-stock, and non-Christmas products are excluded, so this campaign cannot be sent yet.";

export const CHRISTMAS_CAMPAIGN = {
  occasion: "christmas" as const,
  templateId: CHRISTMAS_CAMPAIGN_TEMPLATE_ID,
  name: "Christmas Special",
  subject: "Make this Christmas extra special — gifts from BlossomPot",
  preheader: "Christmas hampers, cakes, chocolates, and festive gifts from BlossomPot.",
  headline: "Make This Christmas Extra Special!",
  subheading: "Spread happiness and festive cheer with beautiful Christmas gifts from BlossomPot.",
  ctaText: "Shop Christmas Collection",
  ctaHref: `${SITE}/christmas-gifts`,
  collectionHeading: "Christmas gifts ready to send",
  collectionSubheading: "Chosen from the Christmas collection. Each one is available to order now.",
  midCtaHeading: "Send a little Christmas cheer",
  midCtaBody: "Flowers, cakes, hampers, and festive surprises, delivered with a note from you.",
  footerTagline: "Thoughtful gifts for a beautiful Christmas",
} as const;

export type SeasonalCampaignProductInput = {
  slug?: string | null;
  name?: string | null;
  price?: number | null;
  currency?: string | null;
  images?: readonly string[] | null;
  categorySlug?: string | null;
  additionalCategorySlugs?: readonly string[] | null;
  tags?: readonly string[] | null;
  occasion?: string | null;
  published?: boolean | null;
  inventory?: number | null;
  isSampleProduct?: boolean;
  vendorSlug?: string | null;
  fulfilledByName?: string | null;
  sku?: string | null;
};

export type SeasonalCampaignCard = {
  slug: string;
  name: string;
  priceLabel: string;
  imageUrl: string;
  href: string;
};

type ChristmasRule = {
  categorySlug: string;
  word: RegExp;
  blockedName: RegExp;
};

const CHRISTMAS_RULE: ChristmasRule = {
  categorySlug: "christmas",
  word: /\bchristmas\b/i,
  blockedName: /\b(birthday|anniversary)\b/i,
};

/** Catalog reads that already apply country, vendor, stock, and publication rules. */
export function seasonalCampaignProductPaths(occasion: SeasonalCampaignOccasion): readonly string[] {
  if (occasion !== "christmas") return [];
  return ["/products?category=christmas&country=US", "/products?search=christmas&country=US"];
}

function assignedToCategory(product: SeasonalCampaignProductInput, categorySlug: string): boolean {
  if ((product.categorySlug ?? "").trim() === categorySlug) return true;
  return (product.additionalCategorySlugs ?? []).some((slug) => slug.trim() === categorySlug);
}

function christmasText(product: SeasonalCampaignProductInput): string {
  return [product.name, product.slug, product.occasion, ...(product.tags ?? [])]
    .filter((value): value is string => Boolean(value && value.trim()))
    .join(" ");
}

function christmasRank(product: SeasonalCampaignProductInput): number | null {
  const assigned = assignedToCategory(product, CHRISTMAS_RULE.categorySlug);
  const named = CHRISTMAS_RULE.word.test(`${product.name ?? ""} ${product.slug ?? ""}`);
  const tagged =
    CHRISTMAS_RULE.word.test(product.occasion ?? "") ||
    (product.tags ?? []).some((tag) => CHRISTMAS_RULE.word.test(tag));
  if (!assigned && !named && !tagged) return null;
  if (!assigned && CHRISTMAS_RULE.blockedName.test(`${product.name ?? ""} ${product.slug ?? ""}`)) return null;
  if (named) return 0;
  return 1;
}

function publicImage(images: readonly string[] | null | undefined): string | null {
  for (const image of images ?? []) {
    const url = image.trim();
    if (/^https:\/\//i.test(url)) return url;
  }
  return null;
}

function priceLabel(price: number, currency?: string | null): string {
  const amount = price.toFixed(2);
  if ((currency ?? "USD").toUpperCase() === "INR") return `₹${amount}`;
  return `$${amount}`;
}

function availableForCampaign(product: SeasonalCampaignProductInput): boolean {
  if (product.published === false) return false;
  if ((product.inventory ?? 0) <= 0) return false;
  if (!product.slug?.trim() || !product.name?.trim()) return false;
  if (!(typeof product.price === "number" && product.price > 0)) return false;
  if (!publicImage(product.images)) return false;
  return isProductStorefrontVisible({
    published: true,
    isSampleProduct: product.isSampleProduct,
    tags: product.tags ? [...product.tags] : undefined,
    vendorSlug: product.vendorSlug,
    fulfilledByName: product.fulfilledByName,
    sku: product.sku,
    slug: product.slug,
    images: product.images ? [...product.images] : undefined,
  });
}

/**
 * Christmas products only, in a stable order: named Christmas gifts first,
 * then products assigned to the Christmas category. At most 8.
 */
export function selectSeasonalCampaignProducts(
  products: readonly SeasonalCampaignProductInput[],
  occasion: SeasonalCampaignOccasion,
  limit = CHRISTMAS_CAMPAIGN_PRODUCT_LIMIT
): SeasonalCampaignCard[] {
  if (occasion !== "christmas") return [];
  const ranked: { product: SeasonalCampaignProductInput; index: number; rank: number }[] = [];
  const seen = new Set<string>();
  products.forEach((product, index) => {
    const slug = product.slug?.trim() ?? "";
    if (!slug || seen.has(slug) || !availableForCampaign(product)) return;
    const rank = christmasRank(product);
    if (rank == null) return;
    seen.add(slug);
    ranked.push({ product, index, rank });
  });
  ranked.sort((a, b) => a.rank - b.rank || a.index - b.index);
  return ranked.slice(0, limit).map(({ product }) => ({
    slug: product.slug!.trim(),
    name: product.name!.trim(),
    priceLabel: priceLabel(product.price!, product.currency),
    imageUrl: publicImage(product.images)!,
    href: `${SITE}/products/${product.slug!.trim()}`,
  }));
}

export function christmasCampaignCanSend(html: string): boolean {
  if (html.includes(CHRISTMAS_CAMPAIGN_EMPTY_MARKER)) return false;
  return /href="https:\/\/www\.blossompot\.com\/products\/[a-z0-9-]+"/i.test(html);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const PINE = "#0f5132";
const BERRY = "#9b1b30";
const GOLD = "#c4a35a";
const IVORY = "#fffaf4";
const PAGE = "#f4efe8";
const INK = "#1c2430";

function button(href: string, label: string, fill: string, text: string): string {
  const safeHref = escapeHtml(href);
  const safeLabel = escapeHtml(label);
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 auto;">
      <tr>
        <td align="center" bgcolor="${fill}" style="background-color:${fill};border-radius:8px;">
          <a href="${safeHref}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:20px;font-weight:bold;color:${text};text-decoration:none;border-radius:8px;">${safeLabel}</a>
        </td>
      </tr>
    </table>`;
}

function productCard(card: SeasonalCampaignCard): string {
  const href = escapeHtml(card.href);
  const image = escapeHtml(card.imageUrl);
  const name = escapeHtml(card.name);
  const price = escapeHtml(card.priceLabel);
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;background-color:#ffffff;border:1px solid #eadfce;border-radius:12px;">
      <tr>
        <td align="center" bgcolor="${IVORY}" style="padding:0;line-height:0;font-size:0;background-color:${IVORY};">
          <a href="${href}" target="_blank" style="text-decoration:none;">
            <img class="card-img fluid" src="${image}" width="260" alt="${name}" style="display:block;width:100%;max-width:260px;height:auto;border:0;margin:0 auto;" />
          </a>
        </td>
      </tr>
      <tr>
        <td align="center" style="padding:14px 14px 16px 14px;">
          <div style="font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:22px;font-weight:bold;color:${INK};padding-bottom:6px;">${name}</div>
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:20px;font-weight:bold;color:${BERRY};padding-bottom:12px;">${price}</div>
          ${button(card.href, "View Product", PINE, "#ffffff")}
        </td>
      </tr>
    </table>`;
}

function productRows(cards: readonly SeasonalCampaignCard[]): string {
  const rows: string[] = [];
  for (let index = 0; index < cards.length; index += 2) {
    const left = cards[index];
    const right = cards[index + 1];
    rows.push(`
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;">
        <tr>
          <td class="stack-col" width="50%" valign="top" style="width:50%;padding:0 6px 14px 0;">${left ? productCard(left) : ""}</td>
          <td class="stack-col" width="50%" valign="top" style="width:50%;padding:0 0 14px 6px;">${right ? productCard(right) : "&nbsp;"}</td>
        </tr>
      </table>`);
  }
  return rows.join("");
}

/** Table HTML for Gmail, Outlook, and mobile clients. Pass [] for the admin empty state. */
export function buildChristmasCampaignEmailHtml(products: readonly SeasonalCampaignCard[]): string {
  const empty = products.length === 0;
  const marker = empty ? `<!-- ${CHRISTMAS_CAMPAIGN_EMPTY_MARKER} -->` : "<!-- seasonal-campaign:christmas -->";
  const productBlock = empty
    ? ""
    : `
          <tr>
            <td class="mobile-pad" style="padding:8px 20px 8px 20px;background-color:#ffffff;">
              <div class="section-title" style="font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:30px;font-weight:bold;color:${PINE};text-align:center;padding-bottom:6px;">${escapeHtml(CHRISTMAS_CAMPAIGN.collectionHeading)}</div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;color:#5c5348;text-align:center;padding-bottom:16px;">${escapeHtml(CHRISTMAS_CAMPAIGN.collectionSubheading)}</div>
              ${productRows(products)}
            </td>
          </tr>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="x-apple-disable-message-reformatting" />
  <title>${escapeHtml(CHRISTMAS_CAMPAIGN.headline)} | BlossomPot</title>
  <style type="text/css">
    @media only screen and (max-width: 620px) {
      .email-container { width: 100% !important; max-width: 100% !important; }
      .fluid { width: 100% !important; max-width: 100% !important; height: auto !important; }
      .stack-col { display: block !important; width: 100% !important; max-width: 100% !important; padding-left: 0 !important; padding-right: 0 !important; }
      .mobile-pad { padding-left: 18px !important; padding-right: 18px !important; }
      .hero-title { font-size: 28px !important; line-height: 34px !important; }
      .card-img { width: 100% !important; max-width: 100% !important; height: auto !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${PAGE};">
  ${marker}
  <div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${escapeHtml(CHRISTMAS_CAMPAIGN.preheader)}</div>
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;background-color:${PAGE};">
    <tr>
      <td align="center" style="padding:20px 10px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" class="email-container" style="border-collapse:collapse;width:600px;max-width:600px;background-color:#ffffff;border-radius:16px;overflow:hidden;">
          <tr>
            <td align="center" bgcolor="${PINE}" style="padding:22px 24px 16px 24px;background-color:${PINE};">
              <a href="${SITE}" target="_blank" style="text-decoration:none;">
                <img src="${SITE}/logo.png" width="168" alt="BlossomPot" style="display:block;width:168px;max-width:70%;height:auto;border:0;margin:0 auto;background-color:#ffffff;border-radius:8px;padding:6px;" />
              </a>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:16px;letter-spacing:2px;text-transform:uppercase;color:${GOLD};font-weight:bold;padding-top:12px;">Christmas Special</div>
            </td>
          </tr>
          <tr>
            <td height="6" style="height:6px;line-height:6px;font-size:0;background-color:${GOLD};">&nbsp;</td>
          </tr>
          <tr>
            <td class="mobile-pad" align="center" bgcolor="${IVORY}" style="padding:32px 28px 28px 28px;background-color:${IVORY};">
              <div class="hero-title" style="font-family:Georgia,'Times New Roman',serif;font-size:34px;line-height:40px;font-weight:bold;color:${BERRY};padding-bottom:10px;">${escapeHtml(CHRISTMAS_CAMPAIGN.headline)}</div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;color:#5c5348;padding:0 8px 20px 8px;">${escapeHtml(CHRISTMAS_CAMPAIGN.subheading)}</div>
              ${button(CHRISTMAS_CAMPAIGN.ctaHref, CHRISTMAS_CAMPAIGN.ctaText, BERRY, "#ffffff")}
            </td>
          </tr>
          ${productBlock}
          <tr>
            <td class="mobile-pad" style="padding:8px 24px 32px 24px;background-color:#ffffff;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;background-color:${PINE};border-radius:14px;">
                <tr>
                  <td align="center" style="padding:28px 22px;">
                    <div style="font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:28px;font-weight:bold;color:#ffffff;padding-bottom:8px;">${escapeHtml(CHRISTMAS_CAMPAIGN.midCtaHeading)}</div>
                    <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:22px;color:#f3e6c4;padding-bottom:16px;">${escapeHtml(CHRISTMAS_CAMPAIGN.midCtaBody)}</div>
                    ${button(CHRISTMAS_CAMPAIGN.ctaHref, CHRISTMAS_CAMPAIGN.ctaText, GOLD, PINE)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="mobile-pad" align="center" bgcolor="${PINE}" style="padding:28px 24px 32px 24px;background-color:${PINE};">
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:22px;color:${GOLD};padding-bottom:10px;">${escapeHtml(CHRISTMAS_CAMPAIGN.footerTagline)}</div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;padding-bottom:8px;">
                <a href="${SITE}" target="_blank" style="color:#ffffff;text-decoration:underline;">www.blossompot.com</a>
              </div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;color:#d7e6dc;padding-bottom:14px;">
                <a href="mailto:support@blossompot.com" style="color:${GOLD};text-decoration:underline;">support@blossompot.com</a>
              </div>
              <div style="padding-bottom:14px;">
                <a href="https://www.facebook.com/profile.php?id=61594220485535" target="_blank" style="text-decoration:none;">
                  <img src="${SITE}/email-templates/icons/facebook.png" width="32" height="32" alt="Facebook" style="display:inline-block;border:0;width:32px;height:32px;margin:0 6px;" />
                </a>
                <a href="https://www.instagram.com/blossompot_official/" target="_blank" style="text-decoration:none;">
                  <img src="${SITE}/email-templates/icons/instagram.png" width="32" height="32" alt="Instagram" style="display:inline-block;border:0;width:32px;height:32px;margin:0 6px;" />
                </a>
              </div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#d7e6dc;padding-bottom:8px;">© 2026 BlossomPot. All Rights Reserved.</div>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;">
                <a href="{{unsubscribe}}" target="_blank" style="color:${GOLD};text-decoration:underline;">Unsubscribe</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

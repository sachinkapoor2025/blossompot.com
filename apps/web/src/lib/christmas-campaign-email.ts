import {
  CHRISTMAS_CAMPAIGN,
  CHRISTMAS_CAMPAIGN_EMPTY_WARNING,
  buildChristmasCampaignEmailHtml,
  seasonalCampaignProductPaths,
  selectSeasonalCampaignProducts,
  type SeasonalCampaignCard,
  type SeasonalCampaignProductInput,
} from "@blossompot/shared";

type ApiClient = <T>(path: string) => Promise<T>;

export type ChristmasCampaignEmail = {
  name: string;
  subject: string;
  html: string;
  products: SeasonalCampaignCard[];
  canSend: boolean;
  warning: string;
};

/**
 * Reads the live catalog through the existing product list, then builds the
 * Christmas email. Country, vendor, stock, and publication rules stay in that API.
 */
export async function loadChristmasCampaignEmail(api: ApiClient): Promise<ChristmasCampaignEmail> {
  const responses = await Promise.all(
    seasonalCampaignProductPaths("christmas").map((path) =>
      api<{ products?: SeasonalCampaignProductInput[] }>(path)
    )
  );
  const products = selectSeasonalCampaignProducts(
    responses.flatMap((response) => response.products ?? []),
    "christmas"
  );
  return {
    name: CHRISTMAS_CAMPAIGN.name,
    subject: CHRISTMAS_CAMPAIGN.subject,
    html: buildChristmasCampaignEmailHtml(products),
    products,
    canSend: products.length > 0,
    warning: products.length > 0 ? "" : CHRISTMAS_CAMPAIGN_EMPTY_WARNING,
  };
}

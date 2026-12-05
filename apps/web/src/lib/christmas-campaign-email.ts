import {
  CHRISTMAS_CAMPAIGN,
  buildChristmasCampaignEmailHtml,
  type SeasonalCampaignCard,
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

/** Christmas campaign shell. Product names and prices are not included. */
export async function loadChristmasCampaignEmail(_api: ApiClient): Promise<ChristmasCampaignEmail> {
  return {
    name: CHRISTMAS_CAMPAIGN.name,
    subject: CHRISTMAS_CAMPAIGN.subject,
    html: buildChristmasCampaignEmailHtml(),
    products: [],
    canSend: true,
    warning: "",
  };
}

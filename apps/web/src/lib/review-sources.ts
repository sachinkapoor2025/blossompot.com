export type ReviewSource = {
  id: string;
  name: string;
  href: string;
  blurb: string;
};

const SITE = "blossompot.com";
const GOOGLE_SEARCH = `https://www.google.com/search?q=${encodeURIComponent(`${SITE} reviews`)}`;
const TRUSTPILOT = `https://www.trustpilot.com/review/www.${SITE}`;

function googleMapsOrSearch(): string {
  return process.env.NEXT_PUBLIC_GOOGLE_MAPS_URL?.trim() || GOOGLE_SEARCH;
}

/** External review platforms by shopper/delivery country. */
const BY_COUNTRY: Record<string, ReviewSource[]> = {
  US: [
    {
      id: "google",
      name: "Google",
      href: googleMapsOrSearch(),
      blurb: "Read or leave a Google review for BlossomPot gift delivery.",
    },
    {
      id: "trustpilot",
      name: "Trustpilot",
      href: TRUSTPILOT,
      blurb: "Independent Trustpilot reviews from customers in the United States.",
    },
    {
      id: "bbb",
      name: "Better Business Bureau",
      href: "https://www.bbb.org/search?find_text=BlossomPot&find_country=USA",
      blurb: "Check BBB listings and customer ratings in the United States.",
    },
  ],
};

export function reviewSourcesForCountry(_countryIso?: string | null): ReviewSource[] {
  return BY_COUNTRY.US;
}

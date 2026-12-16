export type ReviewSource = {
  id: string;
  name: string;
  href: string;
  blurb: string;
};

const SITE = "blossompot.com";
const GOOGLE_SEARCH = `https://www.google.com/search?q=${encodeURIComponent(`${SITE} reviews`)}`;

function googleMapsOrSearch(): string {
  return process.env.NEXT_PUBLIC_GOOGLE_MAPS_URL?.trim() || GOOGLE_SEARCH;
}

/** External review platforms with a confirmed storefront destination. Do not invent Trustpilot or BBB profiles. */
const BY_COUNTRY: Record<string, ReviewSource[]> = {
  US: [
    {
      id: "google",
      name: "Google",
      href: googleMapsOrSearch(),
      blurb: "Read or leave a Google review for BlossomPot gift delivery in the USA.",
    },
  ],
};

export function reviewSourcesForCountry(_countryIso?: string | null): ReviewSource[] {
  return BY_COUNTRY.US;
}

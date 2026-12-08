import { GBO_CATEGORY_SLUG } from "@blossompot/shared";
import { allCollectionSlugs } from "./collections";
import { allGiftGuideSlugs } from "./content/recipients";
import { allOccasionSlugs } from "./content/occasions";
import { normalizePathname } from "./location-seo-urls";
import { categoryOrder } from "./site";

const categorySlugs = new Set<string>([...categoryOrder, "rakhi-hampers", GBO_CATEGORY_SLUG]);
const collectionSlugs = new Set(allCollectionSlugs());
const giftSlugs = new Set(allGiftGuideSlugs());
const occasionSlugs = new Set(allOccasionSlugs());

/**
 * Local content routes whose slug is not a real page.
 * Checked before the page renders so the response is an HTTP redirect,
 * including for dynamic pages that would otherwise stream a 200.
 */
export function invalidLocalContentPath(pathname: string): boolean {
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    path = pathname;
  }
  path = normalizePathname(path);
  const match = path.match(/^\/(categories|collections|gifts|occasions)\/([^/]+)$/);
  if (!match) return false;
  const [, section, slug] = match;
  if (section === "categories") return !categorySlugs.has(slug);
  if (section === "collections") return !collectionSlugs.has(slug);
  if (section === "gifts") return !giftSlugs.has(slug);
  return !occasionSlugs.has(slug);
}

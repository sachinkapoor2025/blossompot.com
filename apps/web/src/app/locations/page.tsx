import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { LocationSelector } from "@/components/geo/LocationSelector";
import { breadcrumbJsonLd, itemListJsonLd, pageMetadata } from "@/lib/seo";
import { marketingPageInlineLinks } from "@/lib/content/page-inline-links";
import { applyInlineLinks } from "@/lib/inline-links";
import { locationPublicPath } from "@/lib/content/seo-data";

export const metadata: Metadata = pageMetadata({
  title: "Where BlossomPot Delivers in the USA",
  description:
    "BlossomPot delivers flowers, cakes, and gifts across the United States. Browse states, cities, and flower delivery in the USA.",
  path: "/locations",
});

const usaExamples = [
  { label: "California", slug: "california" },
  { label: "Texas", slug: "texas" },
  { label: "Florida", slug: "florida" },
  { label: "New York", slug: "new-york" },
  { label: "Los Angeles", slug: "los-angeles" },
];

export default function LocationsHubPage() {
  const inlineLinks = marketingPageInlineLinks.locations;
  const usedHrefs = new Set<string>();
  const usedPhrases = new Set<string>();

  return (
    <div className="site-container py-10">
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Locations", path: "/locations" },
          ]),
          itemListJsonLd("USA delivery locations", [
            ...usaExamples.map((ex) => ({ name: `Gifts to ${ex.label}`, path: locationPublicPath(ex.slug) })),
            { name: "Full USA index", path: "/delivery-locations" },
            { name: "Flower Delivery in USA", path: "/flower-delivery-usa" },
          ]),
        ]}
      />
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Locations" }]} />
      <h1 className="text-3xl font-bold text-primary mb-3">Where we deliver</h1>
      <p className="text-slate-600 mb-6 leading-relaxed">
        {applyInlineLinks(
          "BlossomPot delivers flowers, cakes, and hampers across the United States — all 50 states, DC, and Puerto Rico. Same-day delivery depends on the recipient ZIP and the time you order. Browse states and cities below for delivery details.",
          inlineLinks,
          { usedHrefs, usedPhrases, currentPath: "/locations" }
        )}
      </p>

      <section className="mb-10">
        <h2 className="text-xl font-bold text-primary mb-3">USA destination examples</h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          {usaExamples.map((ex) => (
            <li key={ex.slug}>
              <Link href={locationPublicPath(ex.slug)} className="text-nav hover:underline">
                Gifts to {ex.label}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/delivery-locations" className="text-nav hover:underline font-medium">
              Full USA index
            </Link>
          </li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-bold text-primary mb-3">Flower delivery in the USA</h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <li>
            <Link href="/flower-delivery-usa" className="text-nav hover:underline">
              Flower Delivery in USA
            </Link>
          </li>
        </ul>
      </section>

      <LocationSelector />
    </div>
  );
}

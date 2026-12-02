import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { AnswerBlock } from "@/components/AnswerBlock";
import { LocationSelector } from "@/components/geo/LocationSelector";
import { HomeProductCard } from "@/components/HomeProductCard";
import type { Product } from "@blossompot/shared";
import {
  childLocations,
  internationalJsonLd,
  internationalPath,
  relatedLocationLinks,
  type ResolvedLocation,
} from "@/lib/content/geo/international";
import { categoryHref } from "@/lib/category-urls";
import { applyInlineLinks } from "@/lib/inline-links";

const catalogLinks = [
  { phrase: "gift hampers", href: categoryHref("gift-hampers") },
  { phrase: "bouquets", href: categoryHref("flower-bouquets") },
  { phrase: "flowers", href: categoryHref("flowers") },
  { phrase: "cakes", href: categoryHref("cakes") },
];

export function InternationalLocationPage({
  loc,
  products = [],
}: {
  loc: ResolvedLocation;
  products?: Product[];
}) {
  const children = childLocations(loc);
  const related = relatedLocationLinks(loc);
  const usedHrefs = new Set<string>();
  const usedPhrases = new Set<string>();
  const linkOpts = { usedHrefs, usedPhrases, currentPath: loc.path };
  const crumbs = loc.crumbs.map((c, i) =>
    i === loc.crumbs.length - 1 ? { label: c.label } : { label: c.label, href: c.path }
  );

  return (
    <div className="site-container py-10">
      <JsonLd data={internationalJsonLd(loc)} />
      <Breadcrumbs items={crumbs} />
      <h1 className="text-3xl font-bold text-primary mb-3">{loc.h1}</h1>

      {products.length > 0 ? (
        <section className="mb-10">
          <h2 className="text-xl font-bold text-primary mb-3">Shop gifts from {loc.label}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {products.map((p) => (
              <HomeProductCard key={p.slug} product={p} />
            ))}
          </div>
        </section>
      ) : null}

      <p className="text-slate-600 mb-6 leading-relaxed">
        {applyInlineLinks(loc.intro, [], linkOpts)}
      </p>

      <div className="mb-8 rounded-xl border border-primary/15 bg-petal/80 px-4 py-3 text-sm text-slate-800">
        <p className="font-medium">{loc.availability}</p>
        <p className="mt-1 text-slate-600">
          Currency shown at checkout is typically USD (Stripe) or INR (Razorpay). Local card currency:{" "}
          {loc.currency}. Language of this page: English ({loc.locale}). Clock guidance uses {loc.timezoneLabel}.
        </p>
      </div>

      <section className="mb-10">
        <h2 className="text-xl font-bold text-primary mb-3">How ordering works from {loc.label}</h2>
        <p className="text-slate-700 leading-relaxed">
          {applyInlineLinks(loc.howItWorks, [], linkOpts)}
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-bold text-primary mb-3">What you can send</h2>
        <p className="text-slate-700 mb-3 leading-relaxed">
          {applyInlineLinks(
            "The live catalog is flowers, bouquets, cakes, and gift hampers for delivery to a United States address. Open a product page for inventory and timing — we do not invent local stock lists for cities where we are only an origin market.",
            catalogLinks,
            linkOpts
          )}
        </p>
      </section>

      {loc.serviceMode === "destination" ? (
        <section className="mb-10">
          <h2 className="text-xl font-bold text-primary mb-3">USA state and city pages</h2>
          <p className="text-slate-700 mb-3 leading-relaxed">
            Canonical destination URLs remain <code className="text-xs">/gifts-to-{"{slug}"}</code>. Hierarchical
            paths under this hub redirect there so Google does not see two copies of California or Los Angeles.
          </p>
          <p>
            <Link href="/delivery-locations" className="text-nav hover:underline font-medium">
              Open the nationwide USA index
            </Link>
          </p>
        </section>
      ) : null}

      {children.length > 0 ? (
        <section className="mb-10">
          <h2 className="text-xl font-bold text-primary mb-3">Places in {loc.label}</h2>
          <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 text-sm">
            {children.map((child) => (
              <li key={child.slug}>
                <Link href={internationalPath(child)} className="text-nav hover:underline">
                  {child.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mb-10">
        <h2 className="text-xl font-bold text-primary mb-3">Local notes</h2>
        <p className="text-slate-700 leading-relaxed">
          {applyInlineLinks(loc.localNotes, [], linkOpts)}
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-bold text-primary mb-3">Why BlossomPot</h2>
        <ul className="list-disc pl-5 space-y-2 text-slate-700">
          <li>Real US destination coverage with state and city pages that already exist.</li>
          <li>Honest origin-market guides — we do not invent foreign storefronts or fake reviews.</li>
          <li>Secure checkout (Stripe USD / Razorpay INR) and a personal gift message.</li>
          <li>Human support via the contact page and WhatsApp.</li>
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="text-xl font-bold text-primary mb-3">Frequently asked questions</h2>
        <div className="grid gap-3 md:grid-cols-1">
          {loc.faqs.map((faq) => (
            <AnswerBlock key={faq.q} question={faq.q} answer={faq.a} />
          ))}
        </div>
      </section>

      {related.length > 0 ? (
        <section className="mb-10">
          <h2 className="text-xl font-bold text-primary mb-3">Related locations</h2>
          <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
            {related.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-nav hover:underline">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <LocationSelector currentSlug={loc.slug} />
    </div>
  );
}

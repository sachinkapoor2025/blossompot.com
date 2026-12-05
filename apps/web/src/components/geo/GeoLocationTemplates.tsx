import type { ReactNode } from "react";
import { HomeProductCard } from "@/components/HomeProductCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { AnswerBlock } from "@/components/AnswerBlock";
import { locationPublicPath } from "@/lib/content/seo-data";
import {
  type GeoLocation,
  geoPageH1,
  locationLabel,
  stateForCity,
} from "@/lib/content/geo/locations";
import { breadcrumbJsonLd, faqJsonLd, itemListJsonLd, serviceAreaJsonLd } from "@/lib/seo";
import { ApprovedDocArticle } from "@/components/ApprovedDocArticle";
import { approvedDocPlain, getApprovedDoc } from "@/lib/content/approved-doc-copy";
import { applyInlineLinks } from "@/lib/inline-links";
import { cityPageInlineLinks, statePageInlineLinks } from "@/lib/content/page-inline-links";
import type { Product } from "@blossompot/shared";

function VisualHeading({
  as,
  className,
  children,
}: {
  as: "h2" | "h3" | "p";
  className: string;
  children: ReactNode;
}) {
  const Tag = as;
  return <Tag className={className}>{children}</Tag>;
}

export function StateGeoTemplate({
  geo,
  products,
  path,
}: {
  geo: GeoLocation;
  products: Product[];
  path: string;
}) {
  const place = locationLabel(geo);
  const compactSeo = geo.slug === "texas";
  const usedHrefs = new Set<string>();
  const usedPhrases = new Set<string>();
  const approvedDoc = getApprovedDoc(path);
  const docFaqs = approvedDoc
    ? approvedDoc.blocks.flatMap((block) =>
        block.type === "faq" ? [{ q: block.q, a: approvedDocPlain(block.a) }] : []
      )
    : null;
  const crumbs = [
    { label: "Home", href: "/" },
    { label: "Shop", href: "/products" },
    { label: "Delivery locations", href: "/delivery-locations" },
    { label: place },
  ];

  return (
    <div className="site-container py-10">
      <JsonLd
        data={[
          breadcrumbJsonLd(crumbs.map((c) => ({ name: c.label, path: c.href ?? path }))),
          faqJsonLd(docFaqs ?? geo.localFaqs),
          serviceAreaJsonLd({ label: place, slug: geo.slug }),
          itemListJsonLd(
            `Gifts to ${place}`,
            products.slice(0, 24).map((p) => ({ name: p.name, path: `/products/${p.slug}` }))
          ),
        ]}
      />
      <Breadcrumbs items={crumbs} />
      <h1 className="text-3xl font-bold text-primary mb-3">{geoPageH1(geo)}</h1>

      <VisualHeading as={compactSeo ? "p" : "h2"} className="text-xl font-bold text-primary mb-3">
        Flower delivery {place} — featured gifts
      </VisualHeading>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 mb-10">
        {products.map((p) => (
          <HomeProductCard key={p.slug} product={p} />
        ))}
      </div>

      {approvedDoc ? (
        <ApprovedDocArticle page={approvedDoc} variant="embedded" omitHeading />
      ) : (
        <p className="text-slate-600 mb-4 leading-relaxed">
          {applyInlineLinks(geo.introParagraph, statePageInlineLinks, { usedHrefs, usedPhrases, currentPath: path })}
        </p>
      )}

      {approvedDoc ? null : (
      <section className="mt-12">
        <VisualHeading as={compactSeo ? "p" : "h2"} className="text-xl font-bold text-primary mb-2">
          Cake delivery {place} &amp; same day gift delivery {place}
        </VisualHeading>
        <VisualHeading
          as={compactSeo ? "h2" : "h3"}
          className="font-display text-lg font-semibold text-primary mb-4"
        >
          Frequently asked questions — {place}
        </VisualHeading>
        <div className="space-y-4">
          {geo.localFaqs.map((f) => (
            <AnswerBlock key={f.q} question={f.q} answer={f.a} />
          ))}
        </div>
      </section>
      )}
    </div>
  );
}

export function CityGeoTemplate({
  geo,
  products,
  path,
}: {
  geo: GeoLocation;
  products: Product[];
  path: string;
}) {
  const place = locationLabel(geo);
  const parent = stateForCity(geo);
  const usedHrefs = new Set<string>();
  const usedPhrases = new Set<string>();
  const approvedDoc = getApprovedDoc(path);
  const docFaqs = approvedDoc
    ? approvedDoc.blocks.flatMap((block) =>
        block.type === "faq" ? [{ q: block.q, a: approvedDocPlain(block.a) }] : []
      )
    : null;
  const crumbs = [
    { label: "Home", href: "/" },
    { label: "Shop", href: "/products" },
    ...(parent
      ? [{ label: locationLabel(parent), href: locationPublicPath(parent.slug) }]
      : [{ label: "Delivery locations", href: "/delivery-locations" }]),
    { label: place },
  ];

  return (
    <div className="site-container py-10">
      <JsonLd
        data={[
          breadcrumbJsonLd(crumbs.map((c) => ({ name: c.label, path: c.href ?? path }))),
          faqJsonLd(docFaqs ?? geo.localFaqs),
          serviceAreaJsonLd({ label: geo.name, slug: geo.slug, state: geo.state }),
          itemListJsonLd(
            `Gifts to ${place}`,
            products.slice(0, 24).map((p) => ({ name: p.name, path: `/products/${p.slug}` }))
          ),
        ]}
      />
      <Breadcrumbs items={crumbs} />
      <h1 className="text-3xl font-bold text-primary mb-3">{geoPageH1(geo)}</h1>

      <h2 className="text-xl font-bold text-primary mb-3">
        Flower delivery {geo.name} — featured gifts
      </h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 mb-10">
        {products.map((p) => (
          <HomeProductCard key={p.slug} product={p} />
        ))}
      </div>

      {approvedDoc ? (
        <ApprovedDocArticle page={approvedDoc} variant="embedded" omitHeading />
      ) : (
        <p className="text-slate-600 mb-4 leading-relaxed">
          {applyInlineLinks(geo.introParagraph, cityPageInlineLinks, { usedHrefs, usedPhrases, currentPath: path })}
        </p>
      )}

      {geo.zipPrefixes.length > 0 && (
        <div className="mb-8 rounded-xl border border-primary/15 bg-petal/80 px-4 py-3 text-sm text-slate-800">
          <p className="text-slate-600">
            ZIP prefixes with documented coverage: {geo.zipPrefixes.join(", ")}.
          </p>
        </div>
      )}

      {approvedDoc ? null : (
      <section className="mt-12">
        <h2 className="text-xl font-bold text-primary mb-2">
          Cake delivery {geo.name} &amp; same day gift delivery {geo.name}
        </h2>
        <h3 className="font-display text-lg font-semibold text-primary mb-4">
          Frequently asked questions — {place}
        </h3>
        <div className="space-y-4">
          {geo.localFaqs.map((f) => (
            <AnswerBlock key={f.q} question={f.q} answer={f.a} />
          ))}
        </div>
      </section>
      )}
    </div>
  );
}

"use client";

import { applyInlineLinks } from "@/lib/inline-links";
import { trustFacts, trustHighlights } from "@/lib/trust";
import { localizeCopyForCountry } from "@/lib/location-seo-urls";
import { useStorefrontCountryIso } from "@/lib/use-storefront-country";

export function WhyTrustUsSection() {
  const iso = useStorefrontCountryIso() ?? "US";
  const copy = (value: string) => localizeCopyForCountry(value, iso);
  const linked = (value: string) => applyInlineLinks(copy(value), [], { currentPath: "/", pageNames: false });

  return (
    <section className="bg-white border-y border-slate-100" aria-labelledby="why-trust-heading">
      <div className="site-container py-12 md:py-14">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs font-bold uppercase tracking-widest text-nav mb-2">{trustFacts.seasonLabel}</p>
          <h2 id="why-trust-heading" className="text-2xl md:text-3xl font-bold text-primary mb-3">
            Why customers trust BlossomPot
          </h2>
          <p className="text-slate-600 text-sm md:text-base leading-relaxed">
            {linked(
              "BlossomPot delivers curated flowers, cakes and gift hampers for birthdays, anniversaries, and other special occasions across the USA. Choose from a beautiful range of gifts to make every celebration memorable. Our customer support team is available via WhatsApp and email to assist you with your orders."
            )}
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {trustHighlights.map((item) => {
            const inner = (
              <>
                <span className="text-2xl mb-2 block" aria-hidden>
                  {item.icon}
                </span>
                <h3 className="font-bold text-primary text-sm mb-1.5">{copy(item.title)}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {"href" in item && item.href ? copy(item.detail) : linked(item.detail)}
                </p>
              </>
            );
            return "href" in item && item.href ? (
              <a
                key={item.title}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-slate-200 bg-slate-50/50 p-5 hover:border-nav hover:shadow-sm transition"
              >
                {inner}
              </a>
            ) : (
              <div key={item.title} className="rounded-xl border border-slate-200 bg-slate-50/50 p-5">
                {inner}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

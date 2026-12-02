"use client";

import { trustStripItems } from "@/lib/trust";
import { localizeCopyForCountry } from "@/lib/location-seo-urls";
import { useStorefrontCountryIso } from "@/lib/use-storefront-country";

export function TrustStrip() {
  const iso = useStorefrontCountryIso() ?? "US";
  return (
    <div
      className="hidden md:block bg-primary/5 border-y border-primary/10"
      aria-label="Why customers trust BlossomPot"
    >
      <div className="site-container py-3">
        <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs sm:text-sm text-slate-700">
          {trustStripItems.map((item, i) => (
            <li key={item} className="flex items-center gap-4">
              {i > 0 && (
                <span className="hidden sm:inline text-slate-300" aria-hidden>
                  •
                </span>
              )}
              <span className="font-medium">{localizeCopyForCountry(item, iso)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

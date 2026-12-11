"use client";

import { useEffect, useRef, useState } from "react";
import type { Product } from "@blossompot/shared";
import { HomeProductCard } from "@/components/HomeProductCard";
import type { StorefrontCombo } from "@/lib/combos-page";

export const HOME_CATALOG_PAGE_SIZE = 50;

export function OverseasGiftGrid({
  products = [],
  combos,
  pageSize = HOME_CATALOG_PAGE_SIZE,
}: {
  /** Catalog gifts that already photograph a flower and a cake together. */
  products?: Product[];
  combos: StorefrontCombo[];
  pageSize?: number;
}) {
  const [shown, setShown] = useState(pageSize);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const total = products.length + combos.length;

  useEffect(() => {
    setShown(pageSize);
  }, [products, combos, pageSize]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || shown >= total) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown((n) => Math.min(n + pageSize, total));
        }
      },
      { rootMargin: "600px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shown, total, pageSize]);

  const rows = [
    ...products.map((product) => ({ kind: "product" as const, key: `product:${product.slug}`, product })),
    ...combos.map((combo) => ({ kind: "combo" as const, key: `combo:${combo.slug}`, combo })),
  ];
  const visible = rows.slice(0, shown);

  return (
    <div>
      <p className="mb-4 text-sm text-slate-500">
        Showing {visible.length} of {total} combination{total === 1 ? "" : "s"}
      </p>

      {total === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-slate-600">
          No flower and cake combinations are available right now. Try again shortly.
        </p>
      ) : (
        <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 list-none p-0 m-0 items-stretch">
          {visible.map((row) => (
            <li key={row.key} className="min-w-0">
              {row.kind === "product" ? (
                <HomeProductCard product={row.product} />
              ) : (
                <HomeProductCard combo={row.combo} />
              )}
            </li>
          ))}
        </ul>
      )}

      {shown < total ? (
        <div ref={sentinelRef} className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => setShown((n) => Math.min(n + pageSize, total))}
            className="rounded-lg bg-nav px-5 py-2.5 text-sm font-semibold text-white hover:bg-nav/90"
          >
            Show more
          </button>
        </div>
      ) : null}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { HomeProductCard } from "@/components/HomeProductCard";
import type { StorefrontCombo } from "@/lib/combos-page";

export const HOME_CATALOG_PAGE_SIZE = 50;

export function OverseasGiftGrid({
  combos,
  pageSize = HOME_CATALOG_PAGE_SIZE,
}: {
  combos: StorefrontCombo[];
  pageSize?: number;
}) {
  const [shown, setShown] = useState(pageSize);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setShown(pageSize);
  }, [combos, pageSize]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || shown >= combos.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown((n) => Math.min(n + pageSize, combos.length));
        }
      },
      { rootMargin: "600px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shown, combos.length, pageSize]);

  const visible = combos.slice(0, shown);

  return (
    <div>
      <p className="mb-4 text-sm text-slate-500">
        Showing {visible.length} of {combos.length} combination{combos.length === 1 ? "" : "s"}
      </p>

      {combos.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-slate-600">
          No flower and cake combinations are available right now. Try again shortly.
        </p>
      ) : (
        <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 list-none p-0 m-0 items-stretch">
          {visible.map((combo) => (
            <li key={combo.slug} className="min-w-0">
              <HomeProductCard combo={combo} />
            </li>
          ))}
        </ul>
      )}

      {shown < combos.length ? (
        <div ref={sentinelRef} className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => setShown((n) => Math.min(n + pageSize, combos.length))}
            className="rounded-lg bg-nav px-5 py-2.5 text-sm font-semibold text-white hover:bg-nav/90"
          >
            Show more
          </button>
        </div>
      ) : null}
    </div>
  );
}

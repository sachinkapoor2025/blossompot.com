"use client";

import Link from "next/link";
import type { Product } from "@blossompot/shared";
import { useAuth } from "@/lib/auth-context";
import { useWishlist } from "@/lib/wishlist-context";
import { wishlistEntryHref } from "@/lib/wishlist-href";
import { AddToCartControl } from "@/components/AddToCartControl";
import { HomeProductCard } from "@/components/HomeProductCard";
import { useCurrency, type DisplayCurrency } from "@/lib/currency-context";
import { getDiscountPercent } from "@/lib/pricing";
import { OptimizedPhoto } from "@/components/OptimizedPhoto";

type Props = {
  recommendedProducts: Product[];
};

export function WishlistPageClient({ recommendedProducts }: Props) {
  const { items, remove } = useWishlist();
  const { format } = useCurrency();
  const { user, loading } = useAuth();

  const wishlistSlugs = new Set(items.map((item) => item.slug));
  const suggestions = recommendedProducts.filter((p) => !wishlistSlugs.has(p.slug)).slice(0, 5);

  if (loading) {
    return (
      <div className="site-container py-16">
        <p className="text-center text-slate-500">Loading wish list…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="site-container py-16">
        <div className="max-w-md mx-auto text-center rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-3xl font-bold text-primary mb-3">Wish Lists</h1>
          <p className="text-slate-600 mb-6">
            Sign in to save gifts to your wish list and view them on this device later.
          </p>
          <Link
            href={wishlistEntryHref(false)}
            className="inline-flex items-center justify-center rounded-lg bg-nav px-5 py-2.5 text-sm font-semibold text-white hover:bg-nav/90"
          >
            Log in to continue
          </Link>
          <p className="mt-4 text-sm text-slate-500">
            New here?{" "}
            <Link href="/account?redirect=%2Fwishlist" className="font-semibold text-nav hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="site-container py-16">
        <div className="max-w-3xl mx-auto text-center mb-12">
          <h1 className="text-3xl font-bold text-primary mb-3">Wish Lists</h1>
          <p className="text-slate-600 mb-6">Your saved gifts will appear here. Tap the heart on any product to save it.</p>
          <Link href="/gifts-to-usa" className="text-nav font-semibold hover:underline">
            Browse gift collection →
          </Link>
        </div>

        {suggestions.length > 0 && (
          <section>
            <h2 className="text-lg font-bold text-primary mb-4">You may also like</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 items-stretch">
              {suggestions.map((p) => (
                <HomeProductCard key={p.slug} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="site-container py-10">
      <h1 className="text-3xl font-bold text-primary mb-2">Wish Lists</h1>
      <p className="text-slate-600 mb-8">{items.length} saved {items.length === 1 ? "item" : "items"}</p>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {items.map((item) => {
          const discount = getDiscountPercent(item.price, item.compareAtPrice);
          return (
            <div
              key={item.slug}
              className="border border-slate-200 rounded-xl overflow-hidden bg-white hover:shadow-md transition-shadow relative flex flex-col"
            >
              <div className="relative aspect-square bg-slate-50">
                <button
                  type="button"
                  onClick={() => remove(item.slug)}
                  className="absolute top-2 right-2 z-20 p-1"
                  aria-label="Remove from wishlist"
                >
                  <svg className="w-6 h-6 text-accent drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                </button>
                <Link href={`/products/${item.slug}`} prefetch={false} className="block w-full h-full">
                  {item.image ? (
                    <OptimizedPhoto
                      src={item.image}
                      alt={item.name}
                      displayWidth={240}
                      width={240}
                      height={240}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400 text-sm">No image</div>
                  )}
                </Link>
              </div>
              <Link href={`/products/${item.slug}`} className="block p-3 flex-1">
                <p className="font-sans text-sm font-semibold leading-5 text-slate-900 line-clamp-2 min-h-[2.5rem] hover:text-nav">
                  {item.name}
                </p>
                <div className="mt-2 flex items-center gap-2 w-full">
                  <span className="text-nav font-bold">
                    {format(item.price, item.currency as DisplayCurrency)}
                  </span>
                  {item.compareAtPrice && item.compareAtPrice > item.price && (
                    <span className="text-xs text-slate-400 line-through">
                      {format(item.compareAtPrice, item.currency as DisplayCurrency)}
                    </span>
                  )}
                  {discount !== null && (
                    <span className="text-xs font-semibold text-green-600 ml-auto shrink-0">{discount}% OFF</span>
                  )}
                </div>
              </Link>
              <div className="px-3 pb-3">
                <AddToCartControl productSlug={item.slug} />
              </div>
            </div>
          );
        })}
      </div>

      {suggestions.length > 0 && (
        <section className="mt-12 pt-10 border-t border-slate-200">
          <h2 className="text-lg font-bold text-primary mb-4">You may also like</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 items-stretch">
            {suggestions.map((p) => (
              <HomeProductCard key={p.slug} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

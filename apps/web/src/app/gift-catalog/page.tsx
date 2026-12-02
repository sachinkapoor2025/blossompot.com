import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { OverseasGiftGrid } from "@/components/OverseasGiftGrid";
import { toUsaBreadcrumbLabel } from "@/lib/content/category-seo";
import { ListingPageSkeleton } from "@/components/route-skeletons";
import { loadProducts, toListingCardProducts } from "@/lib/product-loader";
import { getStorefrontDeliveryCountry } from "@/lib/storefront-country";
import { pageMetadata } from "@/lib/seo";
import { resolveDeliveryCountry, type Product } from "@blossompot/shared";

export const metadata: Metadata = pageMetadata({
  title: "Gift Catalog — Flowers, Cakes & Gifts Worldwide | BlossomPot",
  description:
    "Browse the BlossomPot gift catalog: fresh flowers, cakes, bouquets, and hampers with worldwide delivery. Shop international gifts online.",
  path: "/gift-catalog",
});

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default function GiftCatalogPage(props: {
  searchParams: Promise<{ country?: string }>;
}) {
  return (
    <Suspense fallback={<ListingPageSkeleton />}>
      <GiftCatalogContent {...props} />
    </Suspense>
  );
}

async function GiftCatalogContent({
  searchParams,
}: {
  searchParams: Promise<{ country?: string }>;
}) {
  const params = await searchParams;
  let products: Product[] = [];
  let catalogError = "";
  const deliveryCountry = await getStorefrontDeliveryCountry(params.country);
  const destinationName = resolveDeliveryCountry(deliveryCountry).countryName;

  try {
    products = await loadProducts({ country: deliveryCountry });
  } catch (err) {
    catalogError = err instanceof Error ? err.message : "Flower & Cake Combo is temporarily unavailable.";
  }

  return (
    <div className="site-container py-10">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Shop", href: "/products" },
          { label: toUsaBreadcrumbLabel("Flower & Cake Combos") },
        ]}
      />
      <h1 className="text-3xl font-bold text-primary mb-2">Send Flower & Cake Combos to USA</h1>
      <p className="text-sm text-slate-600 mb-8">
        {products.length
          ? `${products.length} flower & cake combos for ${destinationName}. Scroll for more.`
          : `Flower & cake combos for ${destinationName}.`}
      </p>
      {catalogError ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          {catalogError}
        </p>
      ) : (
        <OverseasGiftGrid products={toListingCardProducts(products)} />
      )}
    </div>
  );
}

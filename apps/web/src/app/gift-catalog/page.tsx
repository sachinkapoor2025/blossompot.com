import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { OverseasGiftGrid } from "@/components/OverseasGiftGrid";
import { toUsaBreadcrumbLabel } from "@/lib/content/category-seo";
import { ListingPageSkeleton } from "@/components/route-skeletons";
import { loadProducts } from "@/lib/product-loader";
import { getStorefrontDeliveryCountry } from "@/lib/storefront-country";
import { pageMetadata } from "@/lib/seo";
import { flowerCakeCombosPath } from "@/lib/site";
import {
  featuredGiftCombos,
  flowerCakeCombos,
  photographedFlowerCakeProducts,
  resolveDeliveryCountry,
  type Product,
} from "@blossompot/shared";
import type { StorefrontCombo } from "@/lib/combos-page";

export const metadata: Metadata = pageMetadata({
  title: "Flower & Cake Combos — One Flower with One Cake | BlossomPot",
  description:
    "Shop flower and cake combinations. Each combo pairs one flower or bouquet with one celebration cake for delivery.",
  path: flowerCakeCombosPath,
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
  let combos: StorefrontCombo[] = [];
  let photographed: Product[] = [];
  let catalogError = "";
  const deliveryCountry = await getStorefrontDeliveryCountry(params.country);
  const destinationName = resolveDeliveryCountry(deliveryCountry).countryName;

  try {
    const [flowers, bouquets, cakes, hampers] = await Promise.all([
      loadProducts({ category: "flowers", country: deliveryCountry }),
      loadProducts({ category: "flower-bouquets", country: deliveryCountry }),
      loadProducts({ category: "cakes", country: deliveryCountry }),
      loadProducts({ category: "gift-hampers", country: deliveryCountry }),
    ]);
    const catalog = [...flowers, ...bouquets, ...cakes, ...hampers];
    photographed = photographedFlowerCakeProducts(catalog);
    combos = [...featuredGiftCombos(catalog), ...flowerCakeCombos(catalog)];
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
        Flower and cake combinations for {destinationName}. Gifts that already include both use that combo photo.
        The other cards pair one flower with one cake, and the price is the sum of the two.
      </p>
      {catalogError ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          {catalogError}
        </p>
      ) : (
        <OverseasGiftGrid products={photographed} combos={combos} />
      )}
    </div>
  );
}

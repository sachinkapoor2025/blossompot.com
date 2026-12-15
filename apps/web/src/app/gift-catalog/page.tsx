import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { OverseasGiftGrid } from "@/components/OverseasGiftGrid";
import { toUsaBreadcrumbLabel } from "@/lib/content/category-seo";
import { ListingPageSkeleton } from "@/components/route-skeletons";
import { getBundledCatalogProducts } from "@/lib/catalog-fallback";
import { loadStorefrontCatalog } from "@/lib/product-loader";
import { getStorefrontDeliveryCountry } from "@/lib/storefront-country";
import { pageMetadata } from "@/lib/seo";
import { flowerCakeCombosPath } from "@/lib/site";
import { TF_FLOWER_CAKE_COMBO_SLUGS } from "@/lib/tf-flower-cake-combos";
import {
  photographedFlowerCakeProducts,
  resolveDeliveryCountry,
  type Product,
} from "@blossompot/shared";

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
  const deliveryCountry = await getStorefrontDeliveryCountry(params.country);
  const destinationName = resolveDeliveryCountry(deliveryCountry).countryName;
  const bundledList = getBundledCatalogProducts().filter((product) => product.published !== false);
  const photographedSlugs = photographedFlowerCakeProducts(bundledList).map((product) => product.slug);
  const comboSlugs = [...new Set([...TF_FLOWER_CAKE_COMBO_SLUGS, ...photographedSlugs])];
  const loaded = await loadStorefrontCatalog({ slugs: comboSlugs });
  const live = new Map((loaded.ok ? loaded.products : []).map((product) => [product.slug, product]));
  const bundled = new Map(bundledList.map((product) => [product.slug, product]));
  const products: Product[] = [];
  const seen = new Set<string>();
  for (const slug of comboSlugs) {
    const product = live.get(slug) ?? bundled.get(slug);
    if (!product || product.published === false || seen.has(product.slug)) continue;
    seen.add(product.slug);
    products.push(product);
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
        Flower and cake combinations for {destinationName}. Each gift pairs one bouquet with one cake.
      </p>
      {products.length > 0 ? (
        <OverseasGiftGrid products={products} combos={[]} />
      ) : (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Flower & Cake Combo is temporarily unavailable.
        </p>
      )}
    </div>
  );
}

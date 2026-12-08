import type { Metadata } from "next";
import { cache, Suspense } from "react";
import { redirectInvalidUrlToHome } from "@/lib/redirect-invalid-url";
import { ProductPageSkeleton } from "@/components/route-skeletons";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { ProductDetailClient } from "./ProductDetailClient";
import { breadcrumbJsonLd, faqJsonLd, productJsonLd, productPageMetadata } from "@/lib/seo";
import { productFaqsForCategory } from "@/lib/content/product-faqs";
import { resolveImageUrl } from "@/lib/images";
import { loadProductForCountry, loadProducts, getStaticProductSlugs } from "@/lib/product-loader";
import { categoryHref } from "@/lib/category-urls";
import { categoryBreadcrumbLabel } from "@/lib/content/category-seo";
import {
  productAvailabilityNotice,
  productPageShowsDetail,
  UNAVAILABLE_PAGE_ALLOWS_PURCHASE,
} from "@/lib/product-availability-copy";
import { getStorefrontDeliveryCountry, peekStorefrontCountryHint } from "@/lib/storefront-country";
import { deliveryDestinationName } from "@/lib/location-seo-urls";
import {
  isProductSearchIndexable,
  isProductStorefrontVisible,
  productVisibleForDeliveryCountry,
  resolveDeliveryCountry,
} from "@blossompot/shared";
import Link from "next/link";
import { HomeProductList } from "@/components/HomeProductList";
import { RelatedProducts } from "@/components/RelatedProducts";
import { exploreMoreLinksForProduct } from "@/lib/explore-more-links";
import { flowerGuideForProduct } from "@/lib/content/flower-guide/products";
import { looksLikeHtml } from "@/lib/html-text";
import { sanitizeProductHtml } from "@/lib/sanitize-product-html";
import { linkPageNamesInHtml } from "@/lib/inline-links";

interface Props {
  params: Promise<{ slug: string }>;
}

/**
 * Render each product when it is requested. An empty `generateStaticParams` list keeps
 * the Amplify build from prerendering the live catalog (that pass stalls on the API and
 * the builder is killed). `force-dynamic` matches the other slug routes so Amplify
 * serves the page. Catalog reads still go through the product-loader fetch cache.
 */
export const dynamic = "force-dynamic";
export const revalidate = 0;

export function generateStaticParams() {
  return getStaticProductSlugs().map((slug) => ({ slug }));
}

/** One product read for metadata and the page. The result stays on this request. */
const loadProductForHint = cache(async function loadProductForHint(slug: string) {
  const hint = await peekStorefrontCountryHint();
  const early = loadProductForCountry(slug, hint);
  const country = await getStorefrontDeliveryCountry();
  if (!country) return { country, loaded: null as Awaited<ReturnType<typeof loadProductForCountry>> };
  const loaded = country === hint ? await early : await loadProductForCountry(slug, country);
  return { country, loaded };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { loaded, country } = await loadProductForHint(slug);
  const p =
    loaded &&
    productPageShowsDetail({
      deliverable: loaded.deliverable,
      reason: loaded.reason,
      visibleForCountry: productVisibleForDeliveryCountry(loaded.product, country),
    })
      ? loaded.product
      : null;
  if (!p) return { title: "Product", robots: { index: false, follow: false } };
  if (!isProductSearchIndexable(p)) {
    return { title: p.name, robots: { index: false, follow: false } };
  }

  return productPageMetadata({
    title: p.seoTitle ?? p.name,
    seoDescription: p.seoDescription,
    description: p.description,
    path: `/products/${slug}`,
    price: p.price,
    currency: p.currency,
    ogImage: resolveImageUrl(p.images?.[0]),
  });
}

export default async function ProductPage(props: Props) {
  const { slug } = await props.params;
  const hinted = await loadProductForHint(slug);
  // Hidden and missing products are not storefront pages. A product that loaded
  // and is visible, including one that cannot be delivered to the current ZIP,
  // stays on this URL.
  if (hinted.country && (!hinted.loaded || !isProductStorefrontVisible(hinted.loaded.product))) {
    redirectInvalidUrlToHome();
  }
  return (
    <Suspense fallback={<ProductPageSkeleton />}>
      <ProductPageContent {...props} />
    </Suspense>
  );
}

async function ProductPageContent({ params }: Props) {
  const { slug } = await params;
  const hinted = await loadProductForHint(slug);
  const countryIso = hinted.country;
  if (!countryIso) {
    return (
      <div className="site-container py-10">
        <h1 className="text-2xl font-bold text-primary mb-3">Delivery is not available right now</h1>
        <p className="text-slate-600 max-w-2xl">No countries are enabled for shopping.</p>
      </div>
    );
  }
  const loaded = hinted.loaded;
  if (!loaded) redirectInvalidUrlToHome();
  const product = loaded.product;
  if (!isProductStorefrontVisible(product)) redirectInvalidUrlToHome();

  const visibleForCountry = productVisibleForDeliveryCountry(product, countryIso);
  if (
    !productPageShowsDetail({
      deliverable: loaded.deliverable,
      reason: loaded.reason,
      visibleForCountry,
    })
  ) {
    const countryName = resolveDeliveryCountry(countryIso).countryName;
    const notice = productAvailabilityNotice({
      productName: product.name,
      countryName,
      reason: loaded.reason,
      visibleForCountry,
    });
    const available = await loadProducts({ country: countryIso });
    return (
      <div className="site-container py-10">
        <h1 className="text-2xl font-bold text-primary mb-3">{notice.heading}</h1>
        <p className="text-slate-600 mb-6 max-w-2xl">{notice.body}</p>
        <Link href="/gift-catalog" className="btn-nav bg-primary inline-flex mb-10">
          Shop gifts for {countryName}
        </Link>
        {available.length > 0 ? (
          <HomeProductList
            products={available}
            limit={10}
            showPurchaseControls={UNAVAILABLE_PAGE_ALLOWS_PURCHASE}
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 list-none p-0 m-0"
          />
        ) : null}
      </div>
    );
  }

  const faqs = productFaqsForCategory(product.categorySlug, deliveryDestinationName(countryIso));

  const matchedGuide = flowerGuideForProduct(product);
  const flowerGuide = matchedGuide
    ? { name: matchedGuide.name, slug: matchedGuide.slug, glance: matchedGuide.glance }
    : null;
  const exploreLinks = exploreMoreLinksForProduct(product.slug, product.categorySlug, product.occasion);
  const descriptionHtml = looksLikeHtml(product.description)
    ? linkPageNamesInHtml(sanitizeProductHtml(product.description), `/products/${product.slug}`)
    : null;

  const categoryLabel = categoryBreadcrumbLabel(product.categorySlug);
  const crumbs = [
    { label: "Home", href: "/" },
    { label: "Shop", href: "/products" },
    { label: categoryLabel, href: categoryHref(product.categorySlug) },
    { label: product.name },
  ];

  return (
    <>
      <JsonLd
        data={[
          productJsonLd(product),
          breadcrumbJsonLd(crumbs.map((c) => ({ name: c.label, path: c.href ?? `/products/${slug}` }))),
          faqJsonLd(faqs),
        ]}
      />
      <div className="site-container pt-6">
        <Breadcrumbs items={crumbs} />
      </div>
      <ProductDetailClient
        product={product}
        relatedProducts={
          <RelatedProducts categorySlug={product.categorySlug} excludeSlug={product.slug} />
        }
        deliveryCountryIso={countryIso}
        purchaseAllowed={loaded.deliverable}
        flowerGuide={flowerGuide}
        exploreLinks={exploreLinks}
        descriptionHtml={descriptionHtml}
      />
    </>
  );
}

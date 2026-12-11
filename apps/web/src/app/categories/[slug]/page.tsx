import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirectInvalidUrlToHome } from "@/lib/redirect-invalid-url";
import { api } from "@/lib/api";
import { ProductGrid } from "@/components/ProductGrid";
import type { ProductSort } from "@/components/ProductSortBar";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CategoryContentSection } from "@/components/CategoryContentSection";
import { CountrySeoArticle } from "@/components/CountrySeoArticle";
import { JsonLd } from "@/components/JsonLd";
import { getCategoryContent } from "@/lib/content/category-content";
import { toUsaBreadcrumbLabel } from "@/lib/content/category-seo";
import { resolveCategoryPageSeo } from "@/lib/content/category-country-seo";
import { getCategoryRichContent } from "@/lib/content/category-rich-content";
import { categoryHref } from "@/lib/category-urls";
import {
  countryDisplayName,
  giftsCatalogLocationHref,
  parseLocationShopPath,
} from "@/lib/location-seo-urls";
import { requestSeoPath } from "@/lib/request-seo-path";
import { ListingPageSkeleton } from "@/components/route-skeletons";
import { loadCategoryPageProducts, toListingCardProducts } from "@/lib/product-loader";
import { CatalogLoadError } from "@/components/CatalogLoadError";
import { getStorefrontDeliveryCountry, peekStorefrontCountryHint } from "@/lib/storefront-country";
import { notFoundIfShoppingCountryDisabled } from "@/lib/shopping-country-gate";
import { categoryOrder } from "@/lib/site";
import { breadcrumbJsonLd, faqJsonLd, itemListJsonLd, pageMetadata } from "@/lib/seo";
import {
  dedupeStorefrontProducts,
  FLOWER_COMBO_CATEGORIES,
  GBO_CATEGORY_SLUG,
  type Category,
  type Product,
} from "@blossompot/shared";
import { productAllowedInCategory } from "@/lib/catalog-placement";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sort?: string; country?: string }>;
}

const SORT_VALUES: ProductSort[] = ["featured", "price-asc", "price-desc", "name-asc", "name-desc"];

function resolveSort(raw?: string): ProductSort {
  return SORT_VALUES.includes(raw as ProductSort) ? (raw as ProductSort) : "featured";
}

function isKnownCategorySlug(slug: string): boolean {
  return (
    (categoryOrder as readonly string[]).includes(slug) ||
    slug === "rakhi-hampers" ||
    slug === GBO_CATEGORY_SLUG
  );
}

/** Match PDP: always use live product prices (no stale ISR listing HTML). */
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!isKnownCategorySlug(slug)) redirectInvalidUrlToHome();
  const path = await requestSeoPath(categoryHref(slug));
  await notFoundIfShoppingCountryDisabled(path);
  const seo = resolveCategoryPageSeo(slug, path);
  return pageMetadata({
    title: seo.title,
    description: seo.description,
    path,
    absoluteTitle: true,
  });
}

export default async function CategoryPage(props: Props) {
  const { slug } = await props.params;
  if (!isKnownCategorySlug(slug)) redirectInvalidUrlToHome();
  const path = await requestSeoPath(categoryHref(slug));
  await notFoundIfShoppingCountryDisabled(path);
  return (
    <Suspense fallback={<ListingPageSkeleton />}>
      <CategoryPageContent {...props} />
    </Suspense>
  );
}

async function CategoryPageContent({ params, searchParams }: Props) {
  const { slug } = await params;
  const query = await searchParams;
  const sort = resolveSort(query.sort);
  const seoPath = await requestSeoPath(categoryHref(slug));
  if (!isKnownCategorySlug(slug)) redirectInvalidUrlToHome();
  const hintedCountry = await peekStorefrontCountryHint(query.country);
  const earlyProducts = loadCategoryPageProducts(slug, hintedCountry);
  const [deliveryCountry, categoryData] = await Promise.all([
    notFoundIfShoppingCountryDisabled(seoPath).then(() => getStorefrontDeliveryCountry(query.country)),
    api<{ category?: Category }>(`/categories/${slug}`, { revalidate: 45 }).catch(() => null),
  ]);
  const category = categoryData?.category ?? null;

  const name = category?.name ?? slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const headingName: Record<string, string> = {
    flowers: "Flowers",
    "flower-bouquets": "Flower Bouquets",
    cakes: "Cakes",
    "gift-hampers": "Gift Hampers",
    "birthday-gifts": "Birthday Gifts",
    "anniversary-gifts": "Anniversary Gifts",
    christmas: "Christmas",
    "new-year": "New Year",
    "valentines-day-gifts": "Valentine's Day Gifts",
  };
  const seoCategoryName = headingName[slug] ?? name;
  const located = parseLocationShopPath(seoPath);
  const pageSeo = resolveCategoryPageSeo(slug, seoPath);
  const deliveryCountryName = countryDisplayName(deliveryCountry);
  const h1 = pageSeo.h1;
  const baseDescription =
    category?.description?.trim() ||
    `Browse the ${name} collection on BlossomPot. Choose a product and check delivery availability for the recipient’s address at checkout.`;
  const extra = getCategoryContent(slug);
  const rich = getCategoryRichContent(slug);
  const shopHref = located ? giftsCatalogLocationHref(deliveryCountry) : "/products";

  const crumbs = [
    { label: "Home", href: "/" },
    { label: "Shop", href: shopHref },
    { label: toUsaBreadcrumbLabel(name) },
  ];

  return (
    <>
    <div className="site-container py-10">
      <JsonLd
        data={[
          breadcrumbJsonLd(crumbs.map((c) => ({ name: c.label, path: c.href ?? categoryHref(slug) }))),
          ...(pageSeo.article ? [faqJsonLd(pageSeo.article.faqs)] : rich ? [faqJsonLd(rich.faqs)] : []),
        ]}
      />
      <Breadcrumbs items={crumbs} />
      <h1 className="text-3xl font-bold text-primary mb-8">{h1}</h1>

      <Suspense fallback={null}>
        <CategoryProductListing
          slug={slug}
          deliveryCountry={deliveryCountry}
          deliveryCountryName={deliveryCountryName}
          sort={sort}
          listName={name}
          shopHref={shopHref}
          earlyProducts={deliveryCountry === hintedCountry ? earlyProducts : undefined}
        />
      </Suspense>

      {pageSeo.article ? null : rich ? (
        <CategoryContentSection
          content={rich}
          categoryName={seoCategoryName}
          deliveryCountryIso={deliveryCountry}
        />
      ) : (
        <>
          <section className="mt-12 pt-10 border-t border-slate-200">
            <div className="grid lg:grid-cols-2 gap-x-12 gap-y-6 text-slate-700 leading-relaxed">
              <div className="space-y-4">
                {baseDescription.split(/(?<=\.)\s+/).map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
                {extra?.extraParagraphs.map((para, i) => (
                  <p key={`extra-${i}`}>{para}</p>
                ))}
              </div>
              {extra?.sections && extra.sections.length > 0 && (
                <div className="space-y-6">
                  {extra.sections.map((section) => (
                    <div key={section.heading}>
                      <h2 className="text-lg font-bold text-primary mb-3">{section.heading}</h2>
                      <ul className="space-y-2 text-sm">
                        {section.paragraphs.map((item, i) => (
                          <li key={i} className="flex gap-2">
                            <span className="text-nav mt-1 shrink-0">•</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="mt-10 p-6 bg-slate-50 rounded-xl">
            <h2 className="font-semibold text-primary mb-3">How to order {seoCategoryName} from BlossomPot</h2>
            <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-2 text-sm text-slate-600">
              <li className="flex gap-2">
                <span className="text-nav shrink-0">✓</span>
                Choose a product from this collection
              </li>
              <li className="flex gap-2">
                <span className="text-nav shrink-0">✓</span>
                Enter the recipient’s address at checkout
              </li>
              <li className="flex gap-2">
                <span className="text-nav shrink-0">✓</span>
                Review the dates and charges shown for that order
              </li>
              <li className="flex gap-2">
                <span className="text-nav shrink-0">✓</span>
                Add a message when the product allows it
              </li>
            </ul>
          </section>
        </>
      )}
    </div>
    {pageSeo.article ? (
      <CountrySeoArticle
        article={pageSeo.article}
        omitHeading
        headingClassName="text-3xl font-bold text-primary mb-4"
        currentPath={seoPath}
      />
    ) : null}
    </>
  );
}

async function CategoryProductListing({
  slug,
  deliveryCountry,
  deliveryCountryName,
  sort,
  listName,
  shopHref,
  earlyProducts,
}: {
  slug: string;
  deliveryCountry: string;
  deliveryCountryName: string;
  sort: ProductSort;
  listName: string;
  shopHref: string;
  earlyProducts?: ReturnType<typeof loadCategoryPageProducts>;
}) {
  // The combo catalog treats bouquets as flowers. The Flowers page shows both
  // so the same gifts that appear in a flower-and-cake combo are listed here.
  const extraSources = slug === "flowers" ? FLOWER_COMBO_CATEGORIES.filter((source) => source !== slug) : [];
  const extraPromise = Promise.all(
    extraSources.map((source) => loadCategoryPageProducts(source, deliveryCountry))
  );
  const categoryLoad = await (earlyProducts ?? loadCategoryPageProducts(slug, deliveryCountry));
  const extraLoads = await extraPromise;
  const sources: Product[] = [
    ...(categoryLoad.state === "products" ? categoryLoad.products : []),
    ...extraLoads.flatMap((load) => (load.state === "products" ? load.products : [])),
  ];
  const products = dedupeStorefrontProducts(
    sources.filter((product) => productAllowedInCategory(slug, product))
  );
  const catalogFailed =
    categoryLoad.state === "error" && extraLoads.every((load) => load.state === "error");

  return (
    <>
      <JsonLd
        data={itemListJsonLd(
          `${listName} — BlossomPot`,
          products.map((product) => ({ name: product.name, path: `/products/${product.slug}` }))
        )}
      />
      {catalogFailed ? (
        <CatalogLoadError />
      ) : products.length > 0 ? (
        <ProductGrid products={toListingCardProducts(products)} sort={sort} layout={slug === "flowers" || slug === "cakes" ? "combo" : "standard"} />
      ) : (
        <p className="text-slate-500">
          No gifts in this collection for {deliveryCountryName} yet.{" "}
          <Link href={shopHref} className="text-nav hover:underline">
            Browse all gifts
          </Link>
        </p>
      )}
    </>
  );
}

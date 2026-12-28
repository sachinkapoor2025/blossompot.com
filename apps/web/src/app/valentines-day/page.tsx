import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { usaScheduledDeliveryPolicyCopy, type Product } from "@blossompot/shared";
import { HomeProductList } from "@/components/HomeProductList";
import { ValentineCountdown } from "@/components/ValentineCountdown";
import { pageMetadata } from "@/lib/seo";
import { loadProducts } from "@/lib/product-loader";
import { getStorefrontDeliveryCountry } from "@/lib/storefront-country";
import {
  VALENTINE_DEADLINE_CONFIRMED,
  VALENTINE_GIFT_FINDER,
  VALENTINE_LAST_ORDER_DATE,
} from "@/lib/valentine-campaign";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = pageMetadata({
  title: "Valentine's Day Gifts to USA | BlossomPot",
  description:
    "Send Valentine's Day flowers, rose bouquets, cakes, chocolates, and gift hampers for delivery in the USA.",
  path: "/valentines-day",
});

function hasImage(product: Product): boolean {
  return Boolean(product.images?.some((src) => src.trim()));
}

function textOf(product: Product): string {
  return `${product.name} ${product.description ?? ""} ${product.categorySlug} ${(product.tags ?? []).join(" ")}`;
}

function take(products: Product[], match: RegExp, limit: number, used: Set<string>): Product[] {
  const picked: Product[] = [];
  for (const product of products) {
    if (picked.length >= limit) break;
    if (used.has(product.slug) || !hasImage(product) || !match.test(textOf(product))) continue;
    used.add(product.slug);
    picked.push(product);
  }
  return picked;
}

const faqs = [
  {
    q: "When will my flowers arrive?",
    a: usaScheduledDeliveryPolicyCopy(),
  },
  {
    q: "What is the last date to order?",
    a: VALENTINE_DEADLINE_CONFIRMED && VALENTINE_LAST_ORDER_DATE
      ? `The last order date for Valentine's delivery is ${VALENTINE_LAST_ORDER_DATE}.`
      : "The last order date will be published after the delivery partner confirms it. Valentine's Day is Sunday, 14 February 2027.",
  },
  {
    q: "Is Sunday delivery available?",
    a: "No. Saturday and Sunday are closed for delivery. Same-day delivery is not available.",
  },
  {
    q: "What happens if flowers arrive damaged?",
    a: "Contact BlossomPot within 48 hours of delivery with your order number and photos. Qualifying damaged, wilted, or incorrect items can be replaced or refunded. See the returns and replacement policy.",
  },
  {
    q: "Can I send gifts from India to the USA?",
    a: "Yes. You can order from outside the United States. The recipient address must be in the United States.",
  },
  {
    q: "What are the delivery charges?",
    a: usaScheduledDeliveryPolicyCopy(),
  },
];

export default async function ValentinesDayPage() {
  const country = await getStorefrontDeliveryCountry();
  let catalog: Product[] = [];
  try {
    catalog = (await loadProducts({ country })).filter(
      (product) => product.published !== false && product.inventory > 0 && hasImage(product)
    );
  } catch {
    catalog = [];
  }

  const used = new Set<string>();
  const roses = take(catalog, /rose/i, 4, used);
  const roseChocolate = catalog
    .filter((product) => hasImage(product) && /chocolate/i.test(textOf(product)) && /rose|flower|bouquet/i.test(textOf(product)))
    .slice(0, 4);
  const roseCake = catalog
    .filter((product) => hasImage(product) && /cake/i.test(textOf(product)) && /rose|flower|bouquet/i.test(textOf(product)))
    .slice(0, 4);
  const luxury = take(catalog, /luxury|premium|deluxe/i, 4, used);
  const budget = catalog.filter((product) => product.price > 0 && product.price < 60).slice(0, 4);
  const hampers = take(catalog, /hamper|basket/i, 4, used);
  const featured = [...roses, ...roseChocolate, ...roseCake, ...luxury, ...budget, ...hampers]
    .filter((product, index, list) => list.findIndex((item) => item.slug === product.slug) === index)
    .slice(0, 12);

  const sections = [
    { title: "Red rose bouquets", products: roses },
    { title: "Rose and chocolate", products: roseChocolate },
    { title: "Rose and cake", products: roseCake },
    { title: "Luxury bouquets", products: luxury },
    { title: "Gifts under $60", products: budget },
    { title: "Valentine's gift hampers", products: hampers },
  ];

  return (
    <div>
      <section className="relative min-h-[16rem] bg-[#f8e8ee] sm:min-h-[22rem]">
        <Image
          src="/banners/home-banner-valentines-day.jpg"
          alt="Valentine's Day flowers, cakes, and gifts for USA delivery"
          fill
          priority
          className="object-contain"
          sizes="100vw"
        />
      </section>

      <div className="site-container space-y-10 py-10">
        <div className="max-w-3xl">
          <h1 className="text-3xl font-bold text-primary">Valentine&apos;s Day gifts to the USA</h1>
          <p className="mt-3 text-slate-700">
            Choose from flowers, cakes, chocolates, and hampers already in the BlossomPot catalog.
            Delivery follows the open weekday you select at checkout.
          </p>
        </div>

        <ValentineCountdown />

        <section className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-700">
          <h2 className="text-lg font-bold text-primary">Valentine&apos;s delivery</h2>
          <p className="mt-2">{usaScheduledDeliveryPolicyCopy()}</p>
          <p className="mt-2">
            {VALENTINE_DEADLINE_CONFIRMED && VALENTINE_LAST_ORDER_DATE
              ? `Last order date: ${VALENTINE_LAST_ORDER_DATE}.`
              : "The last order date is not published yet. It will be added after the delivery partner confirms it."}
          </p>
        </section>

        <section>
          <h2 className="mb-4 text-2xl font-bold text-primary">Shop by recipient</h2>
          <div className="flex flex-wrap gap-2">
            {VALENTINE_GIFT_FINDER.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="rounded-full border border-primary/20 bg-white px-4 py-2 text-sm font-semibold text-primary hover:bg-[#f8e8ee]"
              >
                {item.label}
              </a>
            ))}
          </div>
        </section>

        {featured.length > 0 ? (
          <section>
            <h2 className="mb-4 text-2xl font-bold text-primary">Valentine&apos;s picks</h2>
            <HomeProductList products={featured} limit={12} />
          </section>
        ) : (
          <p className="text-sm text-slate-600">Valentine&apos;s products will appear here when the catalog is available.</p>
        )}

        {sections.map((section) =>
          section.products.length > 0 ? (
            <section key={section.title}>
              <h2 className="mb-4 text-2xl font-bold text-primary">{section.title}</h2>
              <HomeProductList products={section.products} limit={4} />
            </section>
          ) : null
        )}

        {VALENTINE_GIFT_FINDER.map((item) => {
          const products = catalog.filter((product) => item.match.test(textOf(product))).slice(0, 4);
          if (products.length === 0) return null;
          return (
            <section key={item.id} id={item.id}>
              <h2 className="mb-4 text-2xl font-bold text-primary">{item.label}</h2>
              <HomeProductList products={products} limit={4} />
            </section>
          );
        })}

        <section>
          <h2 className="mb-4 text-2xl font-bold text-primary">Valentine&apos;s Day FAQ</h2>
          <div className="space-y-4">
            {faqs.map((faq) => (
              <div key={faq.q} className="rounded-xl border border-slate-200 px-4 py-3">
                <h3 className="font-semibold text-slate-900">{faq.q}</h3>
                <p className="mt-1 text-sm text-slate-700">{faq.a}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm">
            <Link href="/returns" className="font-semibold text-nav hover:underline">
              Returns and replacement policy
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}

import { normalizedFulfillmentVendorSlug } from "./serviceability";
import { slugify } from "./slug";

/** Storefront categories that count as the flower half of a combo. */
export const FLOWER_COMBO_CATEGORIES = ["flowers", "flower-bouquets"] as const;

/** Storefront category that counts as the cake half of a combo. */
export const CAKE_COMBO_CATEGORY = "cakes";

const FLOWER_CATEGORIES = new Set<string>(FLOWER_COMBO_CATEGORIES);

/** A cake already pictured with flowers is its own gift, not a combo half. */
const FLOWER_IN_NAME =
  /\b(bouquets?|flowers?|blossoms?|blooms?|roses?|lilies|lily|tulips?|orchids?|daisies|daisy|carnations?|sunflowers?)\b/i;

/** A flower already pictured with a cake is its own gift, not a combo half. */
const CAKE_IN_NAME = /\b(cupcakes?|cheesecakes?|cakes?|pastries|pastry)\b/i;

/** Festival sweets are not part of the UsaRakhi combo grid. */
const FESTIVAL_GIFT = /\b(diwali|holi|diyas?|rangoli|kaju|soan|papdi)\b/i;

/** Wine-and-roses bundles stay off the flower half of the combo grid. */
const WINE_BUNDLE = /\b(champagne|chardonnay|cabernet)\b/i;

/**
 * The three cards UsaRakhi shows after the photographed gifts.
 * Prices and photos come from these catalog products.
 */
const SHOWCASE_COMBOS = [
  {
    slug: "flower-and-cake-combo",
    name: "Flower & Cake Gift Combo",
    parts: ["50-red-roses", "anniversary-triple-chocolate-enrobed-brownie-cake"],
  },
  {
    slug: "cake-and-hamper-combo",
    name: "Cake & Hamper Gift Combo",
    parts: [
      "anniversary-triple-chocolate-enrobed-brownie-cake",
      "pop-fizz-sparkling-rose-wine-and-women-fragrance-gift-hamper",
    ],
  },
  {
    slug: "flower-and-hamper-combo",
    name: "Flower & Hamper Gift Combo",
    parts: ["50-red-roses", "pop-fizz-sparkling-rose-wine-and-women-fragrance-gift-hamper"],
  },
] as const;

export type FlowerCakeComboProduct = {
  slug: string;
  name: string;
  price: number;
  compareAtPrice?: number;
  currency?: "USD" | "INR";
  categorySlug: string;
  images?: readonly string[] | null;
  inventory?: number;
  published?: boolean;
  vendorSlug?: string | null;
  listingVendorSlug?: string | null;
  listingDisplayOrder?: number;
  internationalDelivery?: boolean | null;
  sku?: string | null;
  tags?: readonly string[] | null;
};

export type FlowerCakeComboComponent = {
  slug: string;
  name: string;
  price: number;
  image: string | null;
  inventory: number;
};

/** One flower (or bouquet) plus one cake, priced as the sum of both. */
export type FlowerCakeCombo = {
  slug: string;
  name: string;
  description: string;
  price: number;
  compareAtPrice?: number;
  currency: "USD" | "INR";
  components: [FlowerCakeComboComponent, FlowerCakeComboComponent];
  sortOrder: number;
};

/**
 * Pair each flower or bouquet with a cake from the same vendor.
 * Every eligible flower and every eligible cake appears at least once.
 * The shorter side repeats so the longer side is fully covered.
 */
export function flowerCakeCombos(products: readonly FlowerCakeComboProduct[]): FlowerCakeCombo[] {
  const unique = new Map<string, FlowerCakeComboProduct>();
  for (const product of products) {
    const slug = product.slug.trim();
    if (!slug || unique.has(slug) || product.published === false) continue;
    if (!Number.isFinite(product.price) || product.price <= 0) continue;
    unique.set(slug, product);
  }

  const groups = new Map<
    string,
    {
      order: number;
      vendor: string;
      currency: "USD" | "INR";
      flowers: FlowerCakeComboProduct[];
      cakes: FlowerCakeComboProduct[];
    }
  >();

  for (const product of unique.values()) {
    if (FESTIVAL_GIFT.test(product.name ?? "")) continue;
    const role = comboRole(product);
    if (!role) continue;
    if (role === "flowers" && WINE_BUNDLE.test(product.name ?? "")) continue;
    const vendor = normalizedFulfillmentVendorSlug(product) || "blossompot";
    const currency = product.currency === "INR" ? "INR" : "USD";
    const key = `${vendor}\0${currency}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        order: product.listingDisplayOrder ?? Number.MAX_SAFE_INTEGER,
        vendor,
        currency,
        flowers: [],
        cakes: [],
      };
      groups.set(key, group);
    } else if (
      product.listingDisplayOrder != null &&
      product.listingDisplayOrder < group.order
    ) {
      group.order = product.listingDisplayOrder;
    }
    group[role].push(product);
  }

  const ordered = [...groups.values()].sort(
    (a, b) =>
      vendorRank(a.vendor) - vendorRank(b.vendor) ||
      a.order - b.order ||
      a.vendor.localeCompare(b.vendor) ||
      a.currency.localeCompare(b.currency)
  );
  const usedSlugs = new Set<string>();
  const combos: FlowerCakeCombo[] = [];

  for (const group of ordered) {
    const flowers = [...group.flowers].sort((a, b) => a.slug.localeCompare(b.slug));
    const cakes = [...group.cakes].sort((a, b) => a.slug.localeCompare(b.slug));
    if (flowers.length === 0 || cakes.length === 0) continue;
    const count = Math.max(flowers.length, cakes.length);
    for (let index = 0; index < count; index += 1) {
      const flower = flowers[index % flowers.length]!;
      const cake = cakes[index % cakes.length]!;
      combos.push(toCombo(flower, cake, group.currency, combos.length, usedSlugs));
    }
  }

  return combos;
}

/** Flower & cake, cake & hamper, and flower & hamper cards from the UsaRakhi combo page. */
export function featuredGiftCombos(products: readonly FlowerCakeComboProduct[]): FlowerCakeCombo[] {
  const bySlug = new Map<string, FlowerCakeComboProduct>();
  for (const product of products) {
    const slug = product.slug.trim();
    if (!slug || bySlug.has(slug) || product.published === false) continue;
    if (!Number.isFinite(product.price) || product.price <= 0) continue;
    bySlug.set(slug, product);
  }

  const combos: FlowerCakeCombo[] = [];
  for (const showcase of SHOWCASE_COMBOS) {
    const first = bySlug.get(showcase.parts[0]);
    const second = bySlug.get(showcase.parts[1]);
    if (!first || !second) continue;
    const currency = first.currency === "INR" || second.currency === "INR" ? "INR" : "USD";
    if ((first.currency === "INR") !== (second.currency === "INR") && first.currency && second.currency) continue;
    const price = sumMoney([first.price, second.price]);
    const compareAt = sumMoney([
      first.compareAtPrice ?? first.price,
      second.compareAtPrice ?? second.price,
    ]);
    combos.push({
      slug: showcase.slug,
      name: showcase.name,
      description: "",
      price,
      ...(compareAt > price ? { compareAtPrice: compareAt } : {}),
      currency,
      components: [componentView(first), componentView(second)],
      sortOrder: combos.length,
    });
  }
  return combos;
}

function vendorRank(vendor: string): number {
  if (vendor === "fnp") return 0;
  if (vendor === "blossompot") return 1;
  return 2;
}

/** Dedicated flower-and-cake SKUs (not a solo flower or cake listing). */
export const FLOWER_CAKE_COMBO_CATEGORY = "flower-cake-combos";

/** Solo category pages that must not list flower-and-cake combo gifts. */
export const FLOWER_CAKE_SOLO_CATEGORIES = ["flowers", "flower-bouquets", "cakes"] as const;

/** Catalog gifts that are already a flower and a cake in one photo, such as "Chocolate Cake And Red Roses". */
export function isPhotographedFlowerCakeCombo(product: FlowerCakeComboProduct): boolean {
  if (product.published === false) return false;
  if (!Number.isFinite(product.price) || product.price <= 0) return false;
  if (!firstImage(product.images)) return false;
  const name = product.name ?? "";
  return FLOWER_IN_NAME.test(name) && CAKE_IN_NAME.test(name);
}

/**
 * Ready-made flower-and-cake gifts: dedicated combo category or a photographed flower+cake SKU.
 * Flowers, bouquets, and cakes pages hide these; the combo catalog shows them.
 */
export function isFlowerCakeComboCatalogProduct(
  product: Pick<FlowerCakeComboProduct, "name" | "price" | "categorySlug"> &
    Partial<Pick<FlowerCakeComboProduct, "slug" | "images" | "published">>
): boolean {
  if (product.categorySlug.trim() === FLOWER_CAKE_COMBO_CATEGORY) return true;
  return isPhotographedFlowerCakeCombo({
    slug: product.slug?.trim() || "combo",
    name: product.name,
    price: product.price,
    categorySlug: product.categorySlug,
    images: product.images,
    published: product.published,
  });
}

/** Whether a storefront category page should keep this product off the grid. */
export function shouldHideFlowerCakeComboFromCategory(
  categorySlug: string,
  product: Pick<FlowerCakeComboProduct, "name" | "price" | "categorySlug"> &
    Partial<Pick<FlowerCakeComboProduct, "slug" | "images" | "published">>
): boolean {
  if (!(FLOWER_CAKE_SOLO_CATEGORIES as readonly string[]).includes(categorySlug)) return false;
  return isFlowerCakeComboCatalogProduct(product);
}

const PHOTOGRAPHED_COMBO_ORDER = [
  "chocolate-cake-and-red-roses",
  "mixed-flowers-bunch-and-chocolate-cake",
  "mixed-roses-bouquet-n-wine-with-chocolate-cake",
  "new-york-cheesecake-and-mixed-flowers",
  "ny-cheesecake-and-red-roses",
  "red-velvet-cake-with-roses-gift",
  "salted-caramel-cake-with-vibrant-roses-gift",
];

/** Ready-made flower-and-cake gifts, each with its own combined photo. */
export function photographedFlowerCakeProducts<T extends FlowerCakeComboProduct>(products: readonly T[]): T[] {
  const unique = new Map<string, T>();
  for (const product of products) {
    const slug = product.slug.trim();
    if (!slug || unique.has(slug) || !isPhotographedFlowerCakeCombo(product)) continue;
    unique.set(slug, product);
  }
  return [...unique.values()].sort((a, b) => {
    const aOrder = PHOTOGRAPHED_COMBO_ORDER.indexOf(a.slug.trim());
    const bOrder = PHOTOGRAPHED_COMBO_ORDER.indexOf(b.slug.trim());
    const aRank = aOrder === -1 ? PHOTOGRAPHED_COMBO_ORDER.length : aOrder;
    const bRank = bOrder === -1 ? PHOTOGRAPHED_COMBO_ORDER.length : bOrder;
    return aRank - bRank || a.name.localeCompare(b.name) || a.slug.localeCompare(b.slug);
  });
}

function comboRole(product: FlowerCakeComboProduct): "flowers" | "cakes" | null {
  const category = product.categorySlug.trim().toLowerCase();
  const name = product.name ?? "";
  if (FLOWER_CATEGORIES.has(category)) {
    return CAKE_IN_NAME.test(name) ? null : "flowers";
  }
  if (category === CAKE_COMBO_CATEGORY) {
    return FLOWER_IN_NAME.test(name) ? null : "cakes";
  }
  return null;
}

function toCombo(
  flower: FlowerCakeComboProduct,
  cake: FlowerCakeComboProduct,
  currency: "USD" | "INR",
  sortOrder: number,
  usedSlugs: Set<string>
): FlowerCakeCombo {
  const price = sumMoney([flower.price, cake.price]);
  const compareAt = sumMoney([
    flower.compareAtPrice ?? flower.price,
    cake.compareAtPrice ?? cake.price,
  ]);
  return {
    slug: uniqueComboSlug(flower.slug, cake.slug, usedSlugs),
    name: comboName(flower.name, cake.name),
    description: "",
    price,
    ...(compareAt > price ? { compareAtPrice: compareAt } : {}),
    currency,
    components: [componentView(flower), componentView(cake)],
    sortOrder,
  };
}

function componentView(product: FlowerCakeComboProduct): FlowerCakeComboComponent {
  return {
    slug: product.slug.trim(),
    name: product.name.trim() || product.slug.trim(),
    price: product.price,
    image: firstImage(product.images),
    inventory: product.inventory ?? 0,
  };
}

function firstImage(images: readonly string[] | null | undefined): string | null {
  const image = images?.map((url) => url.trim()).find((url) => url.length > 0);
  return image ?? null;
}

function sumMoney(values: number[]): number {
  return Math.round(values.reduce((sum, value) => sum + value, 0) * 100) / 100;
}

function comboName(flower: string, cake: string): string {
  const name = `${flower.trim() || "Flower"} and ${cake.trim() || "Cake"}`;
  return name.length <= 160 ? name : name.slice(0, 160).trimEnd() || "Flower and Cake";
}

function uniqueComboSlug(flower: string, cake: string, used: Set<string>): string {
  const base = slugify(`${flower}-${cake}`) || "flower-cake";
  let slug = fitComboSlug(base, 80);
  let n = 2;
  while (used.has(slug)) {
    const suffix = `-${n}`;
    slug = `${fitComboSlug(base, 80 - suffix.length)}${suffix}`;
    n += 1;
  }
  used.add(slug);
  return slug;
}

function fitComboSlug(value: string, max: number): string {
  const fitted = value.slice(0, Math.max(1, max)).replace(/-+$/g, "");
  return fitted || "flower-cake";
}

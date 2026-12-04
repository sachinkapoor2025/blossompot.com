/**
 * Display sizes for the Next.js image optimizer (`/_next/image`).
 * Widths are limited to Next's default `imageSizes` and `deviceSizes`.
 * The catalog URL is only the `url` parameter — no resize query is added to the CDN or upload path.
 * AVIF/WebP selection is the optimizer's Accept negotiation (`images.formats` in next.config).
 */
const OPTIMIZER_WIDTHS = [128, 256, 384, 640, 828, 1080, 1200] as const;

export type StorefrontImageWidth = (typeof OPTIMIZER_WIDTHS)[number];

export const STOREFRONT_IMAGE_QUALITY = 75;

export const LISTING_CARD_SIZES = "(max-width: 639px) 45vw, (max-width: 1024px) 30vw, 240px";
export const COMBO_HALF_SIZES = "(max-width: 639px) 22vw, 120px";
export const GALLERY_MAIN_SIZES = "(max-width: 768px) 92vw, 560px";
export const GALLERY_THUMB_SIZES = "72px";
export const BLOG_CARD_SIZES = "(max-width: 640px) 100vw, 50vw";
export const BLOG_HERO_SIZES = "(max-width: 1024px) 100vw, 960px";

/**
 * Hosts the storefront is allowed to send through the Next optimizer.
 * Any other remote URL is left unchanged so a new vendor host still displays.
 */
const OPTIMIZABLE_HOSTS = [
  "d2d01h4hac5hqs.cloudfront.net",
  "static-assets-prod.fnp.com",
  "images.unsplash.com",
  "plus.unsplash.com",
  "picsum.photos",
  "www.giftbasketsoverseas.com",
  "giftbasketsoverseas.com",
] as const;

const CARD_WIDTHS: StorefrontImageWidth[] = [384, 640];
const COMBO_HALF_WIDTHS: StorefrontImageWidth[] = [256, 384];
const GALLERY_WIDTHS: StorefrontImageWidth[] = [640, 828, 1080];
const THUMB_WIDTHS: StorefrontImageWidth[] = [128, 256];
const BLOG_CARD_WIDTHS: StorefrontImageWidth[] = [384, 640];
const BLOG_HERO_WIDTHS: StorefrontImageWidth[] = [640, 828, 1200];

export type StorefrontImageAttrs = {
  src: string;
  srcSet?: string;
  sizes?: string;
};

function configuredCdnHostname(): string | null {
  const raw = process.env.NEXT_PUBLIC_CDN_URL?.trim() || process.env.CDN_URL?.trim() || "";
  if (!raw) return null;
  try {
    return new URL(raw).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function hostAllowed(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if ((OPTIMIZABLE_HOSTS as readonly string[]).includes(host)) return true;
  const cdn = configuredCdnHostname();
  return Boolean(cdn && host === cdn);
}

function canOptimize(src: string): boolean {
  if (!src || src.startsWith("data:") || src.startsWith("blob:")) return false;
  const path = src.split("?")[0]?.split("#")[0]?.toLowerCase() ?? src;
  if (path.endsWith(".svg")) return false;
  if (src.startsWith("/")) return true;
  if (!src.startsWith("https://") && !src.startsWith("http://")) return false;
  try {
    return hostAllowed(new URL(src).hostname);
  } catch {
    return false;
  }
}

/** Remote hosts Next.js may resize. Same list `canOptimize` uses for remote URLs. */
export function imageRemotePatterns(): { protocol: "https"; hostname: string }[] {
  const patterns: { protocol: "https"; hostname: string }[] = OPTIMIZABLE_HOSTS.map((hostname) => ({
    protocol: "https",
    hostname,
  }));
  const cdn = configuredCdnHostname();
  if (cdn && !patterns.some((pattern) => pattern.hostname === cdn)) {
    patterns.push({ protocol: "https", hostname: cdn });
  }
  return patterns;
}

/** Optimizer URL for one width. Unsupported sources keep their original URL. */
export function optimizedImageUrl(src: string, width: StorefrontImageWidth): string {
  if (!canOptimize(src) || !OPTIMIZER_WIDTHS.includes(width)) return src;
  return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${STOREFRONT_IMAGE_QUALITY}`;
}

function sources(
  src: string,
  widths: readonly StorefrontImageWidth[],
  sizes: string,
  fallbackWidth: StorefrontImageWidth
): StorefrontImageAttrs {
  const optimized = widths.filter((width) => optimizedImageUrl(src, width) !== src);
  if (optimized.length === 0) return { src };
  const fallback = optimized.includes(fallbackWidth) ? fallbackWidth : optimized[0];
  return {
    src: optimizedImageUrl(src, fallback),
    srcSet: optimized.map((width) => `${optimizedImageUrl(src, width)} ${width}w`).join(", "),
    sizes,
  };
}

export function listingCardImage(src: string): StorefrontImageAttrs {
  return sources(src, CARD_WIDTHS, LISTING_CARD_SIZES, 384);
}

export function comboHalfImage(src: string): StorefrontImageAttrs {
  return sources(src, COMBO_HALF_WIDTHS, COMBO_HALF_SIZES, 256);
}

export function galleryMainImage(src: string): StorefrontImageAttrs {
  return sources(src, GALLERY_WIDTHS, GALLERY_MAIN_SIZES, 828);
}

export function galleryThumbImage(src: string): StorefrontImageAttrs {
  return sources(src, THUMB_WIDTHS, GALLERY_THUMB_SIZES, 128);
}

/** Small fixed frame (cart line, add-on, category tile). `sizes` matches the CSS box. */
export function framedImage(src: string, displayPx: number): StorefrontImageAttrs {
  const px = Math.max(1, Math.round(displayPx));
  if (px <= 80) return sources(src, [128], `${px}px`, 128);
  if (px <= 160) return sources(src, [128, 256], `${px}px`, 128);
  return sources(src, [256, 384], `${px}px`, 256);
}

export function blogCardImage(src: string): StorefrontImageAttrs {
  return sources(src, BLOG_CARD_WIDTHS, BLOG_CARD_SIZES, 384);
}

export function blogHeroImage(src: string): StorefrontImageAttrs {
  return sources(src, BLOG_HERO_WIDTHS, BLOG_HERO_SIZES, 828);
}

export function galleryZoomImage(src: string): string {
  return optimizedImageUrl(src, 1200);
}

/** Use after an optimizer response fails. Returns true when the element was pointed at the original. */
export function fallbackImageElement(img: HTMLImageElement): boolean {
  const original = img.dataset.original;
  if (!original || img.dataset.fellBack === "1") return false;
  if (!img.currentSrc.includes("/_next/image") && !img.src.includes("/_next/image")) return false;
  img.dataset.fellBack = "1";
  img.srcset = "";
  img.src = original;
  return true;
}

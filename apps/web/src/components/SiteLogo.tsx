import Image from "next/image";
import Link from "next/link";
import { site } from "@/lib/site";

/**
 * Brand logo = B emblem + “Blossompot” wordmark (transparent PNG).
 * Aspect ~863×615.
 */
const LOGO = {
  desktop: {
    width: 280,
    height: 200,
    className: "h-[6.25rem] w-auto max-w-[280px] object-contain object-left",
    sizes: "280px",
  },
  headerDesktop: {
    width: 240,
    height: 172,
    className: "h-[5.25rem] w-auto max-w-[240px] object-contain object-left",
    sizes: "240px",
  },
  mobile: {
    width: 210,
    height: 150,
    className: "h-[4.75rem] w-auto max-w-[210px] object-contain object-left",
    sizes: "210px",
  },
  headerMobile: {
    width: 140,
    height: 100,
    className: "h-11 w-auto max-w-[min(32vw,128px)] object-contain object-left",
    sizes: "128px",
  },
} as const;

type SiteLogoProps = {
  size?: keyof typeof LOGO;
  priority?: boolean;
  /** Used when `priority` is false. Eager keeps a visible logo from waiting on lazy loading. */
  loading?: "eager" | "lazy";
  className?: string;
};

/** Same logo rendering in header and footer — no blend modes. */
export function SiteLogo({ size = "desktop", priority = false, loading, className = "" }: SiteLogoProps) {
  const { width, height, className: sizeClass, sizes } = LOGO[size];
  return (
    <Image
      src={site.logoSrc}
      alt={site.name}
      width={width}
      height={height}
      className={`${sizeClass} ${className}`.trim()}
      priority={priority}
      quality={75}
      sizes={sizes}
      {...(!priority && loading ? { loading } : {})}
    />
  );
}

export function SiteLogoLink({
  size = "desktop",
  priority = false,
  loading,
  className = "",
  onClick,
}: SiteLogoProps & { onClick?: () => void }) {
  return (
    <Link href="/" className={`inline-block shrink-0 ${className}`.trim()} onClick={onClick}>
      <SiteLogo size={size} priority={priority} loading={loading} />
    </Link>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Soft announcement bar for BlossomPot storefront (hidden on admin). */
export function BlossomPotPromoBar() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin") || pathname.startsWith("/ses-email")) return null;

  return (
    <div className="bg-gradient-to-r from-primary via-[#9e2d55] to-nav text-white text-center text-xs sm:text-sm py-1.5 px-3">
      <Link href="/gifts-to-usa" className="hover:underline underline-offset-2">
        Send Flowers, Cakes & Gifts to the USA
      </Link>
    </div>
  );
}

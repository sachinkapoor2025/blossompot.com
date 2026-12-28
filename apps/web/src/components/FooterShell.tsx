"use client";

import { usePathname } from "next/navigation";
import { Footer } from "./Footer";

/** Hides storefront footer on admin routes so the portal has a clean shell. */
export function FooterShell({ showReviewsLink = false }: { showReviewsLink?: boolean }) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin") || pathname.startsWith("/ses-email") || pathname.startsWith("/vendor")) return null; // /ses-email redirects to /admin/email
  return <Footer showReviewsLink={showReviewsLink} />;
}

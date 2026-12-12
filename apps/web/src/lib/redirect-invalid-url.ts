import { redirect } from "next/navigation";

/**
 * Send a visitor to the homepage after the caller has already confirmed the URL
 * is not a real page. Valid product, category, blog, and location pages must
 * not call this.
 *
 * This is a temporary 307. Audited junk URLs use a separate 301 in the redirect
 * rules. A 307 is not cached as a permanent move, so a slug that later becomes
 * a real page is not stuck on the homepage.
 */
export function redirectInvalidUrlToHome(): never {
  redirect("/");
}

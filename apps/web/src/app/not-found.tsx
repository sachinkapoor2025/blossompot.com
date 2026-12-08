import { notFoundMetadata } from "@/lib/not-found-metadata";
import { redirectInvalidUrlToHome } from "@/lib/redirect-invalid-url";

export const metadata = notFoundMetadata;

/**
 * Next.js renders this only after no route matches, or a page has already
 * decided the record does not exist. Valid pages never reach it.
 */
export default function NotFound() {
  redirectInvalidUrlToHome();
}

import { redirectInvalidUrlToHome } from "@/lib/redirect-invalid-url";

export const dynamic = "force-dynamic";

/** Middleware rewrites a disabled shopping URL here after the country check fails. */
export default function ShoppingCountryUnavailablePage() {
  redirectInvalidUrlToHome();
}

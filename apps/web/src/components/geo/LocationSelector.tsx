import Link from "next/link";
import { cityLinks, cityNavHref, cityNavMenuLabel } from "@/lib/site";

/** Same destinations as the header Cities menu. */
export function LocationSelector({ currentSlug }: { currentSlug?: string }) {
  return (
    <nav aria-label="Browse locations" className="rounded-xl border border-primary/15 bg-petal/50 p-4 sm:p-5">
      <p className="text-sm font-semibold text-primary mb-3">Browse locations</p>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-sm">
        {cityLinks.map((link) => (
          <li key={link.slug}>
            <Link
              href={cityNavHref(link)}
              className={`hover:underline ${
                currentSlug === link.slug ? "text-primary font-medium" : "text-nav"
              }`}
            >
              {cityNavMenuLabel(link)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

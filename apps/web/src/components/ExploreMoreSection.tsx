import Link from "next/link";

export type ExploreMoreLink = { label: string; href: string };

/**
 * FNP-style multi-column Explore More links for product pages.
 * The server resolves the link list so the client does not load the geo catalog.
 */
export function ExploreMoreSection({ links }: { links: ExploreMoreLink[] }) {
  return (
    <nav
      className="mt-10 pt-8 border-t border-slate-200"
      aria-labelledby="explore-more-heading"
    >
      <h2 id="explore-more-heading" className="text-lg sm:text-xl font-bold text-primary mb-2">
        Explore More
      </h2>
      <p className="text-sm text-slate-600 mb-6">
        Browse a few closely related pages for this product, including relevant collections, delivery help,
        and location coverage.
      </p>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {links.map((link) => (
          <li key={`${link.href}-${link.label}`}>
            <Link
              href={link.href}
              className="block rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:border-nav hover:text-nav"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

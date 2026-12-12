import { siteUrl } from "@/lib/env";
import { publishedGeoLocations } from "@/lib/content/geo/locations";
import { locationPublicPath } from "@/lib/content/seo-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function urlsetXml(urls: { loc: string; lastmod: string }[]): string {
  const body = urls
    .map(
      (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.78</priority>
  </url>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>`;
}

export async function GET() {
  const lastmod = new Date().toISOString().slice(0, 10);
  const locs = [
    { loc: `${siteUrl}/flower-delivery-usa`, lastmod },
    { loc: `${siteUrl}/delivery-locations`, lastmod },
    ...publishedGeoLocations()
      .filter((geo) => geo.type === "state")
      .map((geo) => ({
        loc: `${siteUrl}${locationPublicPath(geo.slug)}`,
        lastmod,
      })),
  ];
  return new Response(urlsetXml(locs), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}

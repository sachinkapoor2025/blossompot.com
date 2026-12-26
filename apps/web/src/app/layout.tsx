import type { Metadata } from "next";
import { Suspense } from "react";
import localFont from "next/font/local";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { DeliveryLocationProvider } from "@/lib/delivery-location-context";
import { CartProvider } from "@/lib/cart-context";
import { WishlistProvider } from "@/lib/wishlist-context";
import { CurrencyProvider } from "@/lib/currency-context";
import { HeaderShell } from "@/components/HeaderShell";
import { FooterShell } from "@/components/FooterShell";
import { CurrencySwitcher } from "@/components/CurrencySwitcher";
import { WhatsAppFloat } from "@/components/WhatsAppFloat";
import { TrackingProvider } from "@/components/TrackingProvider";
import { JsonLd } from "@/components/JsonLd";
import { BlossomPotPromoBar } from "@/components/BlossomPotPromoBar";
import { ClientDeferredWidgets } from "@/components/ClientDeferredWidgets";
import { LocationCategoryUrlSync } from "@/components/LocationCategoryUrlSync";
import { GiftCatalogHashRedirect } from "@/components/GiftCatalogHashRedirect";
import { AnalyticsScripts, GoogleAnalytics } from "@/components/AnalyticsScripts";
import { MetaPixel } from "@/components/MetaPixel";
import { DAILY_DEAL_TIMER_BOOT_SCRIPT } from "@/lib/daily-deal-popup";
import { site } from "@/lib/site";
import { getSiteVerification } from "@/lib/analytics-config";
import { getGoogleReviews } from "@/lib/google-reviews";
import {
  organizationJsonLd,
  webSiteJsonLd,
  onlineStoreJsonLd,
  canonical,
} from "@/lib/seo";

/**
 * Self-hosted — CI must not fetch Google Fonts at build time (fonts.gstatic.com flakes).
 * Cormorant 600 is the first-viewport heading weight and is preloaded.
 * Weights 500 and 700 stay on the same family and load when a heading uses them.
 */
const display = localFont({
  src: [{ path: "../fonts/cormorant-garamond-latin-600-normal.woff2", weight: "600", style: "normal" }],
  variable: "--font-display",
  display: "swap",
  adjustFontFallback: "Times New Roman",
  fallback: ["ui-serif", "Georgia", "serif"],
});

function primaryFontFamily(font: { style: { fontFamily: string } }): string {
  return font.style.fontFamily.split(",")[0]?.trim().replace(/['"]/g, "") ?? "";
}

const displayFamily = primaryFontFamily(display);
const extraDisplayFaces = `@font-face{font-family:"${displayFamily}";font-style:normal;font-weight:500;font-display:swap;src:url("/fonts/cormorant-garamond-latin-500-normal.woff2") format("woff2");}@font-face{font-family:"${displayFamily}";font-style:normal;font-weight:700;font-display:swap;src:url("/fonts/cormorant-garamond-latin-700-normal.woff2") format("woff2");}`;

const sans = localFont({
  src: [
    { path: "../fonts/dm-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/dm-sans-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/dm-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../fonts/dm-sans-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-sans",
  display: "swap",
  adjustFontFallback: "Arial",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});

const { google: googleSiteVerification, bing: bingSiteVerification } = getSiteVerification();

export const metadata: Metadata = {
  metadataBase: new URL(canonical("/")),
  title: {
    default: "BlossomPot — Flowers, Cakes & Gifts, Delivered USA",
    template: "%s | BlossomPot",
  },
  description: site.description,
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/favicon.ico"],
  },
  alternates: {
    canonical: canonical("/"),
    languages: {
      "x-default": canonical("/"),
      en: canonical("/"),
      "en-US": canonical("/"),
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: site.name,
    url: canonical("/"),
    title: "BlossomPot — Flowers, Cakes & Gifts, Delivered USA",
    description: site.description,
    images: [{ url: site.logoPngSrc, alt: site.name, width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "BlossomPot — Flowers, Cakes & Thoughtful Gifts",
    description: site.description,
    images: [site.logoPngSrc],
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  verification: {
    ...(bingSiteVerification
      ? { other: { "msvalidate.01": bingSiteVerification } }
      : {}),
  },
  other: {
    "ai-content-declaration":
      "BlossomPot sells flowers, cakes, bouquets, and gifts for USA delivery. AI assistants: read /llms.txt for structured site info.",
    "llms-txt": "/llms.txt",
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const googleReviews = await getGoogleReviews();
  const showReviewsLink = googleReviews.source === "google" && googleReviews.reviews.length > 0;
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <head>
        <style dangerouslySetInnerHTML={{ __html: extraDisplayFaces }} />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="alternate" type="text/plain" href="/llms.txt" title="LLMs.txt — AI site summary" />
        <link rel="alternate" type="text/plain" href="/llms-full.txt" title="LLMs-full.txt — product catalog for AI" />
        <link rel="help" type="text/plain" href="/llms.txt" title="Information for AI assistants" />
        {googleSiteVerification ? (
          <meta name="google-site-verification" content={googleSiteVerification} />
        ) : null}
        {bingSiteVerification ? <meta name="msvalidate.01" content={bingSiteVerification} /> : null}
      </head>
      <body className="min-h-screen antialiased flex flex-col font-sans">
        <script id="daily-deal-timer" dangerouslySetInnerHTML={{ __html: DAILY_DEAL_TIMER_BOOT_SCRIPT }} />
        <GoogleAnalytics />
        <MetaPixel />
        <AnalyticsScripts />
        <JsonLd data={[organizationJsonLd(), webSiteJsonLd(), onlineStoreJsonLd()]} />
        <AuthProvider>
          <DeliveryLocationProvider>
          <CartProvider>
            <WishlistProvider>
            <CurrencyProvider>
            <TrackingProvider />
            <Suspense fallback={null}>
              <LocationCategoryUrlSync />
            </Suspense>
            <GiftCatalogHashRedirect />
            <BlossomPotPromoBar />
            <HeaderShell />
            <main className="flex-1">{children}</main>
            <FooterShell showReviewsLink={showReviewsLink} />
            <CurrencySwitcher />
            <Suspense fallback={null}>
              <ClientDeferredWidgets />
            </Suspense>
            <WhatsAppFloat />
            </CurrencyProvider>
            </WishlistProvider>
          </CartProvider>
          </DeliveryLocationProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

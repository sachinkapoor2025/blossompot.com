import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { ApprovedDocArticle } from "@/components/ApprovedDocArticle";
import { BackToHome } from "@/components/BackToHome";
import { getApprovedDoc } from "@/lib/content/approved-doc-copy";
import { howToSendGiftJsonLd, pageMetadata } from "@/lib/seo";

const doc = getApprovedDoc("/shipping");

export const metadata: Metadata = pageMetadata({
  title: doc?.title || "Shipping & Delivery Policy | Flower & Gift Delivery to USA – BlossomPot",
  description:
    doc?.description ||
    "Read BlossomPot's shipping and delivery policy for flowers, cakes and gifts sent to the USA.",
  path: "/shipping",
  absoluteTitle: Boolean(doc?.title),
});

export default function ShippingPage() {
  return (
    <div className="site-container py-12">
      <JsonLd data={howToSendGiftJsonLd()} />
      {doc ? (
        <ApprovedDocArticle page={doc} variant="embedded" headingClassName="text-3xl font-bold text-primary mb-6" />
      ) : null}
      <BackToHome className="pt-2" />
    </div>
  );
}

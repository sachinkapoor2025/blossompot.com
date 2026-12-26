import Link from "next/link";

/** Policies already published on the Returns & Guarantee page. */
export function ProductTrustNearCart({ className = "" }: { className?: string }) {
  return (
    <ul className={`space-y-1 text-sm text-slate-700 ${className}`}>
      <li>Satisfaction guarantee for damaged, defective, wilted, or incorrect items.</li>
      <li>Report a damaged or incorrect gift within 48 hours of delivery, with photos.</li>
      <li>Secure checkout. Card details are handled by the payment provider.</li>
      <li>
        <Link href="/returns" className="font-semibold text-nav hover:underline">
          Returns and replacement policy
        </Link>
      </li>
    </ul>
  );
}

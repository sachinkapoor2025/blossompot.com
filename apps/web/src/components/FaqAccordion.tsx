"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { applyInlineLinks, type PhraseLink } from "@/lib/inline-links";

export type FaqItem = { q: string; a: ReactNode };

export function FaqAccordion({
  items,
  links = [],
  pageNames = true,
}: {
  items: readonly FaqItem[];
  links?: readonly PhraseLink[];
  /** When false, only the links passed in are used. */
  pageNames?: boolean;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState<number | null>(0);
  const usedHrefs = new Set<string>();
  const usedPhrases = new Set<string>();

  return (
    <div className="faq-accordion space-y-3">
      {items.map((faq, index) => {
        const expanded = open === index;
        const panelId = `faq-panel-${index}`;
        const buttonId = `faq-button-${index}`;
        return (
          <div key={faq.q} className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <h3 className="m-0">
              <button
                type="button"
                id={buttonId}
                aria-expanded={expanded}
                aria-controls={panelId}
                className="flex w-full items-start justify-between gap-4 px-5 py-4 text-left font-semibold text-primary"
                onClick={() => setOpen(expanded ? null : index)}
              >
                <span>{faq.q}</span>
                <span className="text-xl leading-none text-slate-400" aria-hidden>
                  {expanded ? "−" : "+"}
                </span>
              </button>
            </h3>
            <p
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              hidden={!expanded}
              className="px-5 pb-4 text-slate-600 leading-relaxed"
            >
              {typeof faq.a === "string"
                ? applyInlineLinks(faq.a, links, { usedHrefs, usedPhrases, currentPath: pathname, pageNames })
                : faq.a}
            </p>
          </div>
        );
      })}
    </div>
  );
}

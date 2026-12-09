import Link from "next/link";
import type { ReactNode } from "react";
import { FaqAccordion } from "@/components/FaqAccordion";
import { ReadMore } from "@/components/ReadMore";
import {
  approvedDocPlain,
  type ApprovedDocBlock,
  type ApprovedDocPage,
} from "@/lib/content/approved-doc-copy";
import { cityListItemHref, linkListedPlaceNames } from "@/lib/content/geo/place-links";

const LINK = /\[([^\]]+)\]\(([^)]+)\)/g;
const CITY_LIST_PREFIX = /^(send flowers to|gifts to)\s+/i;

/** Renders approved-copy links, plus city lists whose names have their own pages. */
export function MarkedText({ text }: { text: string }) {
  text = linkListedPlaceNames(text);
  const parts: ReactNode[] = [];
  let last = 0;
  let index = 0;
  for (const match of text.matchAll(LINK)) {
    const start = match.index ?? 0;
    if (start > last) parts.push(text.slice(last, start));
    const href = match[2];
    if (href.startsWith("/")) {
      parts.push(
        <Link key={`${href}-${index}`} href={href} className="text-nav hover:underline">
          {match[1]}
        </Link>
      );
    } else {
      parts.push(match[1]);
    }
    index += 1;
    last = start + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  if (parts.length === 0) return text;
  return parts.length === 1 ? parts[0] : <>{parts}</>;
}

type Group =
  | { kind: "ul" | "ol"; items: string[] }
  | { kind: "block"; block: ApprovedDocBlock };

function groupBlocks(blocks: ApprovedDocBlock[]): Group[] {
  const groups: Group[] = [];
  let index = 0;
  while (index < blocks.length) {
    const block = blocks[index];
    if (block.type !== "li") {
      groups.push({ kind: "block", block });
      index += 1;
      continue;
    }
    const numbered = /^\d+\.\s+/.test(block.text);
    const items: string[] = [];
    while (index < blocks.length && blocks[index].type === "li") {
      const item = blocks[index];
      if (item.type !== "li" || /^\d+\.\s+/.test(item.text) !== numbered) break;
      items.push(numbered ? item.text.replace(/^\d+\.\s+/, "") : item.text);
      index += 1;
    }
    groups.push({ kind: numbered ? "ol" : "ul", items });
  }
  return groups;
}

type CityListLink = { text: string; href: string; prefix: string; name: string };

/**
 * A list of place names becomes links to those pages.
 * If it is a city list but a name has no page, the list is dropped.
 */
function cityListLinks(items: string[]): CityListLink[] | "remove" | null {
  if (items.length < 3) return null;
  const resolved = items.map((text) => {
    const href = cityListItemHref(text);
    const prefixMatch = text.match(CITY_LIST_PREFIX);
    const prefix = prefixMatch?.[0] ?? "";
    const name = prefix ? text.slice(prefix.length) : text;
    return href ? { text, href, prefix, name } : null;
  });
  const linked = resolved.filter((item): item is CityListLink => item !== null);
  const looksLikeCityList = items.every((text) => {
    const plain = text.trim();
    return plain.length > 0 && plain.length <= 48 && !/[.!?]/.test(plain) && plain.split(/\s+/).length <= 5;
  });
  if (!looksLikeCityList) return null;
  if (linked.length === items.length) return linked;
  return "remove";
}

function BlockView({ block }: { block: ApprovedDocBlock }) {
  if (block.type === "h1") return null;
  if (block.type === "h2") {
    return <h2 className="font-display text-xl font-semibold text-primary mb-3">{block.text}</h2>;
  }
  if (block.type === "h3") {
    return <h3 className="font-display text-lg font-semibold text-primary mb-2">{block.text}</h3>;
  }
  if (block.type === "p") {
    return (
      <p className="mb-4">
        <MarkedText text={block.text} />
      </p>
    );
  }
  return null;
}

export function ApprovedDocArticle({
  page,
  omitHeading = false,
  centerFaq = false,
  readMore = false,
  variant = "band",
  headingClassName = "font-display text-3xl font-bold text-primary mb-4",
}: {
  page: ApprovedDocPage;
  omitHeading?: boolean;
  centerFaq?: boolean;
  readMore?: boolean;
  /** `band` matches the homepage SEO section. `embedded` sits inside an existing page container. */
  variant?: "band" | "embedded";
  headingClassName?: string;
}) {
  const heading = page.blocks.find((block) => block.type === "h1");
  const body = page.blocks.filter((block) => block.type !== "h1");
  const faqHeading = body.find((block) => block.type === "h2" && /^frequently asked questions/i.test(block.text));
  const faqs = body.filter((block): block is Extract<ApprovedDocBlock, { type: "faq" }> => block.type === "faq");
  const prose = body.filter((block) => block.type !== "faq" && block !== faqHeading);
  const groups = groupBlocks(prose);

  let cut = groups.length;
  if (readMore) {
    let seen = 0;
    for (let i = 0; i < groups.length; i += 1) {
      const group = groups[i];
      seen += group.kind === "block" && group.block.type === "p" ? 1 : group.kind === "ul" || group.kind === "ol" ? group.items.length : 0;
      if (seen >= 3) {
        cut = i + 1;
        break;
      }
    }
  }
  const visible = groups.slice(0, cut);
  const hidden = groups.slice(cut);

  const renderGroups = (items: Group[]) =>
    items.map((group, index) => {
      if (group.kind === "block") return <BlockView key={index} block={group.block} />;
      if (group.kind === "ul") {
        const cityList = cityListLinks(group.items);
        if (cityList === "remove") return null;
        if (cityList) {
          return (
            <ul key={index} className="mb-4 space-y-2 list-disc list-inside">
              {cityList.map((item) => (
                <li key={item.text}>
                  {item.prefix}
                  <Link href={item.href} className="text-nav hover:underline">
                    {item.name}
                  </Link>
                </li>
              ))}
            </ul>
          );
        }
      }
      const List = group.kind === "ol" ? "ol" : "ul";
      return (
        <List
          key={index}
          className={`mb-4 space-y-2 ${group.kind === "ol" ? "list-decimal" : "list-disc"} list-inside`}
        >
          {group.items.map((item) => (
            <li key={item}>
              <MarkedText text={item} />
            </li>
          ))}
        </List>
      );
    });

  const faqBlock =
    faqs.length > 0 ? (
      <section className="mt-12 pt-10 border-t border-slate-200">
        <h2 className={`font-display text-xl font-semibold text-primary mb-6${centerFaq ? " text-center" : ""}`}>
          {faqHeading && faqHeading.type !== "faq" ? faqHeading.text : "Frequently Asked Questions"}
        </h2>
        <FaqAccordion
          items={faqs.map((item) => ({ q: item.q, a: <MarkedText text={item.a} /> }))}
          links={[]}
          pageNames={false}
        />
      </section>
    ) : null;

  const article = (
    <article className="space-y-8 text-slate-700 leading-relaxed">
      {omitHeading || !heading || heading.type === "faq" ? null : (
        <h1 className={headingClassName}>{heading.text}</h1>
      )}
      <div>
        {renderGroups(visible)}
        {hidden.length > 0 || (readMore && faqBlock) ? (
          <ReadMore>
            {renderGroups(hidden)}
            {faqBlock}
          </ReadMore>
        ) : (
          faqBlock
        )}
      </div>
    </article>
  );

  if (variant === "embedded") return article;
  return (
    <section className="bg-slate-50 border-y border-slate-200" aria-label={approvedDocPlain(heading && heading.type !== "faq" ? heading.text : page.title)}>
      <div className="site-container py-12 sm:py-16">{article}</div>
    </section>
  );
}

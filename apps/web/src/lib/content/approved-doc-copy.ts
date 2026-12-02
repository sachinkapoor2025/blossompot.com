import pages from "./approved-doc-copy.json";

export type ApprovedDocBlock =
  | { type: "h1" | "h2" | "h3" | "p" | "li"; text: string }
  | { type: "faq"; q: string; a: string };

export type ApprovedDocPage = {
  path: string;
  title: string;
  description: string;
  keywords: string;
  blocks: ApprovedDocBlock[];
};

const byPath = new Map((pages as ApprovedDocPage[]).map((page) => [page.path, page]));

/** Approved copy from the content document. Links exist only where that document marked them. */
export function getApprovedDoc(path: string): ApprovedDocPage | undefined {
  const key = path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
  return byPath.get(key);
}

export function approvedDocPlain(text: string): string {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
}

export function approvedDocLinks(page: ApprovedDocPage): { label: string; href: string }[] {
  const links: { label: string; href: string }[] = [];
  const pattern = /\[([^\]]+)\]\(([^)]+)\)/g;
  for (const block of page.blocks) {
    const source = block.type === "faq" ? `${block.q} ${block.a}` : block.text;
    for (const match of source.matchAll(pattern)) {
      links.push({ label: match[1], href: match[2] });
    }
  }
  return links;
}

import sanitizeHtml from "sanitize-html";

type SanitizeTag = { tagName: string; attribs: Record<string, string> };

function tableCell(tagName: string, attribs: Record<string, string>): SanitizeTag {
  const next: Record<string, string> = {};
  for (const key of ["colspan", "rowspan"] as const) {
    const value = attribs[key];
    if (value && /^\d{1,2}$/.test(value)) next[key] = value;
  }
  if (tagName === "th" && attribs.scope && /^(row|col|rowgroup|colgroup)$/.test(attribs.scope)) {
    next.scope = attribs.scope;
  }
  return { tagName, attribs: next };
}

/**
 * Product descriptions may contain vendor HTML. sanitize-html is the security
 * boundary: scripts, event handlers, inline styles, and unsafe URLs are removed.
 * Unknown tags such as <font> are unwrapped so the text remains.
 * Server-only: the product page sanitizes before the client bundle.
 */
export function sanitizeProductHtml(input: string): string {
  return sanitizeHtml(input, {
    allowedTags: [
      "p",
      "br",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "ul",
      "ol",
      "li",
      "strong",
      "b",
      "em",
      "i",
      "a",
      "table",
      "thead",
      "tbody",
      "tfoot",
      "tr",
      "th",
      "td",
      "img",
      "blockquote",
      "hr",
      "span",
      "div",
      "sub",
      "sup",
    ],
    allowedAttributes: {
      a: ["href", "title"],
      img: ["src", "alt", "title"],
      th: ["scope", "colspan", "rowspan"],
      td: ["colspan", "rowspan"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["http", "https"] },
    allowProtocolRelative: false,
    nonTextTags: [
      "script",
      "style",
      "textarea",
      "option",
      "noscript",
      "iframe",
      "object",
      "embed",
      "svg",
      "math",
      "template",
    ],
    transformTags: {
      th: tableCell,
      td: tableCell,
    },
    exclusiveFilter: (frame) => {
      if (frame.tag === "img" && !frame.attribs.src) return true;
      if (frame.tag === "a" && !frame.attribs.href) return "excludeTag";
      return false;
    },
  });
}

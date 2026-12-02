import { cache } from "react";

/** One phrase and one destination per server request, shared by the page's content blocks. */
export const requestInlineLinkBudget = cache(() => ({
  usedHrefs: new Set<string>(),
  usedPhrases: new Set<string>(),
}));

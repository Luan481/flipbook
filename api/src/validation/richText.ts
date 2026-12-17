import sanitizeHtml from "sanitize-html";
import { textOf } from "../../../shared/formattedText.ts";

const INLINE = ["strong", "em", "u", "s"];
const BLOCKS = ["p", "ul", "ol", "li"];
const SYNONYMS = { b: "strong", i: "em", strike: "s", del: "s" };

function clean(html: string, allowedTags: string[]): string {
  const result = sanitizeHtml(html, { allowedTags, allowedAttributes: {}, transformTags: SYNONYMS }).trim();
  return textOf(result) ? result : "";
}

export const cleanBlocks = (html: string) => clean(html, [...INLINE, ...BLOCKS]);

export const cleanInline = (html: string) => clean(html, INLINE);

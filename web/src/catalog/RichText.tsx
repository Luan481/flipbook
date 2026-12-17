import { Fragment, useMemo } from "react";
import type { ReactNode } from "react";

const TAGS: Record<string, "p" | "ul" | "ol" | "li" | "strong" | "em" | "u" | "s" | undefined> = { P: "p", UL: "ul", OL: "ol", LI: "li", STRONG: "strong", EM: "em", U: "u", S: "s" };
const CLASSES: Record<string, string | undefined> = { UL: "list-disc pl-[4.5cqw]", OL: "list-decimal pl-[4.5cqw]" };
const IGNORED = new Set(["SCRIPT", "STYLE", "TEMPLATE"]);

function toNodes(parent: Node): ReactNode[] {
  return Array.from(parent.childNodes, (node, index) => {
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue;
    if (node.nodeType !== Node.ELEMENT_NODE || IGNORED.has(node.nodeName)) return null;
    const Tag = TAGS[node.nodeName];
    const children = toNodes(node);
    return Tag ? <Tag key={index} className={CLASSES[node.nodeName]}>{children}</Tag> : <Fragment key={index}>{children}</Fragment>;
  });
}

function RichText({ html }: { html: string }) {
  return useMemo(() => toNodes(new DOMParser().parseFromString(html, "text/html").body), [html]);
}

export default RichText;

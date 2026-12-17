const ENTITIES: Record<string, string> = {
  "&lt;": "<", "&gt;": ">", "&quot;": "\"", "&#39;": "'", "&#x27;": "'", "&nbsp;": " ", "&amp;": "&",
};

export function textOf(html: string | null | undefined): string {
  return (html || "")
    .replace(/<\/(p|li)>(?=.)/gi, " ")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&(lt|gt|quot|#39|#x27|nbsp|amp);/g, (entity) => ENTITIES[entity] ?? entity)
    .trim();
}

export function countBlocks(html: string): number {
  return (html.match(/<(p|li)>/g) || []).length;
}

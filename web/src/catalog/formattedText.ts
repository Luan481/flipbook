export interface TextOp {
  insert?: unknown;
  attributes?: Record<string, unknown>;
}

export interface TextBlock {
  list: string | null;
  html: string;
  text: string;
}

const INLINE_TAGS = [["bold", "strong"], ["italic", "em"], ["underline", "u"], ["strike", "s"]] as const;

export function escapeHtml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function opsToBlocks(ops: TextOp[]): TextBlock[] {
  const blocks: TextBlock[] = [];
  let html = "";
  let text = "";
  const endBlock = (list: unknown = null) => {
    if (text.trim()) blocks.push({ list: typeof list === "string" ? list : null, html: html.trim(), text: text.trim() });
    html = "";
    text = "";
  };
  for (const { insert, attributes = {} } of ops) {
    if (typeof insert !== "string") continue;
    insert.split("\n").forEach((part, index) => {
      if (index > 0) endBlock(attributes.list);
      if (!part) return;
      text += part;
      html += INLINE_TAGS.reduce((inner, [format, tag]) => (attributes[format] ? `<${tag}>${inner}</${tag}>` : inner), escapeHtml(part));
    });
  }
  endBlock();
  return blocks;
}

function listTag(list: string | null): "" | "ul" | "ol" {
  if (list === "bullet") return "ul";
  return list === "ordered" ? "ol" : "";
}

export function blocksToHtml(blocks: TextBlock[]): string {
  let html = "";
  let open = "";
  for (const { list, html: content } of blocks) {
    const tag = listTag(list);
    if (tag !== open) {
      html += (open && `</${open}>`) + (tag && `<${tag}>`);
      open = tag;
    }
    html += tag ? `<li>${content}</li>` : `<p>${content}</p>`;
  }
  return html + (open && `</${open}>`);
}

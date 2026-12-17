const INLINE_TAGS = [["bold", "strong"], ["italic", "em"], ["underline", "u"], ["strike", "s"]];
const ENTITIES = { "&lt;": "<", "&gt;": ">", "&quot;": "\"", "&#39;": "'", "&#x27;": "'", "&nbsp;": " ", "&amp;": "&" };

export function escapeHtml(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function textOf(html) {
  return (html || "")
    .replace(/<\/(p|li)>(?=.)/gi, " ")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&(lt|gt|quot|#39|#x27|nbsp|amp);/g, (entity) => ENTITIES[entity])
    .trim();
}

export function opsToBlocks(ops) {
  const blocks = [];
  let html = "";
  let text = "";
  const endBlock = (list = null) => {
    if (text.trim()) blocks.push({ list, html: html.trim(), text: text.trim() });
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

export function blocksToHtml(blocks) {
  let html = "";
  let open = "";
  for (const { list, html: content } of blocks) {
    const tag = { bullet: "ul", ordered: "ol" }[list] || "";
    if (tag !== open) {
      html += (open && `</${open}>`) + (tag && `<${tag}>`);
      open = tag;
    }
    html += tag ? `<li>${content}</li>` : `<p>${content}</p>`;
  }
  return html + (open && `</${open}>`);
}

export function countBlocks(html) {
  return (html.match(/<(p|li)>/g) || []).length;
}

import { buildCatalogPages } from "./catalogPages";
import { countBlocks, textOf } from "./formattedText";

export const LIMITS = {
  name: 45, code: 20, description: 160, descriptionLines: 4, specs: 5, spec: 50, sectionLabel: 30, sectionSummary: 100,
};

export function parsePrice(text) {
  let value = text.replace(/R\$|\s/g, "");
  if (!value) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(value)) value = value.replaceAll(".", "");
  value = value.replace(",", ".");
  return /^\d{1,10}(\.\d{1,2})?$/.test(value) ? value : undefined;
}

export function itemToFields(item, defaultSection) {
  return {
    section: item?.section || defaultSection,
    position: String(item?.position ?? ""),
    name: item?.name || "",
    code: item?.code || "",
    description: item?.description || "",
    specs: item?.specs || [],
    price: (item?.price || "").replace(".", ","),
    published: item?.published ?? true,
  };
}

export function parseItemFields(fields) {
  const { section, description, specs, published } = fields;
  const name = fields.name.trim();
  const code = fields.code.trim();
  const price = parsePrice(fields.price);
  const position = fields.position.trim();
  const positionOk = /^\d{0,5}$/.test(position);
  let error = "";
  if (!name || !code) error = "Preencha o nome e o código.";
  else if (price === undefined) error = "Preço inválido. Use o formato 1.290,00.";
  else if (!positionOk) error = "A ordem deve ser um número de até 5 dígitos.";
  else if (textOf(description).length > LIMITS.description) error = `A descrição pode ter até ${LIMITS.description} caracteres.`;
  else if (countBlocks(description) > LIMITS.descriptionLines) error = `A descrição pode ter até ${LIMITS.descriptionLines} linhas.`;
  else if (specs.length > LIMITS.specs) error = `Use no máximo ${LIMITS.specs} especificações.`;
  else if (specs.some((spec) => textOf(spec).length > LIMITS.spec)) error = `Cada especificação pode ter até ${LIMITS.spec} caracteres.`;
  return {
    values: {
      section, position: position && positionOk ? Number(position) : null, name, code,
      description, specs, price: price ?? null, published,
    },
    error,
  };
}

export function previewPage(sections, items, draft) {
  const id = draft.id ?? "new";
  const rank = (item) => [item.position ?? Infinity, item.id ?? Infinity];
  const before = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
  const others = items.filter((item) => item.published && item.id !== draft.id);
  const { pages } = buildCatalogPages({
    sections: sections.map((section) => {
      const own = others.filter((item) => item.section === section.key);
      if (section.key === draft.section) {
        own.splice(own.filter((item) => before(rank(item), rank(draft))).length, 0, { ...draft, id });
      }
      return { ...section, items: own };
    }),
  });
  const index = pages.findIndex((page) => page.key === `item-${id}`);
  return { page: pages[index], index };
}

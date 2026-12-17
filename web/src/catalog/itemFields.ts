import { LIMITS } from "../../../shared/catalog";
import type { CatalogItem, ItemInput, Section } from "../../../shared/catalog";
import { countBlocks, textOf } from "../../../shared/formattedText";
import { buildCatalogPages } from "./catalogPages";
import type { CatalogPageData, PageItem } from "./catalogPages";

export interface ItemFields extends Omit<ItemInput, "position" | "price"> {
  position: string;
  price: string;
}

export interface ItemDraft extends ItemInput {
  id: number | null;
  image_url: string | null;
}

export function parsePrice(text: string): string | null | undefined {
  let value = text.replace(/R\$|\s/g, "");
  if (!value) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(value)) value = value.replaceAll(".", "");
  value = value.replace(",", ".");
  return /^\d{1,10}(\.\d{1,2})?$/.test(value) ? value : undefined;
}

export function itemToFields(item: ItemInput | null, defaultSection: string): ItemFields {
  return {
    section: item?.section || defaultSection,
    position: String(item?.position ?? ""),
    name: item?.name ?? "",
    code: item?.code ?? "",
    description: item?.description ?? "",
    specs: item?.specs ?? [],
    price: (item?.price ?? "").replace(".", ","),
    published: item?.published ?? true,
  };
}

export function parseItemFields(fields: ItemFields): { values: ItemInput; error: string } {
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

type Ranked = Pick<ItemDraft, "position" | "id">;

function comesBefore(a: Ranked, b: Ranked): boolean {
  const [positionA, positionB] = [a.position ?? Infinity, b.position ?? Infinity];
  if (positionA !== positionB) return positionA < positionB;
  return (a.id ?? Infinity) < (b.id ?? Infinity);
}

export function previewPage(sections: Section[], items: CatalogItem[], draft: ItemDraft): { page: CatalogPageData; index: number } | null {
  const id = draft.id ?? "new";
  const others = items.filter((item) => item.published && item.id !== draft.id);
  const { pages } = buildCatalogPages({
    title: "",
    sections: sections.map((section) => {
      const own = others.filter((item) => item.section === section.key);
      if (section.key !== draft.section) return { ...section, items: own };
      const before = own.filter((item) => comesBefore(item, draft));
      const withDraft: PageItem[] = [...before, { ...draft, id }, ...own.slice(before.length)];
      return { ...section, items: withDraft };
    }),
  });
  const index = pages.findIndex((page) => page.key === `item-${id}`);
  return index === -1 ? null : { page: pages[index], index };
}

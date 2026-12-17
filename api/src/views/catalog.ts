import type { Catalog, CatalogItem, ItemList, Section } from "../../../shared/catalog.ts";
import type { ItemRow } from "../models/item.ts";

export function itemView({ image_version, updated_at, ...item }: ItemRow): CatalogItem {
  return {
    ...item,
    updated_at: updated_at.toISOString(),
    image_url: image_version && `/api/items/${item.id}/image?v=${image_version}`,
  };
}

export function itemListView(sections: Section[], rows: ItemRow[]): ItemList {
  return { sections, items: rows.map(itemView) };
}

export function catalogView(settings: Pick<Catalog, "title" | "editable">, sections: Section[], rows: ItemRow[]): Catalog {
  const items = rows.filter((row) => row.published).map(itemView);
  return {
    title: settings.title,
    editable: settings.editable,
    updated_at: items.map((item) => item.updated_at).sort().at(-1) ?? null,
    sections: sections.map((section) => ({ ...section, items: items.filter((item) => item.section === section.key) })),
  };
}

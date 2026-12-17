import { describe, expect, it } from "vitest";

import { buildCatalogPages, formatMoney } from "./catalogPages";
import type { PageItem } from "./catalogPages";

const item = (id: number, code: string): PageItem => ({ id, name: `Item ${id}`, code, description: "", specs: [], price: null, image_url: null });

const catalog = {
  title: "Catálogo",
  sections: [
    { key: "a", label: "Seção A", summary: "", items: [item(1, "A-1"), item(2, "A-2")] },
    { key: "b", label: "Seção B", summary: "", items: [item(3, "B-1")] },
  ],
};

describe("páginas do catálogo", () => {
  it("monta capa, sumário, divisórias, itens e contracapa na ordem", () => {
    const { pages } = buildCatalogPages(catalog);
    expect(pages.map((page) => page.key)).toEqual([
      "cover", "summary", "section-a", "item-1", "item-2", "section-b", "item-3", "back",
    ]);
  });

  it("aponta o sumário e a busca para as páginas certas", () => {
    const { pages, search } = buildCatalogPages(catalog);
    expect(pages[1]).toMatchObject({ kind: "summary", sections: [{ page: 2 }, { page: 5 }] });
    expect(search).toEqual([
      { page: 3, label: "Item 1", detail: "A-1 · Seção A" },
      { page: 4, label: "Item 2", detail: "A-2 · Seção A" },
      { page: 6, label: "Item 3", detail: "B-1 · Seção B" },
    ]);
  });

  it("funciona sem catálogo", () => {
    expect(buildCatalogPages().pages.map((page) => page.kind)).toEqual(["cover", "summary", "back"]);
  });

  it("formata preços em reais", () => {
    expect(formatMoney("1290.00")).toBe("R$ 1.290,00");
    expect(formatMoney(null)).toBe("");
  });
});

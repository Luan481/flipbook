import { describe, expect, it } from "vitest";

import { buildCatalogPages, formatMoney } from "./catalogPages";

const catalog = {
  title: "Catálogo",
  sections: [
    { key: "a", label: "Seção A", summary: "", items: [{ id: 1, name: "Item 1", code: "A-1" }, { id: 2, name: "Item 2", code: "A-2" }] },
    { key: "b", label: "Seção B", summary: "", items: [{ id: 3, name: "Item 3", code: "B-1" }] },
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
    expect(pages[1].sections.map((section) => section.page)).toEqual([2, 5]);
    expect(search).toEqual([
      { page: 3, label: "Item 1", detail: "A-1 · Seção A" },
      { page: 4, label: "Item 2", detail: "A-2 · Seção A" },
      { page: 6, label: "Item 3", detail: "B-1 · Seção B" },
    ]);
  });

  it("funciona sem catálogo", () => {
    expect(buildCatalogPages(null).pages.map((page) => page.kind)).toEqual(["cover", "summary", "back"]);
  });

  it("formata preços em reais", () => {
    expect(formatMoney("1290.00")).toBe("R$ 1.290,00");
    expect(formatMoney(null)).toBe("");
  });
});

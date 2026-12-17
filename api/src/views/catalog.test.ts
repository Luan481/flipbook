import { describe, expect, it } from "vitest";
import type { ItemRow } from "../models/item.ts";
import { catalogView, itemListView } from "./catalog.ts";

const row = (id: number, section: string, changes: Partial<ItemRow> = {}): ItemRow => ({
  id, section, position: id, name: `Item ${id}`, code: `C-${id}`, description: "", specs: [], price: "10.00", published: true,
  updated_at: new Date(Date.UTC(2026, 0, id)), image_version: null, ...changes,
});
const sections = [{ key: "a", label: "A", summary: "" }, { key: "b", label: "B", summary: "" }];
const settings = { title: "Catálogo", editable: true };

describe("respostas da API", () => {
  it("agrupa os itens publicados por seção, com a data mais recente", () => {
    const catalog = catalogView(settings, sections, [row(1, "a"), row(2, "b"), row(3, "a", { published: false })]);
    expect(catalog.sections.map(({ key, items }) => [key, items.map((item) => item.id)])).toEqual([["a", [1]], ["b", [2]]]);
    expect(catalog).toMatchObject({ title: "Catálogo", editable: true, updated_at: "2026-01-02T00:00:00.000Z" });
  });

  it("funciona sem itens", () => {
    expect(catalogView(settings, sections, []).updated_at).toBeNull();
  });

  it("lista também os não publicados e monta o endereço da foto", () => {
    const { items } = itemListView(sections, [row(1, "a", { published: false, image_version: "abc" }), row(2, "a")]);
    expect(items.map((item) => item.image_url)).toEqual(["/api/items/1/image?v=abc", null]);
    expect(items[0]).not.toHaveProperty("image_version");
  });
});

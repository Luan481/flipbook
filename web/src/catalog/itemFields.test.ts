import { describe, expect, it } from "vitest";

import type { CatalogItem } from "../../../shared/catalog";
import { itemToFields, parseItemFields, parsePrice, previewPage } from "./itemFields";
import type { ItemDraft } from "./itemFields";

const item = { id: 1, section: "a", position: 2, name: "Mesa", code: "M-1", description: "<p>Uma <strong>mesa</strong></p>", specs: ["A", "<em>B</em>"], price: "1290.00", published: false };

describe("formulário de item", () => {
  it("entende preços escritos em português", () => {
    expect(["1.290,00", "R$ 289,9", "289.90", "1.290", "1290", " "].map(parsePrice)).toEqual(["1290.00", "289.9", "289.90", "1290", "1290", null]);
    expect(["abc", "-5", "1,2,3", "1,234"].map(parsePrice)).toEqual([undefined, undefined, undefined, undefined]);
  });

  it("devolve o mesmo item quando nada muda", () => {
    const { id, ...values } = item;
    expect(parseItemFields(itemToFields(item, "outra"))).toEqual({ values, error: "" });
  });

  it("começa um item novo publicado e no fim da seção escolhida", () => {
    expect(parseItemFields({ ...itemToFields(null, "b"), name: "N", code: "C" }).values).toEqual({
      section: "b", position: null, name: "N", code: "C", description: "", specs: [], price: null, published: true,
    });
  });

  it("aponta o que precisa ser corrigido", () => {
    const fields = itemToFields(item, "a");
    expect(parseItemFields({ ...fields, name: "  " }).error).toContain("nome");
    expect(parseItemFields({ ...fields, price: "caro" }).error).toContain("Preço");
    expect(parseItemFields({ ...fields, position: "1a" }).error).toContain("ordem");
    expect(parseItemFields({ ...fields, specs: Array(6).fill("x") }).error).toContain("no máximo 5");
    expect(parseItemFields({ ...fields, specs: ["x".repeat(51)] }).error).toContain("50 caracteres");
    expect(parseItemFields({ ...fields, description: `<p>${"x".repeat(161)}</p>` }).error).toContain("160 caracteres");
    expect(parseItemFields({ ...fields, description: "<p>x</p>".repeat(5) }).error).toContain("4 linhas");
  });

  it("não conta a formatação nos limites de texto", () => {
    const fields = { ...itemToFields(item, "a"), specs: [`<strong>${"x".repeat(50)}</strong>`], description: `<p><em>${"x".repeat(160)}</em></p>` };
    expect(parseItemFields(fields).error).toBe("");
  });
});

describe("prévia da página", () => {
  const sections = [{ key: "a", label: "A", summary: "" }, { key: "b", label: "B", summary: "" }];
  const draft = (id: number | null, section: string, position: number | null, published = true): ItemDraft => ({
    id, section, position, published, name: `Item ${id}`, code: "", description: "", specs: [], price: null, image_url: null,
  });
  const saved = (id: number, section: string, position: number, published = true): CatalogItem => ({
    ...draft(id, section, position, published), id, position, updated_at: "",
  });
  const items = [saved(1, "a", 1), saved(2, "a", 2, false), saved(3, "a", 3), saved(4, "b", 1)];

  it("coloca o item novo no fim da seção", () => {
    expect(previewPage(sections, items, draft(null, "a", null))).toMatchObject({ index: 5, page: { number: 3, tone: 0 } });
  });

  it("respeita a ordem informada", () => {
    expect(previewPage(sections, items, draft(null, "a", 1))).toMatchObject({ index: 4, page: { number: 2 } });
    expect(previewPage(sections, items, draft(1, "a", 3))).toMatchObject({ index: 3, page: { number: 1 } });
    expect(previewPage(sections, items, draft(3, "a", 1))).toMatchObject({ index: 4, page: { number: 2 } });
    expect(previewPage(sections, items, draft(3, "a", 0))).toMatchObject({ index: 3, page: { number: 1 } });
  });

  it("acompanha a troca de seção e mostra também itens não publicados", () => {
    expect(previewPage(sections, items, draft(1, "b", null))).toMatchObject({ index: 6, page: { number: 2, tone: 1 } });
    expect(previewPage(sections, items, draft(2, "a", 2, false))).toMatchObject({ index: 4, page: { number: 2 } });
  });

  it("fica vazia quando a seção deixou de existir", () => {
    expect(previewPage(sections, items, draft(null, "excluida", null))).toBeNull();
  });
});

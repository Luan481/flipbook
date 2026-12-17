import { describe, expect, it } from "vitest";

import { itemToFields, parseItemFields, parsePrice, previewPage } from "./itemFields";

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
    const fields = itemToFields(item);
    expect(parseItemFields({ ...fields, name: "  " }).error).toContain("nome");
    expect(parseItemFields({ ...fields, price: "caro" }).error).toContain("Preço");
    expect(parseItemFields({ ...fields, position: "1a" }).error).toContain("ordem");
    expect(parseItemFields({ ...fields, specs: Array(6).fill("x") }).error).toContain("no máximo 5");
    expect(parseItemFields({ ...fields, specs: ["x".repeat(51)] }).error).toContain("50 caracteres");
    expect(parseItemFields({ ...fields, description: `<p>${"x".repeat(161)}</p>` }).error).toContain("160 caracteres");
    expect(parseItemFields({ ...fields, description: "<p>x</p>".repeat(5) }).error).toContain("4 linhas");
  });

  it("não conta a formatação nos limites de texto", () => {
    const fields = { ...itemToFields(item), specs: [`<strong>${"x".repeat(50)}</strong>`], description: `<p><em>${"x".repeat(160)}</em></p>` };
    expect(parseItemFields(fields).error).toBe("");
  });
});

describe("prévia da página", () => {
  const sections = [{ key: "a", label: "A" }, { key: "b", label: "B" }];
  const row = (id, section, position, published = true) => ({ id, section, position, published, name: `Item ${id}`, code: "" });
  const items = [row(1, "a", 1), row(2, "a", 2, false), row(3, "a", 3), row(4, "b", 1)];

  it("coloca o item novo no fim da seção", () => {
    expect(previewPage(sections, items, row(null, "a", null))).toMatchObject({ index: 5, page: { number: 3, tone: 0 } });
  });

  it("respeita a ordem informada", () => {
    expect(previewPage(sections, items, row(null, "a", 1))).toMatchObject({ index: 4, page: { number: 2 } });
    expect(previewPage(sections, items, row(1, "a", 3))).toMatchObject({ index: 3, page: { number: 1 } });
    expect(previewPage(sections, items, row(3, "a", 1))).toMatchObject({ index: 4, page: { number: 2 } });
    expect(previewPage(sections, items, row(3, "a", 0))).toMatchObject({ index: 3, page: { number: 1 } });
  });

  it("acompanha a troca de seção e mostra também itens não publicados", () => {
    expect(previewPage(sections, items, row(1, "b", null))).toMatchObject({ index: 6, page: { number: 2, tone: 1 } });
    expect(previewPage(sections, items, row(2, "a", 2, false))).toMatchObject({ index: 4, page: { number: 2 } });
  });
});

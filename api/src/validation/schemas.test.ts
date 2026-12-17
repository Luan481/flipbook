import { describe, expect, it } from "vitest";
import { itemParams, itemSchema, parse, sectionSchema } from "./schemas.ts";

const item = { section: "iluminacao", name: " Mesa ", code: "M-1" };
const readItem = (changes: object) => () => parse(itemSchema, { ...item, ...changes });

describe("validação de itens", () => {
  it("apara os textos, preenche o que falta e ignora campos desconhecidos", () => {
    expect(parse(itemSchema, { ...item, id: 9, admin: true })).toEqual({
      section: "iluminacao", position: null, name: "Mesa", code: "M-1", description: "", specs: [], price: null, published: true,
    });
  });

  it("aceita preços com até duas casas e guarda como texto", () => {
    expect(["1290.00", 289.9, " 5 ", null].map((price) => readItem({ price })().price)).toEqual(["1290.00", "289.9", "5", null]);
    for (const price of [-1, "1.234", "12345678901", "abc", "", "1e3", true]) expect(readItem({ price })).toThrow("Preço inválido.");
  });

  it("não conta a formatação nos limites de texto", () => {
    const { description, specs } = readItem({ description: `<p><b>${"x".repeat(160)}</b></p>`, specs: [`<i>${"x".repeat(50)}</i>`] })();
    expect(description).toBe(`<p><strong>${"x".repeat(160)}</strong></p>`);
    expect(specs).toEqual([`<em>${"x".repeat(50)}</em>`]);
  });

  it.each([
    [{ name: " " }, "Nome: campo obrigatório."],
    [{ name: "x".repeat(46) }, "Nome: use até 45 caracteres."],
    [{ code: 5 }, "Código: envie um texto."],
    [{ section: undefined }, "Escolha a seção."],
    [{ position: -1 }, "A ordem deve ser um número inteiro de 0 a 99999."],
    [{ position: 1.5 }, "A ordem deve ser um número inteiro de 0 a 99999."],
    [{ description: `<p>${"x".repeat(161)}</p>` }, "A descrição pode ter até 160 caracteres."],
    [{ description: "<p>x</p>".repeat(5) }, "A descrição pode ter até 4 linhas."],
    [{ specs: Array(6).fill("x") }, "Use no máximo 5 especificações."],
    [{ specs: ["<b> </b>"] }, "Há uma especificação vazia."],
    [{ specs: ["x".repeat(51)] }, "Cada especificação pode ter até 50 caracteres."],
    [{ published: "sim" }, "Publicado: envie verdadeiro ou falso."],
  ])("recusa %j", (changes, message) => {
    expect(readItem(changes)).toThrow(message);
  });

  it("recusa corpo ausente e identificador que não é número", () => {
    expect(() => parse(itemSchema, undefined)).toThrow("Dados inválidos.");
    expect(() => parse(itemParams, { id: "1;drop" })).toThrow("Item inválido.");
    expect(parse(itemParams, { id: "12" })).toEqual({ id: 12 });
  });
});

describe("validação de seções", () => {
  it("exige o nome e limita os textos", () => {
    expect(parse(sectionSchema, { label: " Jardim " })).toEqual({ label: "Jardim", summary: "" });
    expect(() => parse(sectionSchema, { label: "" })).toThrow("Nome da seção: campo obrigatório.");
    expect(() => parse(sectionSchema, { label: "x", summary: "x".repeat(101) })).toThrow("Resumo: use até 100 caracteres.");
  });
});

import { describe, expect, it } from "vitest";

import { countBlocks, textOf } from "../../../shared/formattedText";
import { blocksToHtml, opsToBlocks } from "./formattedText";
import type { TextOp } from "./formattedText";

const toHtml = (ops: TextOp[]) => blocksToHtml(opsToBlocks(ops));

describe("texto formatado", () => {
  it("transforma parágrafos e formatação em HTML", () => {
    expect(toHtml([
      { insert: "Mesa " }, { insert: "firme", attributes: { bold: true, italic: true } }, { insert: " e leve\nSegunda\n" },
    ])).toBe("<p>Mesa <em><strong>firme</strong></em> e leve</p><p>Segunda</p>");
    expect(toHtml([{ insert: "a", attributes: { underline: true } }, { insert: "b", attributes: { strike: true } }, { insert: "\n" }]))
      .toBe("<p><u>a</u><s>b</s></p>");
  });

  it("agrupa itens de lista e separa listas de tipos diferentes", () => {
    expect(toHtml([
      { insert: "A" }, { insert: "\n", attributes: { list: "bullet" } }, { insert: "B" }, { insert: "\n", attributes: { list: "bullet" } },
      { insert: "C" }, { insert: "\n", attributes: { list: "ordered" } }, { insert: "fim\n" },
    ])).toBe("<ul><li>A</li><li>B</li></ul><ol><li>C</li></ol><p>fim</p>");
  });

  it("ignora linhas vazias e imagens coladas", () => {
    expect(opsToBlocks([{ insert: "\n  \nA\n\n" }, { insert: { image: "x" } }, { insert: "\n" }])).toEqual([{ list: null, html: "A", text: "A" }]);
    expect(toHtml([{ insert: "\n" }])).toBe("");
  });

  it("escapa o que o usuário digita como HTML", () => {
    const html = toHtml([{ insert: "<img src=x onerror=alert(1)> & 2 < 3\n" }]);
    expect(html).toBe("<p>&lt;img src=x onerror=alert(1)&gt; &amp; 2 &lt; 3</p>");
    expect(textOf(html)).toBe("<img src=x onerror=alert(1)> & 2 < 3");
  });

  it("extrai o texto, também de valores antigos sem HTML", () => {
    expect(textOf("<p>Um <strong>dois</strong></p><ul><li>três</li></ul>")).toBe("Um dois três");
    expect(textOf("Antigo & simples: 2 < 3")).toBe("Antigo & simples: 2 < 3");
    expect(textOf("&amp;lt;")).toBe("&lt;");
    expect(textOf(null)).toBe("");
  });

  it("conta parágrafos e itens de lista", () => {
    expect(countBlocks("<p>a</p><ul><li>b</li><li>c</li></ul>")).toBe(3);
    expect(countBlocks("texto antigo")).toBe(0);
  });
});

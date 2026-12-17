import { describe, expect, it } from "vitest";
import { cleanBlocks, cleanInline } from "./richText.ts";

describe("limpeza do texto formatado", () => {
  it("mantém só as tags permitidas, sem atributos", () => {
    expect(cleanBlocks('<p onclick="x()" class="a">Um <b>dois</b> <i>três</i></p><ol><li style="color:red"><del>quatro</del></li></ol>'))
      .toBe("<p>Um <strong>dois</strong> <em>três</em></p><ol><li><s>quatro</s></li></ol>");
    expect(cleanInline("<p><u>Altura</u></p>")).toBe("<u>Altura</u>");
  });

  it.each([
    "<p>ok<script>alert(1)</script></p>",
    "<p>ok<style>*{}</style></p>",
    "<p>ok<img src=x onerror=alert(1)></p>",
    "<p>ok<svg onload=alert(1)></svg></p>",
    "<p>ok<iframe src=javascript:alert(1)></iframe></p>",
    "<p>ok<!-- <img src=x onerror=alert(1)> --></p>",
    '<p><a href="javascript:alert(1)">ok</a></p>',
  ])("remove %s", (html) => {
    expect(cleanBlocks(html)).toBe("<p>ok</p>");
  });

  it("não deixa marcação escapada virar tag", () => {
    expect(cleanBlocks("<p>&lt;img src=x onerror=alert(1)&gt;</p>")).toBe("<p>&lt;img src=x onerror=alert(1)&gt;</p>");
    expect(cleanBlocks("&lt;script&gt;alert(1)&lt;/script&gt;")).toBe("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  it("fecha as tags abertas e escapa o texto antigo, sem HTML", () => {
    expect(cleanBlocks("<p><strong>a")).toBe("<p><strong>a</strong></p>");
    expect(cleanBlocks("Antigo & simples: 2 < 3")).toBe("Antigo &amp; simples: 2 &lt; 3");
  });

  it("trata formatação sem texto como vazia", () => {
    expect(cleanBlocks("<p><strong> </strong></p>")).toBe("");
    expect(cleanInline("<b></b>")).toBe("");
  });
});

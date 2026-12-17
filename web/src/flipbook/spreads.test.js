import { describe, expect, it } from "vitest";

import { buildSpreads, chooseMode, fitPage, leadingPage, spreadOfPage, spreadShift, turnPlan } from "./spreads";

describe("espelhos do flipbook", () => {
  it("deixa a capa sozinha à direita e agrupa as páginas seguintes em pares", () => {
    expect(buildSpreads(6, "double")).toEqual([[null, 0], [1, 2], [3, 4], [5, null]]);
    expect(buildSpreads(5, "double")).toEqual([[null, 0], [1, 2], [3, 4]]);
  });

  it("usa uma página por vez no modo simples", () => {
    expect(buildSpreads(3, "single")).toEqual([[null, 0], [null, 1], [null, 2]]);
    expect(buildSpreads(0, "double")).toEqual([]);
  });

  it("encontra o espelho e a página principal", () => {
    const spreads = buildSpreads(6, "double");
    expect(spreadOfPage(spreads, 4)).toBe(2);
    expect(spreadOfPage(spreads, 99)).toBe(0);
    expect(leadingPage(spreads[0])).toBe(0);
    expect(leadingPage(spreads[2])).toBe(3);
  });

  it("vira a folha da direita para avançar e a da esquerda para voltar", () => {
    const spreads = buildSpreads(6, "double");
    expect(turnPlan(spreads, 1, 2, "double")).toEqual({
      forward: true, under: [1, 4], leaf: { side: "right", front: 2, back: 3 },
    });
    expect(turnPlan(spreads, 2, 1, "double")).toEqual({
      forward: false, under: [1, 4], leaf: { side: "left", front: 3, back: 2 },
    });
    expect(turnPlan(spreads, 0, 3, "double").leaf).toEqual({ side: "right", front: 0, back: 5 });
    expect(turnPlan(spreads, 1, 1, "double")).toBeNull();
  });

  it("centraliza capa e contracapa", () => {
    expect(spreadShift([null, 0], "double")).toBe(-0.5);
    expect(spreadShift([5, null], "double")).toBe(0.5);
    expect(spreadShift([1, 2], "double")).toBe(0);
    expect(spreadShift([null, 0], "single")).toBe(0);
  });

  it("mostra duas páginas retrato lado a lado, mas slides 16:9 um por vez", () => {
    expect(chooseMode(1400, 700)).toBe("double");
    expect(chooseMode(500, 900)).toBe("single");
    // Open book: two slides side by side on desktop, one at a time on phones.
    expect(chooseMode(1400, 700, 9 / 16)).toBe("double");
    expect(chooseMode(1000, 800, 9 / 16)).toBe("double");
    expect(chooseMode(390, 700, 9 / 16)).toBe("single");
    expect(fitPage(1600, 900, "single", 9 / 16)).toEqual({ width: 1600, height: 900 });
  });

  it("ajusta a página ao palco mantendo a proporção A4", () => {
    expect(fitPage(1000, 2000, "double")).toEqual({ width: 500, height: 707 });
    expect(fitPage(1000, 707, "double").width).toBe(499);
    expect(fitPage(400, 2000, "single").width).toBe(400);
  });
});

import assert from "node:assert/strict";
import test from "node:test";

import {
  EXAMPLE_STATE,
  calculate,
  convertScale,
  formatInput,
  formatShortfall,
  normalizeWeight,
  parseNumber,
  type CalculatorState,
} from "../lib/grades.ts";

function stateWith(scores: Record<string, string>): CalculatorState {
  return {
    ...EXAMPLE_STATE,
    items: EXAMPLE_STATE.items.map((item) => ({
      ...item,
      score: scores[item.id] ?? "",
    })),
  };
}

test("interpreta vírgula, ponto e pesos decimais ou percentuais", () => {
  assert.equal(parseNumber("7,5"), 7.5);
  assert.equal(parseNumber("7.5"), 7.5);
  assert.equal(parseNumber(""), null);
  assert.equal(normalizeWeight("0,3"), 30);
  assert.equal(normalizeWeight("30"), 30);
  assert.equal(normalizeWeight("1"), 100);
});

test("exemplo: três avaliações com pesos iguais, tudo pendente", () => {
  const calc = calculate(EXAMPLE_STATE);
  assert.equal(calc.status, "needs-score");
  assert.equal(Math.round(calc.totalWeight), 90);
  assert.equal(calc.earned, 0);
  assert.ok(Math.abs(calc.neededPoints - 6) < 1e-9);
  assert.ok(Math.abs((calc.neededPendingAverage ?? 0) - 6) < 1e-9);
  assert.ok(Math.abs(calc.ceiling - 10) < 1e-9);
  assert.equal(calc.items.length, 3);
  assert.equal(calc.pending.length, 3);
  for (const item of calc.items) {
    assert.ok(Math.abs(item.share - 1 / 3) < 1e-9);
  }
  assert.equal(calc.nextMin, 0);
  assert.equal(calc.items[0].required, 0);
  for (const item of calc.items.slice(1)) {
    assert.equal(item.required, null);
  }
});

test("calcula média atual, pontos garantidos e nota necessária", () => {
  const calc = calculate({
    ...EXAMPLE_STATE,
    items: [
      { id: "a", weight: "40", score: "8" },
      { id: "b", weight: "30", score: "6" },
      { id: "c", weight: "30", score: "" },
    ],
  });
  assert.ok(Math.abs(calc.earned - 5) < 1e-9);
  assert.ok(Math.abs((calc.currentAverage ?? 0) - 5 / 0.7) < 1e-9);
  assert.ok(Math.abs(calc.neededPoints - 1) < 1e-9);
  assert.ok(Math.abs((calc.neededPendingAverage ?? 0) - 1 / 0.3) < 1e-9);
  assert.ok(Math.abs(calc.ceiling - 8) < 1e-9);
  assert.equal(calc.status, "needs-score");
  assert.ok(Math.abs((calc.items[2].required ?? 0) - 1 / 0.3) < 1e-9);
});

test("normaliza pesos que não somam 100%", () => {
  const custom: CalculatorState = {
    ...EXAMPLE_STATE,
    items: [
      { id: "a", weight: "20", score: "10" },
      { id: "b", weight: "30", score: "0" },
    ],
  };
  const calc = calculate(custom);
  assert.equal(calc.totalWeight, 50);
  assert.ok(Math.abs(calc.earned - 4) < 1e-9);
  assert.ok(Math.abs((calc.currentAverage ?? 0) - 4) < 1e-9);
  assert.equal(calc.status, "missed");
});

test("detecta meta garantida e meta impossível", () => {
  const secured = calculate(
    stateWith({
      "ex-1": "10",
      "ex-2": "10",
      "ex-3": "10",
    }),
  );
  assert.equal(secured.status, "secured");

  const impossible: CalculatorState = {
    ...EXAMPLE_STATE,
    target: "10",
    items: [
      { id: "a", weight: "95", score: "0" },
      { id: "b", weight: "5", score: "" },
    ],
  };
  assert.equal(calculate(impossible).status, "impossible");
});

test("mostra o mínimo apenas na próxima da sequência", () => {
  const custom: CalculatorState = {
    ...EXAMPLE_STATE,
    items: [
      { id: "a", weight: "30", score: "8" },
      { id: "b", weight: "30", score: "" },
      { id: "c", weight: "40", score: "" },
    ],
  };
  const calc = calculate(custom);
  const pendentes = calc.items.filter((item) => !item.graded);
  assert.equal(pendentes.length, 2);
  assert.equal(calc.nextMin, 0);
  assert.equal(pendentes[0].required, 0);
  assert.equal(pendentes[1].required, null);
  assert.ok(Math.abs((calc.neededPendingAverage ?? 0) - 3.6 / 0.7) < 1e-9);
});

test("prevê o mínimo na próxima com as seguintes no máximo", () => {
  const custom: CalculatorState = {
    ...EXAMPLE_STATE,
    target: "8",
    items: [
      { id: "a", weight: "0,3", score: "8" },
      { id: "b", weight: "0,3", score: "8" },
      { id: "c", weight: "0,3", score: "" },
      { id: "d", weight: "0,1", score: "" },
    ],
  };
  const calc = calculate(custom);
  assert.ok(Math.abs((calc.nextMin ?? 0) - 2.2 / 0.3) < 1e-9);
  assert.ok(Math.abs((calc.neededPendingAverage ?? 0) - 8) < 1e-9);
  assert.equal(calc.items[2].required, calc.nextMin);
  assert.equal(calc.items[3].required, null);
});

test("troca a escala convertendo notas sem alterar pesos", () => {
  const converted = convertScale(stateWith({ "ex-1": "8" }), 100);
  assert.equal(converted.scale, 100);
  assert.equal(converted.items[0].score, "80");
  assert.equal(converted.items[0].weight, "0,3");
  assert.equal(calculate(converted).max, 100);
});

test("normaliza o separador decimal ao sair do campo", () => {
  assert.equal(formatInput("4.6"), "4,6");
  assert.equal(formatInput("0.3"), "0,3");
  assert.equal(formatInput("30"), "30");
  assert.equal(formatInput(""), "");
  assert.equal(formatInput("abc"), "abc");
});

test("nota negativa conta como zero e como nota lançada", () => {
  const custom: CalculatorState = {
    ...EXAMPLE_STATE,
    items: [
      { id: "a", weight: "50", score: "-2" },
      { id: "b", weight: "50", score: "" },
    ],
  };
  const calc = calculate(custom);
  assert.equal(calc.items[0].score, 0);
  assert.equal(calc.items[0].graded, true);
  assert.equal(calc.earned, 0);
  assert.equal(calc.pending.length, 1);
});

test("pluraliza a frase de pontos que faltam", () => {
  assert.equal(formatShortfall(1, 10), "Falta 1 ponto");
  assert.equal(formatShortfall(0.87, 10), "Faltam 0,87 pontos");
  assert.equal(formatShortfall(1, 10, true), "Faltou 1 ponto");
  assert.equal(formatShortfall(3, 10, true), "Faltaram 3 pontos");
});

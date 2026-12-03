import { evaluateFormula, FormulaError, parseFormula } from "../lib/formula";

describe("évaluateur de formules (sans eval)", () => {
  it("respecte les priorités et les parenthèses", () => {
    expect(evaluateFormula("1 + 2 * 3", {})).toBe(7);
    expect(evaluateFormula("(1 + 2) * 3", {})).toBe(9);
    expect(evaluateFormula("10 / 4 - 1", {})).toBe(1.5);
    expect(evaluateFormula("-2 * -(3 + 1)", {})).toBe(8);
  });
  it("utilise les variables", () => {
    expect(evaluateFormula("(budget * conv / 100 * 90) / budget", { budget: 100, conv: 4 })).toBeCloseTo(3.6);
  });
  it("division par zéro : NaN, pas d'exception", () => {
    expect(evaluateFormula("a / b", { a: 1, b: 0 })).toBeNaN();
  });
  it("refuse tout ce qui n'est pas autorisé", () => {
    for (const bad of ["alert(1)", "a; b", "a ** 2", "process.exit", "a[0]", "'x'", "(1 + 2", "1 +"]) {
      expect(() => evaluateFormula(bad, { a: 1, b: 1, alert: 1, process: 1 })).toThrow(FormulaError);
    }
    expect(() => evaluateFormula("x + 1", {})).toThrow(FormulaError);
  });
  it("compile une fois", () => {
    expect(parseFormula("a+b")).toEqual({
      kind: "bin",
      op: "+",
      left: { kind: "var", name: "a" },
      right: { kind: "var", name: "b" },
    });
  });
});

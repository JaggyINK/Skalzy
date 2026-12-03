import { type Expr, evaluateExpr, parseFormula } from "../../../lib/formula";
import type { SimulatorGame, SimulatorVariable } from "../../../types/content";

export type Values = Record<string, number>;

export function defaultValues(game: SimulatorGame): Values {
  return Object.fromEntries(game.variables.map((v) => [v.id, v.default]));
}

/** Aligne une valeur sur le pas du curseur et la borne dans [min, max] (sans bruit flottant). */
export function snapToStep(value: number, variable: SimulatorVariable): number {
  const { min, max, step } = variable;
  const clamped = Math.min(max, Math.max(min, value));
  if (step <= 0) return clamped;
  const snapped = min + Math.round((clamped - min) / step) * step;
  const decimals = (String(step).split(".")[1] ?? "").length;
  return Number(Math.min(max, snapped).toFixed(decimals));
}

export function isInTarget(result: number, target: SimulatorGame["target"]): boolean {
  return Number.isFinite(result) && result >= target.min && result <= target.max;
}

/** Compile la formule une fois ; renvoie une fonction d'évaluation (NaN si erreur). */
export function compileSimulator(game: SimulatorGame): (values: Values) => number {
  let ast: Expr | null = null;
  try {
    ast = parseFormula(game.formula);
  } catch {
    ast = null;
  }
  return (values) => {
    if (!ast) return NaN;
    try {
      return evaluateExpr(ast, values);
    } catch {
      return NaN;
    }
  };
}

/** Position (0–1) du résultat sur la jauge : la cible est centrée, l'échelle couvre la plage atteignable. */
export function gaugeRatio(result: number, scaleMin: number, scaleMax: number): number {
  if (!Number.isFinite(result) || scaleMax <= scaleMin) return 0;
  return Math.min(1, Math.max(0, (result - scaleMin) / (scaleMax - scaleMin)));
}

/** Estime la plage de résultats possibles en évaluant les combinaisons extrêmes des curseurs. */
export function resultRange(game: SimulatorGame): { min: number; max: number } {
  const evaluate = compileSimulator(game);
  let min = Infinity;
  let max = -Infinity;
  const n = game.variables.length;
  for (let mask = 0; mask < 1 << n; mask++) {
    const values: Values = {};
    game.variables.forEach((v, i) => (values[v.id] = mask & (1 << i) ? v.max : v.min));
    const r = evaluate(values);
    if (Number.isFinite(r)) {
      min = Math.min(min, r);
      max = Math.max(max, r);
    }
  }
  const d = evaluate(defaultValues(game));
  if (Number.isFinite(d)) {
    min = Math.min(min, d);
    max = Math.max(max, d);
  }
  if (!Number.isFinite(min)) return { min: 0, max: 1 };
  return { min, max: max === min ? min + 1 : max };
}

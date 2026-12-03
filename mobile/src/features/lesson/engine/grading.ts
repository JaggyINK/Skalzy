import type {
  CalcExercise,
  ChoiceExercise,
  Exercise,
  MatchExercise,
  OrderExercise,
  TrueFalseExercise,
} from "../../../types/content";

/** Réponse de l'utilisateur, indépendante de l'ordre d'affichage. */
export type ExerciseResponse =
  | { kind: "choice"; text: string }
  | { kind: "boolean"; value: boolean }
  | { kind: "order"; items: string[] }
  | { kind: "match"; pairs: [string, string][] }
  | { kind: "number"; raw: string };

export interface GradeResult {
  correct: boolean;
  /** Bonne réponse lisible, affichée dans la feuille d'erreur. */
  solution: string;
}

const normalize = (text: string) => text.trim().replace(/\s+/g, " ");

export function correctChoiceText(exercise: ChoiceExercise): string {
  return exercise.choices[exercise.answer];
}

export function gradeChoice(exercise: ChoiceExercise, chosenText: string): boolean {
  return normalize(chosenText) === normalize(correctChoiceText(exercise));
}

export function gradeTrueFalse(exercise: TrueFalseExercise, value: boolean): boolean {
  return exercise.answer === value;
}

/** Compare par le texte : deux items identiques sont interchangeables. */
export function gradeOrder(exercise: OrderExercise, items: readonly string[]): boolean {
  return (
    items.length === exercise.items.length &&
    items.every((item, i) => normalize(item) === normalize(exercise.items[i]))
  );
}

const pairKey = ([left, right]: readonly [string, string]) => `${normalize(left)}\u0000${normalize(right)}`;

/**
 * Compare les paires par leur texte (multiensemble), jamais par position.
 * Une même valeur de droite peut donc être associée à plusieurs valeurs de gauche.
 */
export function gradeMatch(exercise: MatchExercise, pairs: readonly (readonly [string, string])[]): boolean {
  if (pairs.length !== exercise.pairs.length) return false;
  const expected = new Map<string, number>();
  for (const pair of exercise.pairs) {
    const key = pairKey(pair);
    expected.set(key, (expected.get(key) ?? 0) + 1);
  }
  for (const pair of pairs) {
    const key = pairKey(pair);
    const remaining = expected.get(key) ?? 0;
    if (remaining === 0) return false;
    expected.set(key, remaining - 1);
  }
  return true;
}

/** Une paire donnée est-elle valide (existe dans la solution) ? Utile pour colorer chaque paire. */
export function isValidPair(exercise: MatchExercise, pair: readonly [string, string]): boolean {
  const key = pairKey(pair);
  return exercise.pairs.some((p) => pairKey(p) === key);
}

/**
 * Lit un nombre saisi au clavier : accepte la virgule ou le point décimal,
 * les espaces (y compris insécables) comme séparateurs de milliers, et un signe.
 * Renvoie null si la saisie n'est pas un nombre.
 */
export function parseNumber(raw: string): number | null {
  const cleaned = raw.replace(/[\s  ]/g, "").replace(",", ".");
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

export function gradeCalc(exercise: CalcExercise, raw: string): boolean {
  const value = parseNumber(raw);
  if (value === null) return false;
  const tolerance = Math.max(exercise.tolerance ?? 0, 0);
  // Petit epsilon pour absorber les erreurs d'arrondi flottant (0.1 + 0.2…).
  return Math.abs(value - exercise.answer) <= tolerance + 1e-9;
}

export function formatNumber(value: number): string {
  return value.toLocaleString("fr-FR", { maximumFractionDigits: 4 });
}

export function formatCalcSolution(exercise: CalcExercise): string {
  const unit = exercise.unit ? ` ${exercise.unit}` : "";
  return `${formatNumber(exercise.answer)}${unit}`;
}

export function solutionText(exercise: Exercise): string {
  switch (exercise.type) {
    case "mcq":
    case "fill_blank":
    case "scenario":
      return correctChoiceText(exercise);
    case "true_false":
      return exercise.answer ? "Vrai" : "Faux";
    case "order":
      return exercise.items.map((item, i) => `${i + 1}. ${item}`).join("\n");
    case "match":
      return exercise.pairs.map(([left, right]) => `${left} → ${right}`).join("\n");
    case "calc":
      return formatCalcSolution(exercise);
  }
}

/** Point d'entrée unique : corrige une réponse, quel que soit le type d'exercice. */
export function gradeExercise(exercise: Exercise, response: ExerciseResponse): GradeResult {
  const solution = solutionText(exercise);
  const correct = (() => {
    switch (exercise.type) {
      case "mcq":
      case "fill_blank":
      case "scenario":
        return response.kind === "choice" && gradeChoice(exercise, response.text);
      case "true_false":
        return response.kind === "boolean" && gradeTrueFalse(exercise, response.value);
      case "order":
        return response.kind === "order" && gradeOrder(exercise, response.items);
      case "match":
        return response.kind === "match" && gradeMatch(exercise, response.pairs);
      case "calc":
        return response.kind === "number" && gradeCalc(exercise, response.raw);
    }
  })();
  return { correct, solution };
}

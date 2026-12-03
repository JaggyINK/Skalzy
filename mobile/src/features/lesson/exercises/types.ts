import type { Exercise } from "../../../types/content";
import type { ExerciseResponse, GradeResult } from "../engine/grading";

export interface ExerciseProps<E extends Exercise> {
  exercise: E;
  /** Réponse complète, ou null tant que l'utilisateur n'a pas fini de répondre. */
  onChange: (response: ExerciseResponse | null) => void;
  /** Résultat après VÉRIFIER : l'exercice est alors figé et colore les réponses. */
  result: GradeResult | null;
}

export const EXERCISE_TITLES: Record<Exercise["type"], string> = {
  mcq: "Choisis la bonne réponse",
  true_false: "Vrai ou faux ?",
  fill_blank: "Complète la phrase",
  order: "Remets dans l'ordre",
  match: "Associe les paires",
  scenario: "Mise en situation",
  calc: "À tes calculs",
};

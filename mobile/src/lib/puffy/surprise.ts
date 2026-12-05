// Question surprise de Puffy : une question simple (QCM ou vrai/faux) tirée au hasard dans le module en cours.
import type { Exercise, McqExercise, Module, TrueFalseExercise } from "../../types/content";

export type SurpriseExercise = McqExercise | TrueFalseExercise;

export interface SurpriseQuestion {
  exercise: SurpriseExercise;
  prompt: string;
  /** Choix affichés (mélangés pour un QCM ; « Vrai » puis « Faux »). */
  choices: string[];
  /** Index de la bonne réponse dans `choices`. */
  answer: number;
}

const isSimple = (e: Exercise): e is SurpriseExercise => e.type === "mcq" || e.type === "true_false";

/** Questions possibles d'un module : celles de toutes ses leçons (et de son quiz final). */
export function surprisePool(module: Module): SurpriseExercise[] {
  const fromLessons = module.lessons.flatMap((l) => l.exercises);
  const fromQuiz = module.finalQuiz?.exercises ?? [];
  return [...fromLessons, ...fromQuiz].filter(isSimple);
}

export function pickSurprise(module: Module, random: () => number = Math.random): SurpriseQuestion | null {
  const pool = surprisePool(module);
  if (pool.length === 0) return null;
  const exercise = pool[Math.floor(random() * pool.length)];
  if (exercise.type === "true_false") {
    return { exercise, prompt: exercise.statement, choices: ["Vrai", "Faux"], answer: exercise.answer ? 0 : 1 };
  }
  const order = exercise.choices.map((_, i) => i).sort(() => random() - 0.5);
  return { exercise, prompt: exercise.prompt, choices: order.map((i) => exercise.choices[i]), answer: order.indexOf(exercise.answer) };
}

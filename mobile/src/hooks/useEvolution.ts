import { MODULES } from "../lib/content";
import { type EvolutionStage, evolutionStage, nextEvolution } from "../lib/puffy/evolution";
import { useProgress } from "../store/progressStore";

/** Nombre total de leçons du programme (calculé une fois). */
export const TOTAL_LESSONS = MODULES.reduce((n, m) => n + m.lessons.length, 0);
const LESSON_IDS = new Set(MODULES.flatMap((m) => m.lessons.map((l) => l.id)));

/** Leçons du programme terminées (les identifiants inconnus ne comptent pas). */
export function useLessonsDone(): number {
  return useProgress((s) => Object.keys(s.completedLessons).filter((id) => LESSON_IDS.has(id)).length);
}

/** Forme évoluée de Puffy pour l'utilisateur. */
export function useEvolutionStage(): EvolutionStage {
  return evolutionStage(useLessonsDone(), TOTAL_LESSONS);
}

export function useNextEvolution() {
  return nextEvolution(useLessonsDone(), TOTAL_LESSONS);
}

import { MODULES } from "../lib/content";
import { type EvolutionStage, evolutionStage, GUEST_MAX_STAGE, nextEvolution } from "../lib/puffy/evolution";
import { TEST_TOOLS_ENABLED } from "../lib/testTools";
import { useAccount } from "../store/accountStore";
import { useProgress } from "../store/progressStore";
import { usePuffy } from "../store/puffyStore";

/** Nombre total de leçons du programme (calculé une fois). */
export const TOTAL_LESSONS = MODULES.reduce((n, m) => n + m.lessons.length, 0);
const LESSON_IDS = new Set(MODULES.flatMap((m) => m.lessons.map((l) => l.id)));

/** Leçons du programme terminées (les identifiants inconnus ne comptent pas). */
export function useLessonsDone(): number {
  return useProgress((s) => Object.keys(s.completedLessons).filter((id) => LESSON_IDS.has(id)).length);
}

/** Forme évoluée de Puffy pour l'utilisateur. */
/** Forme que les leçons permettraient, sans la limite des invités. */
export function useEarnedStage(): EvolutionStage {
  return evolutionStage(useLessonsDone(), TOTAL_LESSONS);
}

export function useEvolutionStage(): EvolutionStage {
  const earned = useEarnedStage();
  const signedIn = useAccount((s) => s.userId !== null);
  const real = signedIn ? earned : (Math.min(earned, GUEST_MAX_STAGE) as EvolutionStage);
  const preview = usePuffy((s) => s.previewStage);
  return TEST_TOOLS_ENABLED && preview !== null ? (Math.min(4, Math.max(0, preview)) as EvolutionStage) : real;
}

export function useNextEvolution() {
  return nextEvolution(useLessonsDone(), TOTAL_LESSONS);
}

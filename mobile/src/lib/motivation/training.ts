// Entraînement libre : répétition espacée simple. Chaque exercice déjà vu a une échéance :
//   - raté n fois : dernière erreur + 24 h / 2^(n-1) (au moins 1 h) -> plus il est raté, plus il revient tôt ;
//   - jamais raté : dernière fois vu + 3 jours (puis 7 jours s'il a été réussi à l'entraînement).
// On prend les échéances les plus anciennes d'abord (les plus en retard), puis les plus ratés.
import type { MissedExercise } from "../gamification";

export const TRAINING_SIZE = 5;
const HOUR_MS = 3_600_000;
export const MISSED_BASE_INTERVAL_MS = 24 * HOUR_MS;
export const MISSED_MIN_INTERVAL_MS = HOUR_MS;
export const SEEN_INTERVAL_MS = 3 * 24 * HOUR_MS;
export const PRACTICED_INTERVAL_MS = 7 * 24 * HOUR_MS;

/** XP et gemmes réduits par rapport à une leçon. */
export const TRAINING_XP_PER_CORRECT = 2;
export const TRAINING_GEMS_PASSED = 3;
export const TRAINING_GEMS_DONE = 1;
export const TRAINING_PASS_CORRECT = 4;

export interface TrainingCandidate {
  id: string;
  /** Première fois vu (fin de la leçon), en ms. */
  seenAt: number;
  missed?: MissedExercise;
  /** Dernière bonne réponse à l'entraînement ou en révision (ms). */
  practicedAt?: number;
}

export function missedInterval(count: number): number {
  const n = Math.max(1, Math.floor(count));
  return Math.max(MISSED_MIN_INTERVAL_MS, MISSED_BASE_INTERVAL_MS / 2 ** (n - 1));
}

/** Échéance de révision d'un exercice (ms). */
export function dueAt(candidate: TrainingCandidate): number {
  if (candidate.missed) return candidate.missed.lastMissedAt + missedInterval(candidate.missed.count);
  if (candidate.practicedAt !== undefined && candidate.practicedAt >= candidate.seenAt) {
    return candidate.practicedAt + PRACTICED_INTERVAL_MS;
  }
  return candidate.seenAt + SEEN_INTERVAL_MS;
}

/** Ordre d'entraînement : échéance la plus ancienne, puis le plus raté, puis l'id (stable). */
export function orderForTraining<T extends TrainingCandidate>(candidates: readonly T[]): T[] {
  return [...candidates].sort(
    (a, b) => dueAt(a) - dueAt(b) || (b.missed?.count ?? 0) - (a.missed?.count ?? 0) || a.id.localeCompare(b.id),
  );
}

export function pickTraining<T extends TrainingCandidate>(candidates: readonly T[], size = TRAINING_SIZE): T[] {
  return orderForTraining(candidates).slice(0, size);
}

export interface TrainingRewards {
  xp: number;
  gems: number;
  passed: boolean;
}

export function trainingRewards(correct: number): TrainingRewards {
  const ok = Math.max(0, Math.floor(correct));
  const passed = ok >= TRAINING_PASS_CORRECT;
  return { xp: ok * TRAINING_XP_PER_CORRECT, gems: passed ? TRAINING_GEMS_PASSED : TRAINING_GEMS_DONE, passed };
}

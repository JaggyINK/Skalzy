// Gel et réparation de série : règles pures.
//
// - Gel : chaque journée manquée consomme un gel au lieu de casser la série (la série ne grandit pas ces
//   jours-là). S'il n'y a pas assez de gels pour couvrir TOUS les jours manqués, la série est perdue et les
//   gels sont gardés (ils n'auraient servi à rien).
// - Réparation : dans les 48 h qui suivent la perte d'une série d'au moins 3 jours, on peut la réparer
//   (400 gemmes, gratuit avec Pro). Les jours manqués comptent alors comme protégés.
import type { Streak } from "../gamification";
import { addDays, dayKey, dayRange, daysBetween, startOfDay } from "./days";

export const REPAIR_COST = 400;
export const REPAIR_WINDOW_MS = 48 * 3_600_000;
export const REPAIR_MIN_STREAK = 3;
/** Jours protégés gardés pour le calendrier. */
const MAX_PROTECTED_DAYS = 120;

export interface StreakLoss {
  /** Série perdue. */
  count: number;
  /** Dernier jour actif de la série perdue. */
  lastDay: string;
  /** Moment où la série s'est cassée : minuit à la fin du 1er jour manqué (ms). */
  brokeAt: number;
}

export interface StreakGuard {
  streak: Streak;
  freezes: number;
  /** Jours couverts par un gel ou une réparation (calendrier). */
  protectedDays: string[];
  loss: StreakLoss | null;
}

export type StreakEvent = { kind: "frozen"; days: string[]; freezesLeft: number } | { kind: "lost"; count: number; brokeAt: number };

export interface StreakSettle {
  guard: StreakGuard;
  event: StreakEvent | null;
}

const keepRecent = (days: string[]) => [...new Set(days)].sort().slice(-MAX_PROTECTED_DAYS);

/**
 * Applique les jours manqués depuis le dernier jour actif (au retour dans l'app ou avant une activité).
 * Idempotent : un deuxième appel le même jour ne change rien.
 */
export function settleStreak(guard: StreakGuard, now: Date): StreakSettle {
  const { streak } = guard;
  if (!streak.lastDay || streak.count <= 0) return { guard, event: null };
  const today = dayKey(now);
  const missed = daysBetween(streak.lastDay, today) - 1;
  if (missed <= 0) return { guard, event: null };
  if (guard.loss?.lastDay === streak.lastDay) return { guard, event: null }; // perte déjà constatée

  const firstMissed = addDays(streak.lastDay, 1);
  const yesterday = addDays(today, -1);
  if (guard.freezes >= missed) {
    const days = dayRange(firstMissed, yesterday);
    const freezes = guard.freezes - missed;
    return {
      guard: {
        ...guard,
        streak: { count: streak.count, lastDay: yesterday },
        freezes,
        protectedDays: keepRecent([...guard.protectedDays, ...days]),
      },
      event: { kind: "frozen", days, freezesLeft: freezes },
    };
  }
  const brokeAt = startOfDay(addDays(firstMissed, 1));
  return {
    guard: { ...guard, loss: { count: streak.count, lastDay: streak.lastDay, brokeAt } },
    event: { kind: "lost", count: streak.count, brokeAt },
  };
}

/** Millisecondes restantes pour réparer (null si impossible). */
export function repairMsLeft(loss: StreakLoss | null, now: number): number | null {
  if (!loss || loss.count < REPAIR_MIN_STREAK) return null;
  if (now < loss.brokeAt) return null;
  const left = loss.brokeAt + REPAIR_WINDOW_MS - now;
  return left > 0 ? left : null;
}

export function canRepair(loss: StreakLoss | null, now: number): boolean {
  return repairMsLeft(loss, now) !== null;
}

export function repairCost(isPro: boolean): number {
  return isPro ? 0 : REPAIR_COST;
}

/**
 * Série réparée : la série perdue reprend, prolongée par ce qui a été fait depuis (s'il y a eu des leçons
 * après la perte), et les jours manqués deviennent « protégés ». Renvoie null si la fenêtre est fermée.
 */
export function repairStreak(guard: StreakGuard, now: Date): StreakGuard | null {
  const { loss, streak } = guard;
  if (!loss || !canRepair(loss, now.getTime())) return null;
  const today = dayKey(now);
  const yesterday = addDays(today, -1);
  const restartedSince =
    streak.lastDay !== null && streak.lastDay > loss.lastDay && (streak.lastDay === today || streak.lastDay === yesterday);
  let next: Streak;
  let gapEnd: string;
  if (restartedSince && streak.lastDay) {
    next = { count: loss.count + streak.count, lastDay: streak.lastDay };
    gapEnd = addDays(streak.lastDay, -streak.count);
  } else {
    next = { count: loss.count, lastDay: yesterday };
    gapEnd = yesterday;
  }
  const gap = dayRange(addDays(loss.lastDay, 1), gapEnd);
  return { ...guard, streak: next, loss: null, protectedDays: keepRecent([...guard.protectedDays, ...gap]) };
}

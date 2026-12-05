import { useMemo } from "react";

import { useNow } from "../../hooks/useNow";
import { MODULES } from "../../lib/content";
import { trophyMetrics } from "../../lib/motivation/metrics";
import {
  accuracyPercent,
  activeDaySet,
  completedModulesCount,
  lastDaysXp,
  monthCalendar,
} from "../../lib/motivation/stats";
import type { TrophyMetrics } from "../../lib/motivation/trophies";
import { useEntitlements } from "../../store/entitlementsStore";
import { useProgress } from "../../store/progressStore";
import { usePuffy } from "../../store/puffyStore";

const MODULE_IDS = MODULES.map((m) => m.id);
export const MODULE_TOTAL = MODULE_IDS.length;

/** Métriques des trophées (progression + filleuls). */
export function useTrophyMetrics(): TrophyMetrics {
  const xp = useProgress((s) => s.xp);
  const streakCount = useProgress((s) => s.streak.count);
  const learning = useProgress((s) => s.learning);
  const completedLessons = useProgress((s) => s.completedLessons);
  const completedGames = useProgress((s) => s.completedGames);
  const passedQuizzes = useProgress((s) => s.passedQuizzes);
  const referrals = useEntitlements((s) => s.creditedReferrals);
  const activeDays = useProgress((s) => s.activeDays);
  const xpByDay = useProgress((s) => s.xpByDay);
  const outfits = useProgress((s) => s.outfits.length);
  const puffy = usePuffy((s) => s.care);
  // Mêmes entrées que l'évaluation des trophées (services/motivation/session.ts).
  return useMemo(
    () =>
      trophyMetrics({
        xp,
        streakCount,
        learning,
        completedLessons,
        completedGames,
        passedQuizzes,
        moduleIds: MODULE_IDS,
        referrals,
        modules: MODULES,
        activeDays,
        xpByDay,
        outfits,
        puffy,
      }),
    [xp, streakCount, learning, completedLessons, completedGames, passedQuizzes, referrals, activeDays, xpByDay, outfits, puffy],
  );
}

/** Données de l'écran Stats. */
export function useLearningOverview() {
  const now = useNow(60_000);
  const xpByDay = useProgress((s) => s.xpByDay);
  const activeDays = useProgress((s) => s.activeDays);
  const protectedDays = useProgress((s) => s.protectedDays);
  const learning = useProgress((s) => s.learning);
  const passedQuizzes = useProgress((s) => s.passedQuizzes);
  const streak = useProgress((s) => s.streak.count);
  return useMemo(() => {
    const date = new Date(now);
    const week = lastDaysXp(xpByDay, date, 7);
    return {
      date,
      week,
      weekTotal: week.reduce((sum, d) => sum + d.xp, 0),
      calendar: monthCalendar(date, activeDaySet(xpByDay, activeDays), new Set(protectedDays)),
      accuracy: accuracyPercent(learning),
      studyMs: learning.studyMs,
      modulesDone: completedModulesCount(passedQuizzes, MODULE_IDS),
      bestStreak: Math.max(learning.bestStreak, streak),
    };
  }, [now, xpByDay, activeDays, protectedDays, learning, passedQuizzes, streak]);
}

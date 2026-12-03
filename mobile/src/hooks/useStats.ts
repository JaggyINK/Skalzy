import { useMemo } from "react";

import { dailyXpGoal, dayKey, displayStreak, levelInfo, msUntilNextHeart, normalizeHearts } from "../lib/gamification";
import { useProgress } from "../store/progressStore";
import { useSettings } from "../store/settingsStore";
import { useNow } from "./useNow";

/** Statistiques affichées dans les en-têtes (série, XP, cœurs, niveau, objectif du jour). */
export function useStats() {
  const now = useNow();
  const xp = useProgress((s) => s.xp);
  const streak = useProgress((s) => s.streak);
  const hearts = useProgress((s) => s.hearts);
  const xpByDay = useProgress((s) => s.xpByDay);
  const dailyMinutes = useSettings((s) => s.dailyMinutes);

  return useMemo(() => {
    const date = new Date(now);
    const shownStreak = displayStreak(streak, date);
    return {
      xp,
      level: levelInfo(xp),
      streak: shownStreak,
      /** La série affichée est retombée à 0 alors qu'il y en avait une. */
      streakLost: shownStreak === 0 && streak.count > 0,
      hearts: normalizeHearts(hearts, now).count,
      nextHeartMs: msUntilNextHeart(hearts, now),
      xpToday: xpByDay[dayKey(date)] ?? 0,
      dailyGoal: dailyXpGoal(dailyMinutes),
    };
  }, [now, xp, streak, hearts, xpByDay, dailyMinutes]);
}

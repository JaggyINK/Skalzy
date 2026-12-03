// Métriques des trophées, calculées à partir de la progression (fonction pure).
import type { GameRecord, LessonRecord } from "../../store/progressStore";
import type { LearningStats } from "./stats";
import { completedModulesCount } from "./stats";
import type { TrophyMetrics } from "./trophies";

export interface MetricsInput {
  xp: number;
  streakCount: number;
  learning: Pick<LearningStats, "bestStreak" | "reviewsDone">;
  completedLessons: Readonly<Record<string, LessonRecord>>;
  completedGames: Readonly<Record<string, GameRecord>>;
  passedQuizzes: Readonly<Record<string, unknown>>;
  moduleIds: readonly string[];
  referrals: number;
}

export function trophyMetrics(input: MetricsInput): TrophyMetrics {
  return {
    streak: Math.max(input.learning.bestStreak, input.streakCount),
    xp: input.xp,
    modules: completedModulesCount(input.passedQuizzes, input.moduleIds),
    perfectGames: Object.values(input.completedGames).filter((g) => g.bestScore >= 1).length,
    perfectLessons: Object.values(input.completedLessons).filter((l) => l.bestMistakes === 0).length,
    reviews: input.learning.reviewsDone,
    referrals: Math.max(0, input.referrals),
  };
}

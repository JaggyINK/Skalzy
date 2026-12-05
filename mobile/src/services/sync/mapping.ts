// Correspondance store local <-> lignes SQL (docs/supabase-setup.md, « Correspondance avec progressStore »).
// Fonctions pures : aucune dépendance à Supabase ni à React Native.
import { type Hearts, MAX_HEARTS, type MissedExercise } from "../../lib/gamification";
import type { GameRecord, LessonRecord, LocalOnlyProgressKey, ProgressData, QuizRecord } from "../../store/progressStore";
import type {
  DailyXpRow,
  GameCompletionRow,
  LessonCompletionRow,
  MissedExerciseRow,
  ModuleStartRow,
  QuizResultRow,
  UserStatsRow,
  UserStatsUpdate,
} from "../supabase/types";

/**
 * Partie de la progression synchronisée : tout sauf energyUntil (lu sur le serveur) et les données de
 * motivation encore locales (gemmes, gels, quêtes, trophées, tenues, stats : voir README).
 */
export type SyncedProgress = Omit<ProgressData, "energyUntil" | LocalOnlyProgressKey>;

const toIso = (ms: number) => new Date(ms).toISOString();
export const toMs = (value: string | null | undefined): number | null => {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
};

/** Score 0..1 arrondi comme la colonne numeric(4,3). */
export const roundScore = (score: number | string): number => {
  const n = Math.min(1, Math.max(0, Number(score) || 0));
  return Math.round(n * 1000) / 1000;
};

export const lessonToRow = (userId: string, lessonId: string, record: LessonRecord): LessonCompletionRow => ({
  user_id: userId,
  lesson_id: lessonId,
  completed_at: record.completedAt,
  best_mistakes: Math.max(0, Math.round(record.bestMistakes)),
});

export const quizToRow = (userId: string, moduleId: string, record: QuizRecord): QuizResultRow => ({
  user_id: userId,
  module_id: moduleId,
  passed_at: record.passedAt,
  best_score: roundScore(record.score),
});

export const gameToRow = (userId: string, gameId: string, record: GameRecord): GameCompletionRow => ({
  user_id: userId,
  game_id: gameId,
  completed_at: record.completedAt,
  best_score: roundScore(record.bestScore),
});

export const dailyXpToRow = (userId: string, day: string, xp: number): DailyXpRow => ({
  user_id: userId,
  day,
  xp: Math.max(0, Math.round(xp)),
});

export const missedToRow = (userId: string, exerciseId: string, missed: MissedExercise): MissedExerciseRow => ({
  user_id: userId,
  exercise_id: exerciseId,
  miss_count: Math.max(1, Math.round(missed.count)),
  last_missed_at: toIso(missed.lastMissedAt),
});

/**
 * Modules démarrés : l'ordre local devient `started_at`. Les dates sont espacées d'1 ms pour garder l'ordre ;
 * le trigger serveur garde la plus ancienne, donc renvoyer la ligne plus tard ne change rien.
 */
export const modulesToRows = (userId: string, moduleIds: string[], now: number): ModuleStartRow[] =>
  moduleIds.map((moduleId, i) => ({ user_id: userId, module_id: moduleId, started_at: toIso(now + i) }));

/**
 * Vies locales -> colonnes serveur. Le stock local = vies naturelles (0 à 5) + vies achetées.
 * Le client ne peut JAMAIS ajouter de vies achetées (privilège serveur, webhook) : on part du stock
 * serveur et seules les vies réellement perdues depuis sont retirées, les achetées en premier.
 * Ex. serveur 2 + 5 achetées, local 7 -> 2 + 5 (rien de perdu) ; local 4 -> 0 + 4.
 */
export function heartsToStats(
  hearts: Hearts,
  serverExtraLives: number,
  serverLives: number = MAX_HEARTS,
): Pick<UserStatsUpdate, "lives" | "extra_lives" | "lives_updated_at"> {
  const count = Math.max(0, Math.floor(hearts.count));
  const serverExtra = Math.max(0, serverExtraLives);
  const lost = Math.max(0, Math.max(0, serverLives) + serverExtra - count);
  const extra = Math.max(0, serverExtra - lost);
  return {
    lives: Math.min(MAX_HEARTS, count - extra),
    extra_lives: extra,
    lives_updated_at: toIso(hearts.updatedAt),
  };
}

/** Colonnes serveur -> vies locales. */
export const statsToHearts = (stats: Pick<UserStatsRow, "lives" | "extra_lives" | "lives_updated_at">): Hearts => ({
  count: Math.max(0, stats.lives) + Math.max(0, stats.extra_lives),
  updatedAt: toMs(stats.lives_updated_at) ?? Date.now(),
});

/** Ligne user_stats complète décrite par la progression locale. */
export function progressToStats(progress: SyncedProgress, serverExtraLives: number, serverLives?: number): UserStatsUpdate {
  return {
    xp: Math.max(0, Math.round(progress.xp)),
    streak_count: progress.streak.count,
    streak_last_day: progress.streak.lastDay,
    ...heartsToStats(progress.hearts, serverExtraLives, serverLives),
    review_day: progress.reviewLog.day,
    review_count: Math.min(3, Math.max(0, progress.reviewLog.count)),
    last_module_id: progress.lastModuleId,
  };
}

export interface ProgressRows {
  stats: UserStatsUpdate;
  lessons: LessonCompletionRow[];
  modules: ModuleStartRow[];
  quizzes: QuizResultRow[];
  games: GameCompletionRow[];
  dailyXp: DailyXpRow[];
  missed: MissedExerciseRow[];
}

/** Toute la progression locale sous forme de lignes SQL (upsert idempotent). */
export function progressToRows(userId: string, progress: SyncedProgress, now: number, serverExtraLives = 0): ProgressRows {
  return {
    stats: progressToStats(progress, serverExtraLives),
    lessons: Object.entries(progress.completedLessons).map(([id, r]) => lessonToRow(userId, id, r)),
    modules: modulesToRows(userId, progress.startedModules, now),
    quizzes: Object.entries(progress.passedQuizzes).map(([id, r]) => quizToRow(userId, id, r)),
    games: Object.entries(progress.completedGames).map(([id, r]) => gameToRow(userId, id, r)),
    dailyXp: Object.entries(progress.xpByDay).map(([day, xp]) => dailyXpToRow(userId, day, xp)),
    missed: Object.entries(progress.missedExercises).map(([id, m]) => missedToRow(userId, id, m)),
  };
}

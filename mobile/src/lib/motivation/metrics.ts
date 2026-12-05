// Métriques des trophées, calculées à partir de la progression (fonction pure).
import type { GameRecord, LessonRecord, QuizRecord } from "../../store/progressStore";
import type { ParcoursId } from "../../types/content";
import type { LearningStats } from "./stats";
import { completedModulesCount } from "./stats";
import type { TrophyMetrics } from "./trophies";

export interface MetricsInput {
  xp: number;
  streakCount: number;
  learning: Pick<LearningStats, "bestStreak" | "reviewsDone" | "studyMs" | "firstTryCorrect">;
  completedLessons: Readonly<Record<string, LessonRecord>>;
  completedGames: Readonly<Record<string, GameRecord>>;
  passedQuizzes: Readonly<Record<string, Pick<QuizRecord, "score">>>;
  moduleIds: readonly string[];
  referrals: number;
  /** Modules du programme : leçons et étape (parcours) de chacun. */
  modules?: readonly { id: string; parcours: ParcoursId; lessons: readonly { id: string }[] }[];
  activeDays?: readonly string[];
  xpByDay?: Readonly<Record<string, number>>;
  outfits?: number;
  /** Soins de Puffy (puffyStore). */
  puffy?: { fedDays: number; bestFedStreak: number; pets: number; plays: number; surprisesCorrect: number; surprisesAnswered: number };
}

const PARCOURS_IDS: readonly ParcoursId[] = ["demarrer", "trouver", "construire", "vendre", "ia"];

/** Heure, jour de semaine et jour (local) d'une date ISO ; null si illisible. */
function local(iso: string): { hour: number; weekday: number; day: string } | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return { hour: d.getHours(), weekday: d.getDay(), day };
}

export function trophyMetrics(input: MetricsInput): TrophyMetrics {
  const lessons = Object.values(input.completedLessons);
  const times = lessons.flatMap((l) => {
    const t = local(l.completedAt);
    return t ? [t] : [];
  });
  const perDay = new Map<string, number>();
  for (const t of times) perDay.set(t.day, (perDay.get(t.day) ?? 0) + 1);
  const modules = input.modules ?? [];
  const parcoursDone = (id: ParcoursId) => modules.filter((m) => m.parcours === id && m.id in input.passedQuizzes).length;
  const parcours = Object.fromEntries(PARCOURS_IDS.map((id) => [`parcours:${id}`, parcoursDone(id)])) as Record<`parcours:${ParcoursId}`, number>;

  return {
    streak: Math.max(input.learning.bestStreak, input.streakCount),
    xp: input.xp,
    modules: completedModulesCount(input.passedQuizzes, input.moduleIds),
    perfectGames: Object.values(input.completedGames).filter((g) => g.bestScore >= 1).length,
    perfectLessons: lessons.filter((l) => l.bestMistakes === 0).length,
    reviews: input.learning.reviewsDone,
    referrals: Math.max(0, input.referrals),
    lessons: lessons.length,
    games: Object.keys(input.completedGames).length,
    activeDays: input.activeDays?.length ?? 0,
    studyMinutes: Math.floor((input.learning.studyMs ?? 0) / 60_000),
    firstTry: input.learning.firstTryCorrect ?? 0,
    perfectQuizzes: Object.values(input.passedQuizzes).filter((q) => q.score >= 1).length,
    earlyLessons: times.filter((t) => t.hour < 8).length,
    lateLessons: times.filter((t) => t.hour >= 22).length,
    weekendLessons: times.filter((t) => t.weekday === 0 || t.weekday === 6).length,
    bestDayLessons: Math.max(0, ...perDay.values()),
    bestDayXp: Math.max(0, ...Object.values(input.xpByDay ?? {})),
    modulesStarted: modules.filter((m) => m.lessons.some((l) => l.id in input.completedLessons)).length,
    outfits: input.outfits ?? 0,
    puffyFed: input.puffy?.fedDays ?? 0,
    puffyFedStreak: input.puffy?.bestFedStreak ?? 0,
    puffyPets: input.puffy?.pets ?? 0,
    puffyPlays: input.puffy?.plays ?? 0,
    surpriseCorrect: input.puffy?.surprisesCorrect ?? 0,
    surpriseAnswered: input.puffy?.surprisesAnswered ?? 0,
    ...parcours,
  };
}

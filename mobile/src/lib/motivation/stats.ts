// Statistiques de l'apprenant : calculs purs (XP de la semaine, calendrier de série, précision, temps).
import { addDays, dayKey, dayRange } from "./days";

export interface LearningStats {
  /** Exercices vus pour la 1re fois dans une session (précision « du premier coup »). */
  firstTryTotal: number;
  firstTryCorrect: number;
  /** Temps d'apprentissage estimé (ms). */
  studyMs: number;
  /** Dernière réponse (ms), pour estimer le temps passé entre deux réponses. */
  lastAnswerAt: number | null;
  /** Révisions et entraînements terminés. */
  reviewsDone: number;
  /** Meilleure série atteinte. */
  bestStreak: number;
}

export const emptyLearningStats = (): LearningStats => ({
  firstTryTotal: 0,
  firstTryCorrect: 0,
  studyMs: 0,
  lastAnswerAt: null,
  reviewsDone: 0,
  bestStreak: 0,
});

/** Une réponse isolée (ou la 1re d'une session) compte pour 20 s. */
export const STUDY_FIRST_ANSWER_MS = 20_000;
/** Au-delà d'1 min entre deux réponses, on ne compte qu'1 min (pause, distraction). */
export const STUDY_MAX_GAP_MS = 60_000;
/** Plus de 5 min sans réponse : nouvelle session. */
export const STUDY_SESSION_GAP_MS = 5 * 60_000;
/** Un mini-jeu terminé compte pour 90 s. */
export const STUDY_GAME_MS = 90_000;

export function studyIncrement(lastAnswerAt: number | null, now: number): number {
  if (lastAnswerAt === null) return STUDY_FIRST_ANSWER_MS;
  const gap = now - lastAnswerAt;
  if (gap <= 0 || gap > STUDY_SESSION_GAP_MS) return STUDY_FIRST_ANSWER_MS;
  return Math.min(gap, STUDY_MAX_GAP_MS);
}

/** Enregistre une réponse : précision du premier coup et temps estimé. */
export function recordLearningAnswer(stats: LearningStats, input: { correct: boolean; firstTry: boolean }, now: number): LearningStats {
  return {
    ...stats,
    firstTryTotal: stats.firstTryTotal + (input.firstTry ? 1 : 0),
    firstTryCorrect: stats.firstTryCorrect + (input.firstTry && input.correct ? 1 : 0),
    studyMs: stats.studyMs + studyIncrement(stats.lastAnswerAt, now),
    lastAnswerAt: now,
  };
}

/** Précision du premier coup en % (arrondi), ou null sans réponse. */
export function accuracyPercent(stats: Pick<LearningStats, "firstTryTotal" | "firstTryCorrect">): number | null {
  if (stats.firstTryTotal <= 0) return null;
  return Math.round((100 * stats.firstTryCorrect) / stats.firstTryTotal);
}

/** « 2 h 15 », « 45 min », « 0 min ». */
export function formatStudyTime(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}

const WEEKDAY_SHORT = ["D", "L", "M", "M", "J", "V", "S"];

export interface DayXp {
  day: string;
  /** Initiale du jour de la semaine (L, M, M, J, V, S, D). */
  label: string;
  xp: number;
  isToday: boolean;
}

/** XP des `count` derniers jours, du plus ancien à aujourd'hui. */
export function lastDaysXp(xpByDay: Readonly<Record<string, number>>, now: Date, count = 7): DayXp[] {
  const today = dayKey(now);
  return dayRange(addDays(today, -(count - 1)), today).map((day) => {
    const [y, m, d] = day.split("-").map(Number);
    return { day, label: WEEKDAY_SHORT[new Date(y, m - 1, d).getDay()], xp: Math.max(0, xpByDay[day] ?? 0), isToday: day === today };
  });
}

export type CalendarStatus = "active" | "protected" | "missed" | "today" | "future" | "empty";

export interface CalendarCell {
  /** null pour les cases vides avant le 1er du mois. */
  day: string | null;
  date: number | null;
  status: CalendarStatus;
}

/**
 * Calendrier du mois de `now`, en semaines commençant le lundi. Statuts : actif (leçon faite),
 * protégé (gel ou réparation), manqué (avant aujourd'hui, depuis le 1er jour d'activité connu),
 * aujourd'hui (pas encore actif), futur.
 */
export function monthCalendar(now: Date, activeDays: ReadonlySet<string>, protectedDays: ReadonlySet<string>): CalendarCell[][] {
  const year = now.getFullYear();
  const month = now.getMonth();
  const today = dayKey(now);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const leading = (new Date(year, month, 1).getDay() + 6) % 7; // lundi = 0
  const firstActive = [...activeDays].sort()[0] ?? today;
  const cells: CalendarCell[] = Array.from({ length: leading }, () => ({ day: null, date: null, status: "empty" as const }));
  for (let date = 1; date <= daysInMonth; date++) {
    const day = dayKey(new Date(year, month, date));
    let status: CalendarStatus;
    if (activeDays.has(day)) status = "active";
    else if (protectedDays.has(day)) status = "protected";
    else if (day === today) status = "today";
    else if (day > today) status = "future";
    else status = day >= firstActive ? "missed" : "empty";
    cells.push({ day, date, status });
  }
  while (cells.length % 7 !== 0) cells.push({ day: null, date: null, status: "empty" });
  const weeks: CalendarCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Jours actifs : jours avec de l'XP, plus l'historique gardé à part (au-delà des 30 jours d'XP). */
export function activeDaySet(xpByDay: Readonly<Record<string, number>>, activeDays: readonly string[]): Set<string> {
  const set = new Set(activeDays);
  for (const [day, xp] of Object.entries(xpByDay)) if (xp > 0) set.add(day);
  return set;
}

/** Ajoute un jour actif (historique borné). */
export function addActiveDay(days: readonly string[], day: string, keep = 120): string[] {
  if (days.includes(day)) return days as string[];
  return [...days, day].sort().slice(-keep);
}

/** Modules terminés = quiz final réussi (badge), parmi les modules du programme. */
export function completedModulesCount(passedQuizzes: Readonly<Record<string, unknown>>, moduleIds: readonly string[]): number {
  return moduleIds.filter((id) => id in passedQuizzes).length;
}

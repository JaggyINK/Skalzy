// Progression de l'apprenant.
//
// Point d'accès unique à la progression : les écrans n'utilisent que `useProgress`
// et les actions ci-dessous. Pour le MVP les données vivent dans AsyncStorage ;
// pour passer à Supabase, il suffit de remplacer `storage` (ou les actions) ici.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { MODULES } from "../lib/content";
import {
  addHearts,
  applyActivity,
  applyReviewResult,
  dayKey,
  extendEnergy,
  type Hearts,
  loseHeart as loseHeartRule,
  MAX_HEARTS,
  type MissedExercise,
  mistakeCostsHeart,
  normalizeHearts,
  recordAnswer,
  type ReviewLog,
  type ReviewOutcome,
  type SessionMode,
  type Streak,
} from "../lib/gamification";
import type { ConsumableGrant } from "../services/purchases";

export interface LessonRecord {
  completedAt: string;
  bestMistakes: number;
}

export interface QuizRecord {
  passedAt: string;
  score: number;
}

export interface GameRecord {
  completedAt: string;
  /** Meilleur score (0 à 1). */
  bestScore: number;
}

export interface ProgressData {
  completedLessons: Record<string, LessonRecord>;
  completedGames: Record<string, GameRecord>;
  /** Modules démarrés, dans l'ordre (freemium : 3 au choix en version gratuite). */
  startedModules: string[];
  lastModuleId: string | null;
  /** Quiz réussis = badges obtenus, par id de module. */
  passedQuizzes: Record<string, QuizRecord>;
  xp: number;
  xpByDay: Record<string, number>;
  streak: Streak;
  hearts: Hearts;
  /** Fin de l'énergie achetée (vies illimitées), en ms, ou null. */
  energyUntil: number | null;
  /** Révisions récompensées du jour (3 max). */
  reviewLog: ReviewLog;
  /** Exercices ratés, par id (prioritaires en révision). */
  missedExercises: Record<string, MissedExercise>;
}

interface ProgressActions {
  /** Marque le module comme démarré (consomme une place gratuite la première fois). */
  startModule: (moduleId: string) => void;
  completeGame: (input: { gameId: string; xp: number; score: number }) => void;
  completeLesson: (input: { lessonId: string; xp: number; mistakes: number }) => void;
  completeQuiz: (input: { moduleId: string; xp: number; score: number; passed: boolean }) => void;
  loseHeart: () => void;
  /**
   * Enregistre une réponse : mémorise les exercices ratés et retire une vie
   * si la règle l'exige (pas en révision, ni pendant l'énergie, ni avec Pro).
   */
  answerExercise: (input: { exerciseId: string; correct: boolean; mode: SessionMode; isPro: boolean }) => void;
  /** Crédite un achat consommable confirmé (pack de vies ou d'énergie). */
  grantConsumable: (grant: ConsumableGrant) => void;
  /** Fin d'une révision : +1 vie si réussie (3 par jour, plafond 5). */
  completeReview: (input: { correct: number }) => ReviewOutcome;
  refillHearts: () => void;
  /** Recalcule les cœurs (recharge dans le temps). */
  syncHearts: () => void;
  reset: () => void;
}

export type ProgressStore = ProgressData & ProgressActions;

const initialData = (): ProgressData => ({
  completedLessons: {},
  completedGames: {},
  startedModules: [],
  lastModuleId: null,
  passedQuizzes: {},
  xp: 0,
  xpByDay: {},
  streak: { count: 0, lastDay: null },
  hearts: { count: MAX_HEARTS, updatedAt: Date.now() },
  energyUntil: null,
  reviewLog: { day: null, count: 0 },
  missedExercises: {},
});

/** Garde 30 jours d'historique d'XP. */
function addXp(xpByDay: Record<string, number>, day: string, amount: number): Record<string, number> {
  const next = { ...xpByDay, [day]: (xpByDay[day] ?? 0) + amount };
  const days = Object.keys(next).sort();
  for (const old of days.slice(0, Math.max(0, days.length - 30))) delete next[old];
  return next;
}

const storage = createJSONStorage<ProgressData>(() => AsyncStorage);

export const useProgress = create<ProgressStore>()(
  persist(
    (set, get) => ({
      ...initialData(),

      startModule: (moduleId) =>
        set((state) => ({
          lastModuleId: moduleId,
          startedModules: state.startedModules.includes(moduleId)
            ? state.startedModules
            : [...state.startedModules, moduleId],
        })),

      completeGame: ({ gameId, xp, score }) =>
        set((state) => {
          const now = new Date();
          const previous = state.completedGames[gameId];
          return {
            completedGames: {
              ...state.completedGames,
              [gameId]: {
                completedAt: previous?.completedAt ?? now.toISOString(),
                bestScore: Math.max(previous?.bestScore ?? 0, score),
              },
            },
            xp: state.xp + xp,
            xpByDay: addXp(state.xpByDay, dayKey(now), xp),
            streak: applyActivity(state.streak, now),
          };
        }),

      completeLesson: ({ lessonId, xp, mistakes }) =>
        set((state) => {
          const now = new Date();
          const previous = state.completedLessons[lessonId];
          return {
            completedLessons: {
              ...state.completedLessons,
              [lessonId]: {
                completedAt: previous?.completedAt ?? now.toISOString(),
                bestMistakes: Math.min(previous?.bestMistakes ?? Infinity, mistakes),
              },
            },
            xp: state.xp + xp,
            xpByDay: addXp(state.xpByDay, dayKey(now), xp),
            streak: applyActivity(state.streak, now),
          };
        }),

      completeQuiz: ({ moduleId, xp, score, passed }) =>
        set((state) => {
          const now = new Date();
          const previous = state.passedQuizzes[moduleId];
          return {
            passedQuizzes:
              passed || previous
                ? {
                    ...state.passedQuizzes,
                    [moduleId]: {
                      passedAt: previous?.passedAt ?? now.toISOString(),
                      score: Math.max(previous?.score ?? 0, score),
                    },
                  }
                : state.passedQuizzes,
            xp: state.xp + xp,
            xpByDay: addXp(state.xpByDay, dayKey(now), xp),
            streak: applyActivity(state.streak, now),
          };
        }),

      loseHeart: () => set((state) => ({ hearts: loseHeartRule(state.hearts, Date.now()) })),
      answerExercise: ({ exerciseId, correct, mode, isPro }) =>
        set((state) => {
          const now = Date.now();
          const costs = !correct && mistakeCostsHeart({ energyUntil: state.energyUntil, isPro }, mode, now);
          return {
            missedExercises: recordAnswer(state.missedExercises, exerciseId, correct, mode, now),
            hearts: costs ? loseHeartRule(state.hearts, now) : state.hearts,
          };
        }),
      grantConsumable: (grant) =>
        set((state) => {
          const now = Date.now();
          return grant.kind === "hearts"
            ? { hearts: addHearts(state.hearts, grant.amount, now) }
            : { energyUntil: extendEnergy(state.energyUntil, grant.durationMs, now) };
        }),
      completeReview: ({ correct }) => {
        const state = get();
        const outcome = applyReviewResult(state.hearts, state.reviewLog, correct, Date.now());
        set({ hearts: outcome.hearts, reviewLog: outcome.log });
        return outcome;
      },
      refillHearts: () => set({ hearts: { count: MAX_HEARTS, updatedAt: Date.now() } }),
      syncHearts: () => set((state) => ({ hearts: normalizeHearts(state.hearts, Date.now()) })),
      // Les achats (vies, énergie) survivent à la réinitialisation de la progression.
      reset: () =>
        set((state) => {
          const now = Date.now();
          const hearts = normalizeHearts(state.hearts, now);
          return {
            ...initialData(),
            hearts: hearts.count > MAX_HEARTS ? hearts : { count: MAX_HEARTS, updatedAt: now },
            energyUntil: state.energyUntil,
          };
        }),
    }),
    {
      name: "skalzy.progress.v1",
      version: 3,
      storage,
      // v1 -> v2 : les modules déjà commencés comptent comme démarrés (freemium).
      migrate: (persisted, version) => {
        const data = (persisted ?? {}) as Partial<ProgressData>;
        if (version < 2) {
          const prefixes = new Set(Object.keys(data.completedLessons ?? {}).map((id) => id.split("-")[0]));
          data.startedModules = MODULES.filter((m) => prefixes.has(m.id.split("-")[0])).map((m) => m.id);
          data.completedGames = {};
          data.lastModuleId = data.startedModules.at(-1) ?? null;
        }
        if (version < 3) {
          // v2 -> v3 : énergie, révisions, exercices ratés (recharge passée de 30 min à 4 h).
          data.energyUntil = null;
          data.reviewLog = { day: null, count: 0 };
          data.missedExercises = {};
        }
        return data as ProgressData;
      },
      partialize: ({
        completedLessons,
        completedGames,
        startedModules,
        lastModuleId,
        passedQuizzes,
        xp,
        xpByDay,
        streak,
        hearts,
        energyUntil,
        reviewLog,
        missedExercises,
      }) => ({
        completedLessons,
        completedGames,
        startedModules,
        lastModuleId,
        passedQuizzes,
        xp,
        xpByDay,
        streak,
        hearts,
        energyUntil,
        reviewLog,
        missedExercises,
      }),
    },
  ),
);

export const progressActions = () => useProgress.getState();

// Progression de l'apprenant.
//
// Point d'accès unique à la progression : les écrans n'utilisent que `useProgress`
// et les actions ci-dessous. Pour le MVP les données vivent dans AsyncStorage ;
// pour passer à Supabase, il suffit de remplacer `storage` (ou les actions) ici.
import { create } from "zustand";
import { persist } from "zustand/middleware";

import {
  addHearts,
  applyActivity,
  applyReviewResult,
  canEarnReviewHeart,
  countReviewAttempt,
  dayKey,
  extendEnergy,
  type Hearts,
  isPracticeMode,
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
import {
  chestClaim,
  claimsTotal,
  gameClaims,
  type GemClaim,
  type GemsMode,
  lessonClaims,
  newAttemptId,
  questClaims,
  quizClaims,
  surpriseClaim,
  trophyClaims,
} from "../lib/motivation/claims";
import { creditGemPackOnce } from "../lib/motivation/gemPacks";
import { earnGems, gameGems, lessonGems, quizGems, spendGems } from "../lib/motivation/gems";
import {
  applyQuestEvents,
  openChest,
  type QuestDef,
  type QuestEvent,
  type QuestState,
} from "../lib/motivation/quests";
import { buyFreeze, buyHeartsRefill, buyOutfit, type OutfitId, type ShopResult } from "../lib/motivation/shop";
import {
  addActiveDay,
  type LearningStats,
  recordLearningAnswer,
  STUDY_GAME_MS,
} from "../lib/motivation/stats";
import {
  repairCost,
  repairStreak as repairStreakRule,
  settleStreak,
  type StreakEvent,
  type StreakGuard,
  type StreakLoss,
} from "../lib/motivation/streakGuard";
import { trainingRewards, type TrainingRewards } from "../lib/motivation/training";
import { evaluateTrophies, type NewTrophy, type TrophyMetrics, type TrophyUnlocks } from "../lib/motivation/trophies";
import type { ConsumableGrant } from "../services/purchases";
import { initialMotivation, LOCAL_ONLY_PROGRESS_KEYS, migrateProgress, PROGRESS_VERSION } from "./progressMigrations";
import { safeJSONStorage } from "./safeStorage";
import { SURPRISE_GEMS } from "../lib/puffy/care";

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
  /** Fin des vies illimitées achetées (packs 24 h / 7 jours), en ms, ou null. */
  energyUntil: number | null;
  /** Révisions récompensées du jour (3 max). */
  reviewLog: ReviewLog;
  /** Exercices ratés, par id (prioritaires en révision). */
  missedExercises: Record<string, MissedExercise>;

  // --- Motivation (v4, locales pour l'instant : voir README « Synchro des données de motivation ») ---
  /** Gemmes (jamais négatives). */
  gems: number;
  /** Gels de série en stock (2 au plus). */
  streakFreezes: number;
  /** Jours protégés par un gel ou une réparation (calendrier). */
  protectedDays: string[];
  /** Dernière série perdue (réparable 48 h si ≥ 3 jours). */
  streakLoss: StreakLoss | null;
  /** Message de Puffy à afficher au retour (gel consommé, série perdue). */
  streakNotice: StreakEvent | null;
  quests: QuestState;
  trophies: TrophyUnlocks;
  /** Tenues de Puffy achetées, et celle qu'il porte. */
  outfits: OutfitId[];
  equippedOutfit: OutfitId | null;
  /** Précision, temps estimé, révisions, meilleure série. */
  learning: LearningStats;
  /** Jours actifs (historique du calendrier, au-delà des 30 jours d'XP). */
  activeDays: string[];
  /** Dernière bonne réponse en révision / entraînement, par exercice (répétition espacée). */
  practicedAt: Record<string, number>;
  /**
   * Qui fait foi pour les gemmes : l'appareil (invité, ou serveur sans la migration 0002) ou le serveur
   * (compte connecté : gains réclamés par claim_gems, achats par spend_gems).
   */
  gemsMode: GemsMode;
  /** Achats de packs de gemmes déjà crédités (identifiants de transaction) : jamais deux fois. */
  creditedGemTransactions: string[];
}

export { LOCAL_ONLY_PROGRESS_KEYS, type LocalOnlyProgressKey } from "./progressMigrations";

/** Récompenses d'une fin de session (gemmes de la session + quêtes terminées). */
export interface RewardSummary {
  gems: number;
  quests: QuestDef[];
}

export type ShopAction = ShopResult<object>;

/** Coffre ouvert : gemmes affichées tout de suite, et réclamation serveur à attendre (sur un compte). */
export interface ChestOpening {
  gems: number;
  claim: GemClaim | null;
}

/** Fonction appelée avec les gains à réclamer au serveur (branchée par la synchro, sur un compte). */
type ClaimsListener = (claims: GemClaim[]) => void;
let claimsListener: ClaimsListener | null = null;

/** Branche l'envoi des réclamations (sync/index.ts). Renvoie la fonction de débranchement. */
export function setGemClaimsListener(listener: ClaimsListener | null): () => void {
  claimsListener = listener;
  return () => {
    if (claimsListener === listener) claimsListener = null;
  };
}

function emitClaims(claims: GemClaim[]) {
  if (claims.length > 0) claimsListener?.(claims);
}

/**
 * Gemmes d'une récompense. Invité : barème local, crédité tout de suite. Compte (mode serveur) : montant
 * optimiste des réclamations (barème serveur), corrigé par la réponse de claim_gems.
 */
function credit(state: ProgressData, localAmount: number, claims: GemClaim[]): { gems: number; amount: number; claims: GemClaim[] } {
  if (state.gemsMode === "server") {
    const amount = claimsTotal(claims);
    return { gems: earnGems(state.gems, amount), amount, claims };
  }
  return { gems: earnGems(state.gems, localAmount), amount: localAmount, claims: [] };
}

interface ProgressActions {
  /** Marque le module comme démarré (consomme une place gratuite la première fois). */
  /** Module choisi comme place gratuite (consomme une des 3 places) ; devient aussi le dernier module ouvert. */
  startModule: (moduleId: string) => void;
  /** Dernier module ouvert, sans consommer de place (Pro, ou module déjà choisi). */
  rememberModule: (moduleId: string) => void;
  completeGame: (input: { gameId: string; xp: number; score: number }) => RewardSummary;
  completeLesson: (input: { lessonId: string; xp: number; mistakes: number }) => RewardSummary;
  completeQuiz: (input: { moduleId: string; xp: number; score: number; passed: boolean }) => RewardSummary;
  loseHeart: () => void;
  /**
   * Enregistre une réponse : mémorise les exercices ratés et retire une vie
   * si la règle l'exige (pas en révision, ni pendant les vies illimitées, ni avec Pro).
   */
  answerExercise: (input: { exerciseId: string; correct: boolean; mode: SessionMode; isPro: boolean; firstTry?: boolean }) => void;
  /** Crédite un achat consommable confirmé (5 vies ou vies illimitées). Les gemmes passent par creditGemPack. */
  grantConsumable: (grant: ConsumableGrant) => void;
  /** Pack de gemmes acheté : crédité une seule fois par transaction. false si déjà crédité. */
  creditGemPack: (transactionId: string, amount: number) => boolean;
  /** Fin d'une révision : +1 vie si réussie (3 par jour, plafond 5). */
  completeReview: (input: { correct: number }) => ReviewOutcome & RewardSummary;
  /** Révision quittée après au moins une réponse : la tentative compte quand même (pas de vie). */
  abandonReview: () => void;
  /** Fin d'un entraînement libre : XP et gemmes réduits, pas de vie. */
  completeTraining: (input: { correct: number }) => TrainingRewards & RewardSummary;
  /** Jours manqués : consomme les gels ou constate la perte de la série (idempotent). */
  checkStreak: () => StreakEvent | null;
  dismissStreakNotice: () => void;
  /** Répare la série perdue (400 gemmes, gratuit avec Pro). */
  repairStreak: (isPro: boolean) => ShopAction;
  buyFreeze: () => ShopAction;
  buyHeartsRefill: (isPro: boolean) => ShopAction;
  buyOutfit: (id: OutfitId) => ShopAction;
  equipOutfit: (id: OutfitId | null) => void;
  /** Coffre des quêtes du jour (les 3 faites) : gemmes gagnées (et réclamation serveur), ou null. */
  openQuestChest: () => ChestOpening | null;
  /** Question surprise de Puffy réussie (n° 1 ou 2 du jour) : +2 gemmes. */
  rewardSurprise: (day: string, index: number) => number;
  /** Sur un compte : solde, gels, tenues, trophées et quêtes relus sur le serveur (synchro, boutique). */
  applyWallet: (patch: Partial<Pick<ProgressData, WalletKey>>) => void;
  /** Recharge de vies payée sur le serveur (spend_gems) : 5 vies au moins. */
  refillHeartsPaid: () => void;
  /** Série réparée après un paiement serveur (spend_gems « streak_repair »). */
  repairStreakPaid: () => boolean;
  /** Débloque les nouveaux paliers de trophées (gemmes comprises). */
  unlockTrophies: (metrics: TrophyMetrics) => NewTrophy[];
  refillHearts: () => void;
  /** Recalcule les cœurs (recharge dans le temps). */
  syncHearts: () => void;
  reset: () => void;
}

export type WalletKey = "gems" | "streakFreezes" | "outfits" | "equippedOutfit" | "trophies" | "quests" | "gemsMode";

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
  ...initialMotivation(),
});

const PERSISTED_KEYS = [
  "completedLessons",
  "completedGames",
  "startedModules",
  "lastModuleId",
  "passedQuizzes",
  "xp",
  "xpByDay",
  "streak",
  "hearts",
  "energyUntil",
  "reviewLog",
  "missedExercises",
  ...LOCAL_ONLY_PROGRESS_KEYS,
] as const satisfies readonly (keyof ProgressData)[];

function persistedData(state: ProgressStore): ProgressData {
  const out: Partial<Record<keyof ProgressData, unknown>> = {};
  for (const key of PERSISTED_KEYS) out[key] = state[key];
  return out as ProgressData;
}

const guardOf = (s: ProgressData): StreakGuard => ({
  streak: s.streak,
  freezes: s.streakFreezes,
  protectedDays: s.protectedDays,
  loss: s.streakLoss,
});

const guardPatch = (g: StreakGuard): Partial<ProgressData> => ({
  streak: g.streak,
  streakFreezes: g.freezes,
  protectedDays: g.protectedDays,
  streakLoss: g.loss,
});

/**
 * Fin d'une session : gels / perte de série d'abord (jours manqués), puis activité du jour, XP, quêtes
 * et gemmes. Les récompenses des quêtes terminées s'ajoutent aux gemmes de la session.
 */
function rewardSession(
  state: ProgressData,
  input: { xp: number; gems: number; claims: GemClaim[]; events: QuestEvent[] },
  now: Date,
): { patch: Partial<ProgressData>; summary: RewardSummary; claims: GemClaim[] } {
  const today = dayKey(now);
  const settled = settleStreak(guardOf(state), now);
  const streak = applyActivity(settled.guard.streak, now);
  const events: QuestEvent[] = input.xp > 0 ? [...input.events, { type: "xp", amount: input.xp }] : input.events;
  const quests = applyQuestEvents(state.quests, events, today);
  const reward = credit(state, input.gems + quests.gems, [...input.claims, ...questClaims(today, quests.completed)]);
  return {
    patch: {
      ...guardPatch({ ...settled.guard, streak }),
      streakNotice: settled.event ?? state.streakNotice,
      xp: state.xp + input.xp,
      xpByDay: addXp(state.xpByDay, today, input.xp),
      quests: quests.state,
      gems: reward.gems,
      activeDays: addActiveDay(state.activeDays, today),
      learning: { ...state.learning, bestStreak: Math.max(state.learning.bestStreak, streak.count) },
    },
    summary: { gems: reward.amount, quests: quests.completed },
    claims: reward.claims,
  };
}

/** Garde 30 jours d'historique d'XP. */
function addXp(xpByDay: Record<string, number>, day: string, amount: number): Record<string, number> {
  const next = { ...xpByDay, [day]: (xpByDay[day] ?? 0) + amount };
  const days = Object.keys(next).sort();
  for (const old of days.slice(0, Math.max(0, days.length - 30))) delete next[old];
  return next;
}

const storage = safeJSONStorage<ProgressData>();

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
      rememberModule: (moduleId) => set({ lastModuleId: moduleId }),

      completeGame: ({ gameId, xp, score }) => {
        const state = get();
        const now = new Date();
        const previous = state.completedGames[gameId];
        const perfect = score >= 1;
        // Récompense au mérite : XP selon le score, gemmes à partir de la moitié de bonnes réponses
        // (rejouer en perdant exprès ne rapporte plus autant qu'une partie réussie).
        const earnsGems = score >= 0.5;
        const { patch, summary, claims } = rewardSession(
          state,
          {
            xp: Math.round(xp * Math.min(1, Math.max(0, score))),
            gems: earnsGems ? gameGems() : 0,
            claims: earnsGems ? gameClaims(gameId, previous ? newAttemptId() : null) : [],
            events: [{ type: "game", perfect }],
          },
          now,
        );
        set({
          ...patch,
          completedGames: {
            ...state.completedGames,
            [gameId]: {
              completedAt: previous?.completedAt ?? now.toISOString(),
              bestScore: Math.max(previous?.bestScore ?? 0, score),
            },
          },
          learning: { ...(patch.learning ?? state.learning), studyMs: state.learning.studyMs + STUDY_GAME_MS },
        });
        emitClaims(claims);
        return summary;
      },

      completeLesson: ({ lessonId, xp, mistakes }) => {
        const state = get();
        const now = new Date();
        const previous = state.completedLessons[lessonId];
        const { patch, summary, claims } = rewardSession(
          state,
          {
            xp,
            gems: lessonGems(mistakes),
            claims: lessonClaims(lessonId, mistakes, previous ? newAttemptId() : null),
            events: [{ type: "lesson", perfect: mistakes === 0 }],
          },
          now,
        );
        set({
          ...patch,
          completedLessons: {
            ...state.completedLessons,
            [lessonId]: {
              completedAt: previous?.completedAt ?? now.toISOString(),
              bestMistakes: Math.min(previous?.bestMistakes ?? Infinity, mistakes),
            },
          },
        });
        // Après l'écriture locale : la synchro enverra la leçon AVANT la réclamation (sinon « non_merite »).
        emitClaims(claims);
        return summary;
      },

      completeQuiz: ({ moduleId, xp, score, passed }) => {
        const state = get();
        const now = new Date();
        const previous = state.passedQuizzes[moduleId];
        const { patch, summary, claims } = rewardSession(
          state,
          { xp, gems: quizGems(passed, !!previous), claims: quizClaims(moduleId, passed && !previous), events: [] },
          now,
        );
        set({
          ...patch,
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
        });
        emitClaims(claims);
        return summary;
      },

      loseHeart: () => set((state) => ({ hearts: loseHeartRule(state.hearts, Date.now()) })),
      answerExercise: ({ exerciseId, correct, mode, isPro, firstTry = false }) => {
        const state = get();
        const now = Date.now();
        const today = dayKey(new Date(now));
        const costs = !correct && mistakeCostsHeart({ energyUntil: state.energyUntil, isPro }, mode, now);
        const quests = applyQuestEvents(state.quests, [{ type: "answer", correct }], today);
        const reward = credit(state, quests.gems, questClaims(today, quests.completed));
        set({
          missedExercises: recordAnswer(state.missedExercises, exerciseId, correct, mode, now),
          hearts: costs ? loseHeartRule(state.hearts, now) : state.hearts,
          learning: recordLearningAnswer(state.learning, { correct, firstTry }, now),
          practicedAt: correct && isPracticeMode(mode) ? { ...state.practicedAt, [exerciseId]: now } : state.practicedAt,
          quests: quests.state,
          gems: reward.gems,
        });
        emitClaims(reward.claims);
      },
      grantConsumable: (grant) =>
        set((state) => {
          const now = Date.now();
          if (grant.kind === "hearts") return { hearts: addHearts(state.hearts, grant.amount, now) };
          if (grant.kind === "energy") return { energyUntil: extendEnergy(state.energyUntil, grant.durationMs, now) };
          return {};
        }),
      creditGemPack: (transactionId, amount) => {
        const state = get();
        const next = creditGemPackOnce({ gems: state.gems, creditedTransactions: state.creditedGemTransactions }, transactionId, amount);
        if (!next) return false;
        set({ gems: next.gems, creditedGemTransactions: next.creditedTransactions });
        return true;
      },
      completeReview: ({ correct }) => {
        const state = get();
        const now = Date.now();
        const today = dayKey(new Date(now));
        const outcome = applyReviewResult(state.hearts, state.reviewLog, correct, now);
        const quests = applyQuestEvents(state.quests, [{ type: "review" }], today);
        const reward = credit(state, quests.gems, questClaims(today, quests.completed));
        set({
          hearts: outcome.hearts,
          reviewLog: outcome.log,
          quests: quests.state,
          gems: reward.gems,
          learning: { ...state.learning, reviewsDone: state.learning.reviewsDone + 1 },
        });
        emitClaims(reward.claims);
        return { ...outcome, gems: reward.amount, quests: quests.completed };
      },
      abandonReview: () => {
        const state = get();
        const now = Date.now();
        if (!canEarnReviewHeart(state.hearts, state.reviewLog, now)) return;
        set({ reviewLog: countReviewAttempt(state.reviewLog, now) });
      },
      completeTraining: ({ correct }) => {
        const state = get();
        const rewards = trainingRewards(correct);
        // L'entraînement n'a pas de gain côté serveur : sur un compte, seules ses quêtes rapportent des gemmes.
        const { patch, summary, claims } = rewardSession(
          state,
          { xp: rewards.xp, gems: rewards.gems, claims: [], events: [{ type: "review" }] },
          new Date(),
        );
        set({
          ...patch,
          learning: { ...(patch.learning ?? state.learning), reviewsDone: state.learning.reviewsDone + 1 },
        });
        emitClaims(claims);
        return { ...rewards, ...summary };
      },
      checkStreak: () => {
        const state = get();
        const settled = settleStreak(guardOf(state), new Date());
        if (!settled.event) return null;
        set({ ...guardPatch(settled.guard), streakNotice: settled.event });
        return settled.event;
      },
      dismissStreakNotice: () => set({ streakNotice: null }),
      repairStreak: (isPro) => {
        const state = get();
        const now = new Date();
        const repaired = repairStreakRule(guardOf(state), now);
        if (!repaired) return { ok: false, reason: "unknown" };
        const spent = spendGems(state.gems, repairCost(isPro));
        if (!spent.ok) return { ok: false, reason: "insufficient" };
        set({
          ...guardPatch(repaired),
          gems: spent.balance,
          streakNotice: null,
          learning: { ...state.learning, bestStreak: Math.max(state.learning.bestStreak, repaired.streak.count) },
        });
        return { ok: true };
      },
      buyFreeze: () => {
        const state = get();
        const result = buyFreeze(state.gems, state.streakFreezes);
        if (result.ok) set({ gems: result.gems, streakFreezes: result.freezes });
        return result;
      },
      buyHeartsRefill: (isPro) => {
        const state = get();
        const result = buyHeartsRefill(state.gems, isPro);
        if (result.ok) {
          // Même règle que sur un compte (spend_gems) : remplir jusqu'à 5, jamais au-delà.
          const now = Date.now();
          const hearts = normalizeHearts(state.hearts, now);
          set({ gems: result.gems, hearts: hearts.count >= MAX_HEARTS ? hearts : { count: MAX_HEARTS, updatedAt: now } });
        }
        return result;
      },
      buyOutfit: (id) => {
        const state = get();
        const result = buyOutfit(state.gems, state.outfits, id);
        if (result.ok) set({ gems: result.gems, outfits: result.owned, equippedOutfit: id });
        return result;
      },
      equipOutfit: (id) => set((state) => ({ equippedOutfit: id === null || state.outfits.includes(id) ? id : state.equippedOutfit })),
      openQuestChest: () => {
        const state = get();
        const day = dayKey(new Date());
        const opened = openChest(state.quests, day);
        if (!opened) return null;
        const chest = chestClaim(day);
        const reward = credit(state, opened.gems, [chest]);
        set({ quests: opened.state, gems: reward.gems });
        emitClaims(reward.claims);
        return { gems: reward.amount, claim: reward.claims[0] ?? null };
      },
      rewardSurprise: (day, index) => {
        const state = get();
        // Jour où la question est apparue (et non celui de la réponse, qui peut passer minuit).
        const reward = credit(state, SURPRISE_GEMS, [surpriseClaim(day, index)]);
        set({ gems: reward.gems });
        emitClaims(reward.claims);
        return reward.amount;
      },
      unlockTrophies: (metrics) => {
        const state = get();
        const result = evaluateTrophies(state.trophies, metrics, Date.now());
        if (result.fresh.length === 0) return [];
        const reward = credit(state, result.gems, trophyClaims(result.fresh));
        set({ trophies: result.unlocked, gems: reward.gems });
        emitClaims(reward.claims);
        return result.fresh;
      },
      applyWallet: (patch) => set(patch),
      refillHeartsPaid: () =>
        set((state) => {
          const now = Date.now();
          const hearts = normalizeHearts(state.hearts, now);
          return { hearts: hearts.count >= MAX_HEARTS ? hearts : { count: MAX_HEARTS, updatedAt: now } };
        }),
      repairStreakPaid: () => {
        const state = get();
        const repaired = repairStreakRule(guardOf(state), new Date());
        if (!repaired) return false;
        set({
          ...guardPatch(repaired),
          streakNotice: null,
          learning: { ...state.learning, bestStreak: Math.max(state.learning.bestStreak, repaired.streak.count) },
        });
        return true;
      },
      refillHearts: () => set({ hearts: { count: MAX_HEARTS, updatedAt: Date.now() } }),
      syncHearts: () => set((state) => ({ hearts: normalizeHearts(state.hearts, Date.now()) })),
      // Les achats (vies, vies illimitées, transactions de gemmes créditées) survivent à la réinitialisation.
      reset: () =>
        set((state) => {
          const now = Date.now();
          const hearts = normalizeHearts(state.hearts, now);
          return {
            ...initialData(),
            hearts: hearts.count > MAX_HEARTS ? hearts : { count: MAX_HEARTS, updatedAt: now },
            energyUntil: state.energyUntil,
            creditedGemTransactions: state.creditedGemTransactions,
            // Sur un compte, le solde de gemmes est sur le serveur : la réinitialisation n'y touche pas.
            ...(state.gemsMode === "server" ? { gemsMode: "server" as const, gems: state.gems } : {}),
          };
        }),
    }),
    {
      name: "skalzy.progress.v1",
      version: PROGRESS_VERSION,
      storage,
      // Migrations v1 -> v4 : src/store/progressMigrations.ts.
      migrate: migrateProgress,
      partialize: persistedData,
    },
  ),
);

export const progressActions = () => useProgress.getState();

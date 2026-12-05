// Feuilles « Ta série », « Tes XP » et « Tes vies » : calculs purs (testables sans React).
import type { PuffyPose } from "../mascot/getPuffy";
import {
  formatCountdown,
  formatDuration,
  heartsFullAt,
  type Hearts,
  type LivesStatus,
  MAX_HEARTS,
  msUntilNextHeart,
  normalizeHearts,
  PERFECT_BONUS_XP,
  QUIZ_XP,
} from "./gamification";
import { QUEST_POOL } from "./motivation/quests";
import { type LeagueView, rankLabel } from "./social/league";
import { TRAINING_XP_PER_CORRECT } from "./motivation/training";

const DAY_MS = 24 * 60 * 60 * 1000;

// --- Comptes à rebours -------------------------------------------------------

/** Compte à rebours en direct : « 3:59:07 » sous 24 h, « 6 j 23 h 12 min » au-delà. */
export function formatLiveCountdown(ms: number): string {
  const safe = Math.max(0, ms);
  if (safe < DAY_MS) return formatCountdown(safe);
  const minutes = Math.floor(safe / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  return `${days} j ${hours} h ${String(mins).padStart(2, "0")} min`;
}

/** Millisecondes avant minuit (heure locale) : fin de la journée en cours. */
export function msUntilMidnight(now: Date): number {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return midnight.getTime() - now.getTime();
}

// --- Vies --------------------------------------------------------------------

export interface HeartsTimers {
  /** Avant la prochaine vie (null : plein ou au-dessus du plafond). */
  nextHeartMs: number | null;
  /** Avant le plein de 5 vies (null : déjà plein). */
  fullInMs: number | null;
}

export function heartsTimers(hearts: Hearts, now: number): HeartsTimers {
  const current = normalizeHearts(hearts, now);
  if (current.count >= MAX_HEARTS) return { nextHeartMs: null, fullInMs: null };
  const fullAt = heartsFullAt(current);
  return {
    nextHeartMs: msUntilNextHeart(current, now),
    fullInMs: fullAt === null ? null : Math.max(0, fullAt - now),
  };
}

export type HeartSlot = "full" | "empty";

/** Rangée de 5 cœurs (pleins puis brisés) et le surplus au-delà de 5 (packs). */
export function heartSlots(count: number, max = MAX_HEARTS): { slots: HeartSlot[]; extra: number } {
  const safe = Math.max(0, Math.floor(count));
  const slots = Array.from({ length: max }, (_, i): HeartSlot => (i < safe ? "full" : "empty"));
  return { slots, extra: Math.max(0, safe - max) };
}

export type UnlimitedState = { kind: "pro" } | { kind: "energy"; msLeft: number; until: number } | null;

/** Vies illimitées : Skalzy Pro (prioritaire) ou pack 24 h / 7 jours en cours, sinon null. */
export function unlimitedState(lives: LivesStatus): UnlimitedState {
  if (lives.mode === "pro") return { kind: "pro" };
  if (lives.mode === "energy" && lives.energyUntil !== null) {
    return { kind: "energy", msLeft: Math.max(0, lives.energyMsLeft ?? 0), until: lives.energyUntil };
  }
  return null;
}

/** Libellé des vies illimitées : « Vies illimitées encore 5 h 12 min », Pro, ou « Pas de vies illimitées ». */
export function unlimitedStatusLabel(lives: LivesStatus): string {
  const state = unlimitedState(lives);
  if (!state) return "Pas de vies illimitées";
  if (state.kind === "pro") return "Pro actif : vies illimitées";
  return `Vies illimitées encore ${formatDuration(state.msLeft)}`;
}

export interface ReviewAvailability {
  left: number;
  enoughExercises: boolean;
  canEarn: boolean;
}

/** Explication sous le bouton « Réviser » : révisions restantes, ou pourquoi on ne gagne pas de vie. */
export function reviewHint(review: ReviewAvailability, livesFull: boolean): string {
  if (!review.enoughExercises) return "Termine une leçon pour débloquer la révision.";
  if (review.left === 0) return "Tes 3 essais de révision du jour sont faits : reviens demain (l'entraînement reste libre).";
  const left = `${review.left} essai${review.left > 1 ? "s" : ""} de révision restant${review.left > 1 ? "s" : ""} aujourd'hui`;
  if (livesFull) return `Tes vies sont pleines : tu peux t'entraîner, la révision rendra une vie quand il t'en manquera (${left}).`;
  return `${left.charAt(0).toUpperCase()}${left.slice(1)}.`;
}

// --- Série -------------------------------------------------------------------

export interface StreakSummaryInput {
  /** Série affichée (0 si elle est cassée). */
  streak: number;
  /** Record personnel (meilleure série atteinte). */
  best: number;
  /** Une leçon a déjà été faite aujourd'hui. */
  doneToday: boolean;
  /** Une série vient d'être perdue. */
  lost?: boolean;
}

export interface StreakSummary {
  record: number;
  /** Jours de plus pour battre le record (0 : record en cours ou série nulle). */
  daysToBeatRecord: number;
  message: string;
  pose: PuffyPose;
}

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/** Record, objectif et message de Puffy selon la série et la journée. */
export function streakSummary({ streak, best, doneToday, lost = false }: StreakSummaryInput): StreakSummary {
  const record = Math.max(best, streak);
  const daysToBeatRecord = streak > 0 && record > 0 ? Math.max(0, record + 1 - streak) : 0;
  const atRecord = streak > 0 && streak >= record;

  if (streak === 0) {
    return {
      record,
      daysToBeatRecord: 0,
      message: lost ? "Ta série s'est arrêtée. On repart ensemble : une leçon aujourd'hui suffit." : "Fais une leçon aujourd'hui pour lancer ta série !",
      pose: lost ? "degonfle" : "base",
    };
  }
  if (!doneToday) {
    return {
      record,
      daysToBeatRecord,
      message: `Ta série de ${plural(streak, "jour")} t'attend : une leçon avant minuit pour la garder.`,
      pose: "reflechit",
    };
  }
  if (atRecord) {
    return { record, daysToBeatRecord, message: "C'est ton record ! Reviens demain pour le battre.", pose: "fete" };
  }
  return {
    record,
    daysToBeatRecord,
    message: `Plus que ${plural(daysToBeatRecord, "jour")} pour battre ton record !`,
    pose: streak >= 7 ? "gonfle" : "bravo",
  };
}

// --- XP : barèmes réels ------------------------------------------------------

export interface XpRule {
  id: "lesson" | "perfect" | "quiz" | "game" | "training" | "quests";
  label: string;
  value: string;
}

interface XpSource {
  lessons: readonly { xp: number }[];
  games?: readonly { xp: number }[];
}

const range = (values: readonly number[], unit: string) => {
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  return min === max ? `${min} ${unit}` : `${min} à ${max} ${unit}`;
};

/** Barèmes d'XP lus dans le programme et les règles du code (rien d'inventé). */
export function xpRules(modules: readonly XpSource[]): XpRule[] {
  const lessonXp = modules.flatMap((m) => m.lessons.map((l) => l.xp));
  const gameXp = modules.flatMap((m) => (m.games ?? []).map((g) => g.xp));
  const questGems = QUEST_POOL.map((q) => q.reward);
  const rules: XpRule[] = [];
  const lessons = range(lessonXp, "XP");
  if (lessons) rules.push({ id: "lesson", label: "Leçon terminée", value: lessons });
  rules.push({ id: "perfect", label: "Leçon sans faute", value: `+${PERFECT_BONUS_XP} XP bonus` });
  rules.push({ id: "quiz", label: "Quiz final d'un module", value: `${QUIZ_XP} XP` });
  const games = range(gameXp, "XP");
  if (games) rules.push({ id: "game", label: "Mini-jeu terminé", value: games });
  rules.push({ id: "training", label: "Entraînement", value: `${TRAINING_XP_PER_CORRECT} XP par bonne réponse` });
  rules.push({ id: "quests", label: "Quêtes du jour", value: `${range(questGems, "gemmes")} chacune (pas d'XP)` });
  return rules;
}

/** Objectif du jour : progression de 0 à 1 et libellé accessible. */
export function dailyGoalProgress(xpToday: number, goal: number): { ratio: number; done: boolean; label: string } {
  const safeGoal = Math.max(1, goal);
  const ratio = Math.min(1, Math.max(0, xpToday) / safeGoal);
  return { ratio, done: xpToday >= safeGoal, label: `${Math.max(0, xpToday)} XP sur ${safeGoal} aujourd'hui` };
}

// --- Ligue de la semaine (feuille « Tes XP ») --------------------------------

export type LeagueSummary =
  | { kind: "ranked"; tier: number; tierName: string; rank: string; weekXp: number }
  | { kind: "waiting"; tier: number; tierName: string };

/** Place et ligue de la semaine, si le serveur les a données (null : invité ou pas encore chargé). */
export function leagueSummary(view: LeagueView | null): LeagueSummary | null {
  if (!view) return null;
  const me = view.members.find((m) => m.isMe);
  if (view.status !== "ok" || view.myRank === null || !me) return { kind: "waiting", tier: view.tier, tierName: view.tierName };
  return { kind: "ranked", tier: view.tier, tierName: view.tierName, rank: rankLabel(view.myRank), weekXp: me.xp };
}

// Fusion local <-> serveur, sans rien perdre.
//
// Fusion à trois voies : `base` est l'état commun écrit lors de la dernière synchro réussie
// (null pour une progression invitée jamais synchronisée, ou un 1er appareil).
//   - Leçons, quiz, jeux, modules : union ; 1re date et meilleur score (comme les triggers serveur).
//   - XP total et XP du jour : compteurs. On ajoute au serveur ce qui a été gagné localement depuis la base,
//     ce qui fusionne une progression invitée dans un compte existant sans compter deux fois.
//   - Série : union des deux périodes si elles se touchent, sinon la plus récente.
//   - Vies, dernier module, réglages : la valeur modifiée depuis la base gagne ; sinon celle du serveur.
//     1re fusion : vies de l'appareil, réglages de l'invité si le profil serveur n'a jamais été personnalisé.
//   - Exercices ratés : union ; un exercice retiré localement depuis la base est supprimé du serveur.
// Le résultat dit aussi quoi écrire côté serveur : seulement les lignes qui diffèrent.
import { FREE_MODULE_LIMIT } from "../../lib/freemium";
import { dayKey, type Hearts, MAX_HEARTS, type MissedExercise, normalizeHearts, type ReviewLog, type Streak } from "../../lib/gamification";
import type { DailyMinutes, GoalId } from "../../store/settingsStore";
import type { ThemeId } from "../../theme/themes";
import type {
  DailyXpRow,
  GameCompletionRow,
  LessonCompletionRow,
  MissedExerciseRow,
  ModuleStartRow,
  ProfileRow,
  ProfileUpdate,
  QuizResultRow,
  UserStatsRow,
  UserStatsUpdate,
} from "../supabase/types";
import {
  dailyXpToRow,
  gameToRow,
  lessonToRow,
  missedToRow,
  modulesToRows,
  progressToStats,
  quizToRow,
  roundScore,
  statsToHearts,
  type SyncedProgress,
  toMs,
} from "./mapping";

/** Jours d'XP gardés (comme progressStore). */
export const XP_HISTORY_DAYS = 30;

export interface SyncedSettings {
  themeId: ThemeId;
  goal: GoalId | null;
  dailyMinutes: DailyMinutes;
}

export interface LocalState {
  progress: SyncedProgress;
  settings: SyncedSettings;
}

export interface ServerSnapshot {
  profile: ProfileRow;
  stats: UserStatsRow | null;
  lessons: LessonCompletionRow[];
  modules: ModuleStartRow[];
  quizzes: QuizResultRow[];
  games: GameCompletionRow[];
  dailyXp: DailyXpRow[];
  missed: MissedExerciseRow[];
}

/** État commun après la dernière synchro réussie (persisté par compte). */
export interface SyncBase {
  xp: number;
  xpByDay: Record<string, number>;
  /** Vies telles que le serveur les voit après la synchro. */
  hearts: Hearts;
  lastModuleId: string | null;
  missedIds: string[];
  settings: SyncedSettings;
  /**
   * Base « en attente » seulement : XP envoyées par la synchro en cours. Si la réponse se perd (coupure,
   * app tuée) alors que le serveur a bien appliqué l'écriture, la synchro suivante le reconnaît (valeur
   * serveur = valeur envoyée) et ne recompte pas les mêmes XP.
   */
  pushedXp?: number;
  pushedXpByDay?: Record<string, number>;
}

export interface PushPlan {
  stats: UserStatsUpdate | null;
  profile: ProfileUpdate | null;
  lessons: LessonCompletionRow[];
  modules: ModuleStartRow[];
  quizzes: QuizResultRow[];
  games: GameCompletionRow[];
  dailyXp: DailyXpRow[];
  missed: MissedExerciseRow[];
  missedDeletes: string[];
}

export interface MergeResult {
  local: LocalState;
  push: PushPlan;
  /** Base à enregistrer une fois le push réussi. */
  base: SyncBase;
  /**
   * Base à enregistrer dès que `local` est appliqué, avant le push : ce que le serveur contient déjà.
   * Si le push échoue (hors ligne), la prochaine fusion renverra les gains locaux sans les compter deux fois.
   */
  pendingBase: SyncBase;
}

export interface MergeOptions {
  now: number;
  /** Compte tout juste créé : les réglages de l'invité deviennent ceux du compte. */
  isNewAccount?: boolean;
}

// ---------------------------------------------------------------------------
// Briques
// ---------------------------------------------------------------------------

const DAY_MS = 86_400_000;

/** "YYYY-MM-DD" -> numéro de jour (UTC, insensible aux changements d'heure). */
export function dayNumber(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

export function dayFromNumber(n: number): string {
  const date = new Date(n * DAY_MS);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Série : deux périodes qui se chevauchent ou se suivent fusionnent ; sinon la plus récente gagne. */
export function mergeStreak(a: Streak, b: Streak): Streak {
  const span = (s: Streak) => (s.lastDay && s.count > 0 ? { end: dayNumber(s.lastDay), start: dayNumber(s.lastDay) - s.count + 1 } : null);
  const sa = span(a);
  const sb = span(b);
  if (!sa) return sb ? { ...b } : { count: 0, lastDay: a.lastDay ?? b.lastDay };
  if (!sb) return { ...a };
  if (sa.start <= sb.end + 1 && sb.start <= sa.end + 1) {
    const start = Math.min(sa.start, sb.start);
    const end = Math.max(sa.end, sb.end);
    return { count: end - start + 1, lastDay: dayFromNumber(end) };
  }
  if (sa.end !== sb.end) return sa.end > sb.end ? { ...a } : { ...b };
  return a.count >= b.count ? { ...a } : { ...b };
}

/** Révisions du jour : même jour -> le plus grand nombre ; sinon le jour le plus récent. */
export function mergeReviewLog(a: ReviewLog, b: ReviewLog): ReviewLog {
  if (!a.day) return { ...b };
  if (!b.day) return { ...a };
  if (a.day === b.day) return { day: a.day, count: Math.max(a.count, b.count) };
  return a.day > b.day ? { ...a } : { ...b };
}

/** Compteur : valeur serveur + ce qui a été gagné localement depuis la base. */
export const mergeCounter = (local: number, server: number, base: number) => server + Math.max(0, local - base);

const earliest = (a: string, b: string) => ((toMs(a) ?? Infinity) <= (toMs(b) ?? Infinity) ? a : b);
const sameInstant = (a: string, b: string) => toMs(a) === toMs(b);

function mergeHearts(local: Hearts, server: Hearts | null, base: Hearts | null, now: number, serverExtra = 0): Hearts {
  if (!server) return local;
  const l = normalizeHearts(local, now);
  const s = normalizeHearts(server, now);
  // 1re fusion (nouvel appareil, réinstallation, invité qui se connecte) : vies naturelles de cet
  // appareil (créer un compte ne doit pas les recharger) + vies achetées du compte, jamais perdues.
  // Un pack acheté ici en invité arrive sur le compte par claim-purchases : pas compté deux fois.
  if (!base) {
    const serverNatural = Math.max(0, s.count - serverExtra);
    return { count: Math.min(l.count, MAX_HEARTS, serverNatural) + serverExtra, updatedAt: l.updatedAt };
  }
  const b = normalizeHearts(base, now);
  return l.count === b.count ? s : l; // modifiées localement depuis la base : le local gagne
}

/** Valeur modifiée localement depuis la base -> locale ; sinon celle du serveur. */
function pick3<T>(local: T, server: T, base: T | undefined, fallback: () => T): T {
  if (base === undefined) return fallback();
  return local !== base ? local : server;
}

// ---------------------------------------------------------------------------
// Fusion complète
// ---------------------------------------------------------------------------

export function mergeWithServer(local: LocalState, server: ServerSnapshot, base: SyncBase | null, options: MergeOptions): MergeResult {
  const { now, isNewAccount = false } = options;
  const userId = server.profile.id;
  const p = local.progress;

  // Leçons
  const completedLessons = { ...p.completedLessons };
  const serverLessons = new Map(server.lessons.map((r) => [r.lesson_id, r]));
  for (const row of server.lessons) {
    const mine = completedLessons[row.lesson_id];
    completedLessons[row.lesson_id] = mine
      ? { completedAt: earliest(mine.completedAt, row.completed_at), bestMistakes: Math.min(mine.bestMistakes, row.best_mistakes) }
      : { completedAt: row.completed_at, bestMistakes: row.best_mistakes };
  }
  const lessonsPush = Object.entries(completedLessons)
    .filter(([id, r]) => {
      const s = serverLessons.get(id);
      return !s || !sameInstant(s.completed_at, r.completedAt) || s.best_mistakes !== r.bestMistakes;
    })
    .map(([id, r]) => lessonToRow(userId, id, r));

  // Quiz réussis (badges)
  const passedQuizzes = { ...p.passedQuizzes };
  const serverQuizzes = new Map(server.quizzes.map((r) => [r.module_id, r]));
  for (const row of server.quizzes) {
    const mine = passedQuizzes[row.module_id];
    const score = roundScore(row.best_score);
    passedQuizzes[row.module_id] = mine
      ? { passedAt: earliest(mine.passedAt, row.passed_at), score: Math.max(roundScore(mine.score), score) }
      : { passedAt: row.passed_at, score };
  }
  const quizzesPush = Object.entries(passedQuizzes)
    .filter(([id, r]) => {
      const s = serverQuizzes.get(id);
      return !s || !sameInstant(s.passed_at, r.passedAt) || roundScore(s.best_score) !== roundScore(r.score);
    })
    .map(([id, r]) => quizToRow(userId, id, r));

  // Mini-jeux
  const completedGames = { ...p.completedGames };
  const serverGames = new Map(server.games.map((r) => [r.game_id, r]));
  for (const row of server.games) {
    const mine = completedGames[row.game_id];
    const score = roundScore(row.best_score);
    completedGames[row.game_id] = mine
      ? { completedAt: earliest(mine.completedAt, row.completed_at), bestScore: Math.max(roundScore(mine.bestScore), score) }
      : { completedAt: row.completed_at, bestScore: score };
  }
  const gamesPush = Object.entries(completedGames)
    .filter(([id, r]) => {
      const s = serverGames.get(id);
      return !s || !sameInstant(s.completed_at, r.completedAt) || roundScore(s.best_score) !== roundScore(r.bestScore);
    })
    .map(([id, r]) => gameToRow(userId, id, r));

  // Modules démarrés : ordre serveur (started_at), puis les modules seulement locaux dans leur ordre.
  const serverModuleIds = [...server.modules]
    .sort((a, b) => (toMs(a.started_at) ?? 0) - (toMs(b.started_at) ?? 0))
    .map((r) => r.module_id);
  // Au plus 3 places gratuites (le serveur ignore les suivantes, migration 0008).
  const localOnlyModules = p.startedModules.filter((id) => !serverModuleIds.includes(id)).slice(0, Math.max(0, FREE_MODULE_LIMIT - serverModuleIds.length));
  const startedModules = [...serverModuleIds, ...localOnlyModules].slice(0, FREE_MODULE_LIMIT);
  const modulesPush = modulesToRows(userId, localOnlyModules, now);

  // XP total et XP par jour (compteurs)
  const serverXp = server.stats?.xp ?? 0;
  const xpBase = base?.pushedXp !== undefined && serverXp === base.pushedXp ? base.pushedXp : (base?.xp ?? 0);
  const xp = mergeCounter(p.xp, serverXp, xpBase);
  const serverDaily = new Map(server.dailyXp.map((r) => [r.day, r.xp]));
  const days = new Set([...Object.keys(p.xpByDay), ...serverDaily.keys()]);
  const allDaily: Record<string, number> = {};
  // Jours plus anciens que la fenêtre lue sur le serveur : gardés tels quels, jamais renvoyés
  // (sinon « absent du serveur » serait pris pour 0 et l'historique effacé).
  const since = dayFromNumber(dayNumber(dayKey(new Date(now))) - XP_HISTORY_DAYS);
  for (const day of days) {
    if (day < since) {
      allDaily[day] = p.xpByDay[day] ?? 0;
      continue;
    }
    const pushed = base?.pushedXpByDay?.[day];
    const dayBase = pushed !== undefined && serverDaily.get(day) === pushed ? pushed : (base?.xpByDay[day] ?? 0);
    allDaily[day] = mergeCounter(p.xpByDay[day] ?? 0, serverDaily.get(day) ?? 0, dayBase);
  }
  const keptDays = Object.keys(allDaily).sort().slice(-XP_HISTORY_DAYS);
  const xpByDay: Record<string, number> = {};
  for (const day of keptDays) xpByDay[day] = allDaily[day];
  const dailyPush = keptDays
    .filter((day) => day >= since && serverDaily.get(day) !== xpByDay[day])
    .map((day) => dailyXpToRow(userId, day, xpByDay[day]));

  // Série, révisions, vies, dernier module
  const serverStreak: Streak = { count: server.stats?.streak_count ?? 0, lastDay: server.stats?.streak_last_day ?? null };
  const streak = mergeStreak(p.streak, serverStreak);
  const reviewLog = server.stats
    ? mergeReviewLog(p.reviewLog, { day: server.stats.review_day, count: server.stats.review_count })
    : p.reviewLog;
  const serverHearts = server.stats ? statsToHearts(server.stats) : null;
  const hearts = mergeHearts(p.hearts, serverHearts, base?.hearts ?? null, now, server.stats?.extra_lives ?? 0);
  const serverLastModule = server.stats?.last_module_id ?? null;
  const lastModuleId = pick3(p.lastModuleId, serverLastModule, base?.lastModuleId, () => p.lastModuleId ?? serverLastModule);

  // Exercices ratés (fusion à trois voies, suppressions comprises)
  const baseMissed = new Set(base?.missedIds ?? []);
  const serverMissed = new Map(server.missed.map((r) => [r.exercise_id, r]));
  const missedExercises: Record<string, MissedExercise> = {};
  const missedPush: MissedExerciseRow[] = [];
  const missedDeletes: string[] = [];
  for (const [id, mine] of Object.entries(p.missedExercises)) {
    const s = serverMissed.get(id);
    const merged = s
      ? { count: Math.max(mine.count, s.miss_count), lastMissedAt: Math.max(mine.lastMissedAt, toMs(s.last_missed_at) ?? 0) }
      : mine;
    missedExercises[id] = merged;
    if (!s || s.miss_count !== merged.count || toMs(s.last_missed_at) !== merged.lastMissedAt) {
      missedPush.push(missedToRow(userId, id, merged));
    }
  }
  for (const [id, s] of serverMissed) {
    if (id in p.missedExercises) continue;
    if (baseMissed.has(id)) missedDeletes.push(id); // réussi en révision ici depuis la dernière synchro
    else missedExercises[id] = { count: s.miss_count, lastMissedAt: toMs(s.last_missed_at) ?? now };
  }

  const progress: SyncedProgress = {
    completedLessons,
    completedGames,
    startedModules,
    lastModuleId,
    passedQuizzes,
    xp,
    xpByDay,
    streak,
    hearts,
    reviewLog,
    missedExercises,
  };

  // user_stats : une seule ligne, envoyée si elle diffère du serveur.
  const serverExtra = server.stats?.extra_lives ?? 0;
  const stats = progressToStats(progress, serverExtra, server.stats?.lives);
  const statsChanged =
    !server.stats ||
    stats.xp !== server.stats.xp ||
    stats.streak_count !== server.stats.streak_count ||
    stats.streak_last_day !== server.stats.streak_last_day ||
    stats.lives !== server.stats.lives ||
    stats.extra_lives !== server.stats.extra_lives ||
    (stats.lives < MAX_HEARTS && !sameInstant(stats.lives_updated_at, server.stats.lives_updated_at)) ||
    stats.review_day !== server.stats.review_day ||
    stats.review_count !== server.stats.review_count ||
    stats.last_module_id !== server.stats.last_module_id;

  // Réglages <-> profil (thème, objectif, minutes)
  const s = local.settings;
  const prof = server.profile;
  // Profil jamais personnalisé (valeurs par défaut de la migration) : les choix faits en invité l'emportent.
  const untouched = prof.goal === null && prof.theme === "menthe" && prof.daily_minutes === 10;
  const firstMerge = (mine: SyncedSettings[keyof SyncedSettings], theirs: SyncedSettings[keyof SyncedSettings] | null) =>
    isNewAccount || untouched || theirs === null ? mine : theirs;
  const settings: SyncedSettings = {
    themeId: pick3(s.themeId, prof.theme, base?.settings.themeId, () => firstMerge(s.themeId, prof.theme) as ThemeId),
    goal: pick3(s.goal, prof.goal, base?.settings.goal, () => firstMerge(s.goal, prof.goal) as GoalId | null),
    dailyMinutes: pick3(s.dailyMinutes, prof.daily_minutes, base?.settings.dailyMinutes, () =>
      firstMerge(s.dailyMinutes, prof.daily_minutes) as DailyMinutes,
    ),
  };
  const profilePatch: ProfileUpdate = {};
  if (settings.themeId !== prof.theme) profilePatch.theme = settings.themeId;
  if (settings.goal !== prof.goal && settings.goal !== null) profilePatch.goal = settings.goal;
  if (settings.dailyMinutes !== prof.daily_minutes) profilePatch.daily_minutes = settings.dailyMinutes;

  const pushedStats = statsChanged ? stats : null;
  // Vies telles que le serveur les verra : c'est la base de la prochaine fusion.
  const heartsSeenByServer = pushedStats ? statsToHearts(pushedStats) : (serverHearts ?? hearts);

  return {
    local: { progress, settings },
    push: {
      stats: pushedStats,
      profile: Object.keys(profilePatch).length > 0 ? profilePatch : null,
      lessons: lessonsPush,
      modules: modulesPush,
      quizzes: quizzesPush,
      games: gamesPush,
      dailyXp: dailyPush,
      missed: missedPush,
      missedDeletes,
    },
    base: {
      xp,
      xpByDay: { ...xpByDay },
      hearts: heartsSeenByServer,
      lastModuleId,
      missedIds: Object.keys(missedExercises),
      settings: { ...settings },
    },
    pendingBase: {
      xp: serverXp,
      xpByDay: Object.fromEntries(keptDays.filter((day) => serverDaily.has(day)).map((day) => [day, serverDaily.get(day)!])),
      hearts: serverHearts ?? hearts,
      lastModuleId: serverLastModule,
      missedIds: [...serverMissed.keys()],
      settings: { themeId: prof.theme, goal: prof.goal, dailyMinutes: prof.daily_minutes },
      pushedXp: xp,
      pushedXpByDay: Object.fromEntries(dailyPush.map((row) => [row.day, row.xp])),
    },
  };
}

export const isEmptyPush = (push: PushPlan): boolean =>
  !push.stats &&
  !push.profile &&
  push.lessons.length === 0 &&
  push.modules.length === 0 &&
  push.quizzes.length === 0 &&
  push.games.length === 0 &&
  push.dailyXp.length === 0 &&
  push.missed.length === 0 &&
  push.missedDeletes.length === 0;

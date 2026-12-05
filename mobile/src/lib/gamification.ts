// Règles de gamification : fonctions pures (testables, indépendantes du stockage).

export const MAX_HEARTS = 5;
export const XP_PER_LEVEL = 100;
export const PERFECT_BONUS_XP = 5;
export const QUIZ_XP = 20;
export const QUIZ_PASS_SCORE = 0.7;

/** Clé de jour locale « AAAA-MM-JJ ». */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function previousDayKey(date: Date): string {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1, 12);
  return dayKey(copy);
}

// --- Série -------------------------------------------------------------------

export interface Streak {
  count: number;
  lastDay: string | null;
}

/** Applique une activité (leçon terminée) au jour `now`. */
export function applyActivity(streak: Streak, now: Date): Streak {
  const today = dayKey(now);
  if (streak.lastDay === today) return streak;
  if (streak.lastDay === previousDayKey(now)) return { count: streak.count + 1, lastDay: today };
  return { count: 1, lastDay: today };
}

/** Série affichée : elle tombe à 0 si le dernier jour actif est avant hier. */
export function displayStreak(streak: Streak, now: Date): number {
  if (streak.lastDay === dayKey(now) || streak.lastDay === previousDayKey(now)) return streak.count;
  return 0;
}

// --- Vies (cœurs) -----------------------------------------------------------
//
// Version gratuite : 5 vies en recharge naturelle (+1 toutes les 4 h). Les packs de vies
// peuvent faire dépasser 5 ; au-dessus de 5, la recharge est en pause. Les vies illimitées (packs 24 h / 7 jours) et Skalzy Pro
// rendent les vies illimitées (Pro prioritaire). La révision rend 1 vie (3 fois par jour, plafond 5).

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const HEART_REGEN_MS = 4 * HOUR_MS;

export interface Hearts {
  /** Vies en stock (peut dépasser MAX_HEARTS grâce aux packs). */
  count: number;
  /** Début de la période de recharge en cours (ms). Sans objet tant que count >= MAX_HEARTS. */
  updatedAt: number;
}

/**
 * Vies disponibles à l'instant `now`, recharge comprise. Calcul fermé : juste même après
 * une longue absence, jamais au-delà de MAX_HEARTS par la recharge, et sans toucher
 * à un stock déjà supérieur (packs).
 */
export function normalizeHearts(hearts: Hearts, now: number): Hearts {
  if (hearts.count >= MAX_HEARTS) return { count: hearts.count, updatedAt: now };
  const regenerated = Math.floor(Math.max(0, now - hearts.updatedAt) / HEART_REGEN_MS);
  if (regenerated === 0) return hearts;
  const count = Math.min(MAX_HEARTS, hearts.count + regenerated);
  return count >= MAX_HEARTS
    ? { count, updatedAt: now }
    : { count, updatedAt: hearts.updatedAt + regenerated * HEART_REGEN_MS };
}

export function loseHeart(hearts: Hearts, now: number): Hearts {
  const current = normalizeHearts(hearts, now);
  // La recharge démarre au moment où l'on repasse sous le plafond.
  return { count: Math.max(0, current.count - 1), updatedAt: current.count >= MAX_HEARTS ? now : current.updatedAt };
}

/** Ajoute des vies (pack) : pas de plafond, la recharge en cours est conservée si on reste sous 5. */
export function addHearts(hearts: Hearts, amount: number, now: number): Hearts {
  const current = normalizeHearts(hearts, now);
  const count = current.count + Math.max(0, Math.floor(amount));
  return { count, updatedAt: count >= MAX_HEARTS ? now : current.updatedAt };
}

/** Millisecondes avant la prochaine vie (null si la recharge est pleine ou en pause). */
export function msUntilNextHeart(hearts: Hearts, now: number): number | null {
  const current = normalizeHearts(hearts, now);
  if (current.count >= MAX_HEARTS) return null;
  return HEART_REGEN_MS - (now - current.updatedAt);
}

/**
 * Instant (ms) où la recharge naturelle ramène les vies à MAX_HEARTS, ou null si elles y sont déjà
 * (ou au-dessus grâce à un pack). Peut être dans le passé si la recharge est déjà finie.
 */
export function heartsFullAt(hearts: Hearts): number | null {
  if (hearts.count >= MAX_HEARTS) return null;
  return hearts.updatedAt + (MAX_HEARTS - Math.max(0, hearts.count)) * HEART_REGEN_MS;
}

// --- Vies illimitées temporaires (packs, « energy » dans le code) --------------------------

export const ENERGY_24H_MS = DAY_MS;
export const ENERGY_7D_MS = 7 * DAY_MS;

/** Prolonge les vies illimitées : la durée s'ajoute à la fin actuelle si elle est encore active, sinon part de `now`. */
export function extendEnergy(energyUntil: number | null, durationMs: number, now: number): number {
  const base = energyUntil !== null && energyUntil > now ? energyUntil : now;
  return base + durationMs;
}

export function isEnergyActive(energyUntil: number | null, now: number): boolean {
  return energyUntil !== null && energyUntil > now;
}

// --- État des vies -----------------------------------------------------------

export type LivesMode = "pro" | "energy" | "hearts";

export interface LivesInput {
  hearts: Hearts;
  energyUntil: number | null;
  isPro: boolean;
}

export interface LivesStatus {
  mode: LivesMode;
  /** Vies illimitées (Pro ou pack 24 h / 7 jours). */
  unlimited: boolean;
  /** Vies en stock (recharge comprise), même pendant les vies illimitées ou le Pro. */
  count: number;
  /** Plus aucune vie et rien d'illimité : on ne peut pas jouer. */
  blocked: boolean;
  /** Fin des vies illimitées achetées (null si inactive ou si le Pro prime). */
  energyUntil: number | null;
  energyMsLeft: number | null;
  nextHeartMs: number | null;
}

/** État des vies à l'instant `now`. Skalzy Pro est prioritaire sur les vies illimitées achetées et le stock. */
export function livesStatus({ hearts, energyUntil, isPro }: LivesInput, now: number): LivesStatus {
  const count = normalizeHearts(hearts, now).count;
  const nextHeartMs = msUntilNextHeart(hearts, now);
  const energy = isEnergyActive(energyUntil, now);
  const mode: LivesMode = isPro ? "pro" : energy ? "energy" : "hearts";
  const unlimited = mode !== "hearts";
  return {
    mode,
    unlimited,
    count,
    blocked: !unlimited && count === 0,
    energyUntil: mode === "energy" ? energyUntil : null,
    energyMsLeft: mode === "energy" && energyUntil !== null ? energyUntil - now : null,
    nextHeartMs,
  };
}

export type SessionMode = "lesson" | "quiz" | "review" | "training";

/** Révision (+1 vie) et entraînement libre : erreurs gratuites, exercices tirés de ceux déjà vus. */
export function isPracticeMode(mode: SessionMode): boolean {
  return mode === "review" || mode === "training";
}

/** Une erreur coûte une vie, sauf en révision ou entraînement, pendant les vies illimitées ou avec Pro. */
export function mistakeCostsHeart(input: Omit<LivesInput, "hearts">, mode: SessionMode, now: number): boolean {
  if (isPracticeMode(mode) || input.isPro) return false;
  return !isEnergyActive(input.energyUntil, now);
}

// --- Révision ----------------------------------------------------------------

export const REVIEW_SIZE = 5;
export const REVIEW_PASS_CORRECT = 4;
export const REVIEW_DAILY_LIMIT = 3;

export interface ReviewLog {
  /** Jour (dayKey) des révisions comptées. */
  day: string | null;
  /** Révisions tentées ce jour-là (réussies ou non), quand elles pouvaient rendre une vie. */
  count: number;
}

export function reviewsLeftToday(log: ReviewLog, now: Date): number {
  const used = log.day === dayKey(now) ? log.count : 0;
  return Math.max(0, REVIEW_DAILY_LIMIT - used);
}

export function isReviewPassed(correct: number): boolean {
  return correct >= REVIEW_PASS_CORRECT;
}

/** Une révision réussie peut-elle rendre une vie maintenant ? */
export function canEarnReviewHeart(hearts: Hearts, log: ReviewLog, now: number): boolean {
  return reviewsLeftToday(log, new Date(now)) > 0 && normalizeHearts(hearts, now).count < MAX_HEARTS;
}

export interface ReviewOutcome {
  hearts: Hearts;
  log: ReviewLog;
  passed: boolean;
  /** Une vie a été rendue. */
  rewarded: boolean;
}

/** Applique le résultat d'une révision : +1 vie si réussie, dans la limite du jour et du plafond. */
/**
 * Fin d'une révision : chaque tentative compte (3 par jour), réussie ou non ; une réussite rend 1 vie.
 * Vies pleines ou tentatives épuisées : rien n'est compté (c'est alors un simple entraînement).
 */
export function applyReviewResult(hearts: Hearts, log: ReviewLog, correct: number, now: number): ReviewOutcome {
  const passed = isReviewPassed(correct);
  const current = normalizeHearts(hearts, now);
  if (!canEarnReviewHeart(current, log, now)) return { hearts: current, log, passed, rewarded: false };
  const counted = countReviewAttempt(log, now);
  return passed
    ? { hearts: addHearts(current, 1, now), log: counted, passed, rewarded: true }
    : { hearts: current, log: counted, passed, rewarded: false };
}

/** Une tentative de révision de plus aujourd'hui (aussi quand on quitte en cours de route). */
export function countReviewAttempt(log: ReviewLog, now: number): ReviewLog {
  const today = dayKey(new Date(now));
  const used = log.day === today ? log.count : 0;
  return { day: today, count: Math.min(REVIEW_DAILY_LIMIT, used + 1) };
}

export interface MissedExercise {
  count: number;
  lastMissedAt: number;
}

/** Met à jour les exercices ratés : une erreur l'ajoute, une bonne réponse en révision (ou entraînement) le retire. */
export function recordAnswer(
  missed: Record<string, MissedExercise>,
  exerciseId: string,
  correct: boolean,
  mode: SessionMode,
  now: number,
): Record<string, MissedExercise> {
  if (correct) {
    if (!isPracticeMode(mode) || !(exerciseId in missed)) return missed;
    const { [exerciseId]: _removed, ...rest } = missed;
    return rest;
  }
  const previous = missed[exerciseId];
  return { ...missed, [exerciseId]: { count: (previous?.count ?? 0) + 1, lastMissedAt: now } };
}

/**
 * Choisit les exercices d'une révision parmi ceux déjà vus : d'abord les ratés
 * (les plus ratés, puis les plus récents), puis des exercices tirés au hasard.
 */
export function pickReviewExercises<T extends { id: string }>(
  seen: readonly T[],
  missed: Record<string, MissedExercise>,
  size = REVIEW_SIZE,
  random: () => number = Math.random,
): T[] {
  const unique = [...new Map(seen.map((e) => [e.id, e])).values()];
  const failed = unique
    .filter((e) => e.id in missed)
    .sort((a, b) => missed[b.id].count - missed[a.id].count || missed[b.id].lastMissedAt - missed[a.id].lastMissedAt);
  const others = unique.filter((e) => !(e.id in missed));
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  return [...failed, ...others].slice(0, size);
}

// --- Affichage des durées ----------------------------------------------------

/** « 3 h 05 min », « 12 min », « 6 j 23 h » (arrondi à la minute supérieure). */
export function formatDuration(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return hours > 0 ? `${days} j ${hours} h` : `${days} j`;
  if (hours > 0) return `${hours} h ${String(mins).padStart(2, "0")} min`;
  return `${mins} min`;
}

/** Compte à rebours « 3:59:07 » (ou « 59:07 » sous l'heure). */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

// --- XP et niveaux -----------------------------------------------------------

export interface LevelInfo {
  level: number;
  /** XP gagnés dans le niveau en cours. */
  current: number;
  needed: number;
}

export function levelInfo(xp: number): LevelInfo {
  const safe = Math.max(0, Math.floor(xp));
  return { level: Math.floor(safe / XP_PER_LEVEL) + 1, current: safe % XP_PER_LEVEL, needed: XP_PER_LEVEL };
}

export function lessonXp(baseXp: number, mistakes: number): number {
  return baseXp + (mistakes === 0 ? PERFECT_BONUS_XP : 0);
}

/** Objectif d'XP quotidien dérivé du rythme choisi (≈ 10 XP pour 5 minutes). */
export function dailyXpGoal(minutes: number): number {
  return minutes * 2;
}

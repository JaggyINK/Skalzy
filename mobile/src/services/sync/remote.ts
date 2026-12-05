// Lectures et écritures Supabase de la synchro. Le client est injecté (mock dans les tests).
//
// Règle : on n'écrit jamais pro_until, energy_until, referral_code, referred_by ni de crédit de vies.
// Seules les colonnes autorisées par la migration sont envoyées (voir ProfileUpdate / UserStatsUpdate).
import type { SupabaseClient } from "@supabase/supabase-js";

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
} from "../supabase/types";
import { dayFromNumber, dayNumber, type PushPlan, type ServerSnapshot, XP_HISTORY_DAYS } from "./merge";

export class SyncError extends Error {
  constructor(
    message: string,
    readonly cause: unknown,
  ) {
    super(message);
    this.name = "SyncError";
  }
}

interface Result<T> {
  data: T | null;
  error: unknown;
}

function unwrap<T>(label: string, result: Result<T>): T {
  if (result.error) throw new SyncError(`${label} : échec`, result.error);
  return result.data as T;
}

const PROFILE_COLUMNS = "id, pseudo, theme, goal, daily_minutes, referral_code, referred_by, pro_until, energy_until, created_at, updated_at";

export async function fetchProfile(client: SupabaseClient, userId: string): Promise<ProfileRow> {
  const withPseudoDate = await client.from("profiles").select(`${PROFILE_COLUMNS}, pseudo_changed_at`).eq("id", userId).single();
  // Base sans la migration 0007 (colonne inconnue, 42703) : profil lu sans la date, la synchro continue.
  if ((withPseudoDate.error as { code?: string } | null)?.code === "42703") {
    return unwrap<ProfileRow>("profil", await client.from("profiles").select(PROFILE_COLUMNS).eq("id", userId).single());
  }
  return unwrap<ProfileRow>("profil", withPseudoDate);
}

/** Toute la progression du compte (les RLS limitent déjà aux lignes de l'utilisateur). */
export async function fetchSnapshot(client: SupabaseClient, userId: string, today: string): Promise<ServerSnapshot> {
  const since = dayFromNumber(dayNumber(today) - XP_HISTORY_DAYS);
  const [profile, stats, lessons, modules, quizzes, games, dailyXp, missed] = await Promise.all([
    fetchProfile(client, userId),
    client.from("user_stats").select("*").eq("user_id", userId).maybeSingle(),
    client.from("lesson_completions").select("*").eq("user_id", userId),
    client.from("module_starts").select("*").eq("user_id", userId),
    client.from("quiz_results").select("*").eq("user_id", userId),
    client.from("game_completions").select("*").eq("user_id", userId),
    client.from("daily_xp").select("*").eq("user_id", userId).gte("day", since),
    client.from("missed_exercises").select("*").eq("user_id", userId),
  ]);
  return {
    profile,
    stats: unwrap<UserStatsRow | null>("statistiques", stats),
    lessons: unwrap<LessonCompletionRow[]>("leçons", lessons) ?? [],
    modules: unwrap<ModuleStartRow[]>("modules", modules) ?? [],
    quizzes: unwrap<QuizResultRow[]>("quiz", quizzes) ?? [],
    games: unwrap<GameCompletionRow[]>("mini-jeux", games) ?? [],
    dailyXp: unwrap<DailyXpRow[]>("XP du jour", dailyXp) ?? [],
    missed: unwrap<MissedExerciseRow[]>("exercices ratés", missed) ?? [],
  };
}

/**
 * Applique le plan. Les upserts sont idempotents : les triggers serveur gardent la 1re date
 * et le meilleur score, donc rejouer un plan (après une coupure réseau) ne dégrade rien.
 */
export async function pushPlan(client: SupabaseClient, userId: string, plan: PushPlan): Promise<void> {
  const upsert = async (table: string, rows: object[], onConflict: string) => {
    if (rows.length === 0) return;
    unwrap(table, await client.from(table).upsert(rows, { onConflict }));
  };
  await Promise.all([
    upsert("lesson_completions", plan.lessons, "user_id,lesson_id"),
    upsert("module_starts", plan.modules, "user_id,module_id"),
    upsert("quiz_results", plan.quizzes, "user_id,module_id"),
    upsert("game_completions", plan.games, "user_id,game_id"),
    upsert("daily_xp", plan.dailyXp, "user_id,day"),
    upsert("missed_exercises", plan.missed, "user_id,exercise_id"),
  ]);
  if (plan.missedDeletes.length > 0) {
    unwrap(
      "exercices ratés",
      await client.from("missed_exercises").delete().eq("user_id", userId).in("exercise_id", plan.missedDeletes),
    );
  }
  // user_stats existe toujours (créée à l'inscription) : simple UPDATE des colonnes autorisées.
  if (plan.stats) unwrap("statistiques", await client.from("user_stats").update(plan.stats).eq("user_id", userId));
  if (plan.profile) await updateProfile(client, userId, plan.profile);
}

export async function updateProfile(client: SupabaseClient, userId: string, patch: ProfileUpdate): Promise<void> {
  // Liste blanche : même si un appelant passe un objet plus large, rien d'autre ne part.
  const safe: ProfileUpdate = {};
  if (patch.theme !== undefined) safe.theme = patch.theme;
  if (patch.goal !== undefined) safe.goal = patch.goal;
  if (patch.daily_minutes !== undefined) safe.daily_minutes = patch.daily_minutes;
  if (Object.keys(safe).length === 0) return;
  unwrap("profil", await client.from("profiles").update(safe).eq("id", userId));
}

/** « Réinitialiser la progression » sur un compte : efface la progression serveur (pas les achats). */
export async function resetRemoteProgress(client: SupabaseClient, userId: string): Promise<void> {
  // Sans module_starts : les 3 modules gratuits choisis restent acquis (le serveur refuse leur suppression,
  // sinon chaque réinitialisation rendrait 3 nouveaux modules gratuits).
  const tables = ["lesson_completions", "quiz_results", "game_completions", "daily_xp", "missed_exercises"];
  await Promise.all(tables.map(async (t) => unwrap(t, await client.from(t).delete().eq("user_id", userId))));
  unwrap(
    "statistiques",
    await client
      .from("user_stats")
      .update({ xp: 0, streak_count: 0, streak_last_day: null, review_day: null, review_count: 0, last_module_id: null })
      .eq("user_id", userId),
  );
}

/** Nombre de filleuls (parrain = moi). */
export async function fetchReferralCount(client: SupabaseClient, userId: string): Promise<number> {
  const { count, error } = await client
    .from("referrals")
    .select("id", { count: "exact", head: true })
    .eq("referrer_id", userId);
  if (error) throw new SyncError("parrainages : échec", error);
  return count ?? 0;
}

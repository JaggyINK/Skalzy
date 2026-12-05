// Lignes des tables Supabase (supabase/migrations/0001_initial.sql), telles que renvoyées par PostgREST.
// Les dates sont des chaînes ISO (timestamptz) ou "YYYY-MM-DD" (date).

export interface ProfileRow {
  id: string;
  pseudo: string | null;
  theme: "menthe" | "indigo" | "corail" | "lime";
  goal: "lancer" | "side" | "scaler" | "curieux" | null;
  daily_minutes: 5 | 10 | 15 | 20;
  referral_code: string;
  referred_by: string | null;
  /** Lecture seule pour l'app (modifié par redeem_referral ou le serveur). */
  pro_until: string | null;
  /** Lecture seule pour l'app (modifié par le serveur). */
  energy_until: string | null;
  /** Dernier changement de pseudo (migration 0007 ; absent avant). Lecture seule pour l'app. */
  pseudo_changed_at?: string | null;
  created_at: string;
  updated_at: string;
}

/** Colonnes de `profiles` que le client a le droit d'écrire. */
/** Le pseudo n'en fait pas partie : il est unique et passe par la RPC set_my_pseudo (services/auth/pseudo.ts). */
export type ProfileUpdate = Partial<Pick<ProfileRow, "theme" | "goal" | "daily_minutes">>;

export interface UserStatsRow {
  user_id: string;
  xp: number;
  streak_count: number;
  streak_last_day: string | null;
  lives: number;
  lives_updated_at: string;
  /** Vies achetées : le client peut seulement les faire baisser. */
  extra_lives: number;
  review_day: string | null;
  review_count: number;
  last_module_id: string | null;
  updated_at?: string;
}

/** Colonnes de `user_stats` que le client a le droit d'écrire. */
export type UserStatsUpdate = Omit<UserStatsRow, "user_id" | "updated_at">;

export interface LessonCompletionRow {
  user_id: string;
  lesson_id: string;
  completed_at: string;
  best_mistakes: number;
}

export interface ModuleStartRow {
  user_id: string;
  module_id: string;
  started_at: string;
}

export interface QuizResultRow {
  user_id: string;
  module_id: string;
  passed_at: string;
  /** numeric(4,3) : PostgREST peut le renvoyer en chaîne. */
  best_score: number | string;
}

export interface GameCompletionRow {
  user_id: string;
  game_id: string;
  completed_at: string;
  best_score: number | string;
}

export interface DailyXpRow {
  user_id: string;
  day: string;
  xp: number;
}

export interface MissedExerciseRow {
  user_id: string;
  exercise_id: string;
  miss_count: number;
  last_missed_at: string;
}

/** Statuts renvoyés par la RPC redeem_referral. */
export type RedeemStatus = "ok" | "code_invalide" | "deja_utilise" | "propre_code" | "trop_tard" | "croise" | "email_non_confirme";

export interface RedeemReferralResponse {
  status: RedeemStatus | string;
  code?: string;
  bonus_days?: number;
  pro_until?: string;
}

// Configuration Supabase lue dans l'environnement (mobile/.env.local, hors Git).
// Sans URL ni clé publique, l'app reste en mode invité.

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "";
// Nouveau nom (« publishable key ») accepté aussi, pour suivre la doc Supabase / Expo actuelle.
export const SUPABASE_ANON_KEY =
  (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY)?.trim() ?? "";

export const isSupabaseConfigured = /^https:\/\/\S+$/.test(SUPABASE_URL) && SUPABASE_ANON_KEY.length > 0;

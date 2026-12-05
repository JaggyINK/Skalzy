// Client Supabase unique de l'app.
//
// Sans EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY, `supabase` vaut null
// et toute l'app reste en mode invité (stockage local uniquement).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppState } from "react-native";

import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "./config";
import { secureSessionStorage } from "./secureStorage";

export { isSupabaseConfigured };

/** Clé de la session dans le stockage chiffré (et `${clé}-code-verifier` pour le flux PKCE). */
export const AUTH_STORAGE_KEY = "skalzy.auth";

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: secureSessionStorage,
        storageKey: AUTH_STORAGE_KEY,
        autoRefreshToken: true,
        persistSession: true,
        // Pas d'URL à lire sur iOS : les liens magiques sont traités par services/auth/redirect.ts.
        detectSessionInUrl: false,
        // PKCE : un lien de connexion ne s'ouvre que sur l'appareil qui l'a demandé (le code_verifier
        // reste dans le trousseau). Un lien fabriqué par un tiers ne peut plus connecter à son compte.
        flowType: "pkce",
      },
    })
  : null;

if (supabase) {
  // Le rafraîchissement du jeton ne tourne qu'au premier plan (recommandation Supabase pour React Native) :
  // au retour dans l'app, le jeton expiré est renouvelé tout de suite.
  if (AppState.currentState === "active") supabase.auth.startAutoRefresh();
  AppState.addEventListener("change", (state) => {
    if (state === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

/** Efface la session enregistrée sur l'appareil (déconnexion hors ligne, compte supprimé). */
export async function removeStoredSession(): Promise<void> {
  await Promise.all([
    secureSessionStorage.removeItem(AUTH_STORAGE_KEY),
    secureSessionStorage.removeItem(`${AUTH_STORAGE_KEY}-code-verifier`),
    secureSessionStorage.removeItem(`${AUTH_STORAGE_KEY}-user`),
  ]);
}

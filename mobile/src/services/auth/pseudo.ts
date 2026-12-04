// Pseudo unique (migration 0006) : vérification de disponibilité et changement via les RPC Supabase.
// Le client est injecté (faux client dans les tests) ; par défaut, celui de l'app.
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "../supabase/client";
import { isNetworkError } from "../supabase/errors";
import { normalizePseudo, validatePseudo } from "./validation";

export type PseudoCheck = "available" | "taken" | "invalid" | "offline";
export type PseudoClaim = "ok" | "taken" | "invalid" | "offline" | "error";

/** Disponibilité d'un pseudo (aussi sans compte, pendant l'accueil). */
export async function checkPseudo(candidate: string, client: SupabaseClient | null = supabase): Promise<PseudoCheck> {
  if (validatePseudo(candidate, true)) return "invalid";
  if (!client) return "offline";
  try {
    const { data, error } = await client.rpc("pseudo_available", { candidate: normalizePseudo(candidate) });
    if (error) return "offline";
    return data === true ? "available" : "taken";
  } catch {
    return "offline";
  }
}

/** Donne ce pseudo au compte connecté. */
export async function claimPseudo(candidate: string, client: SupabaseClient | null = supabase): Promise<PseudoClaim> {
  if (validatePseudo(candidate, true)) return "invalid";
  if (!client) return "error";
  try {
    const { data, error } = await client.rpc("set_my_pseudo", { new_pseudo: normalizePseudo(candidate) });
    if (error) return isNetworkError(error) ? "offline" : "error";
    return data === "ok" || data === "taken" || data === "invalid" ? data : "error";
  } catch (error) {
    return isNetworkError(error) ? "offline" : "error";
  }
}

export const PSEUDO_TAKEN_TEXT = "Ce pseudo est déjà pris. Essaie une variante (un chiffre, un tiret…).";

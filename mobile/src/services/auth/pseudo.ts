// Pseudo unique (migration 0006) : vérification de disponibilité et changement via les RPC Supabase.
// Le client est injecté (faux client dans les tests) ; par défaut, celui de l'app.
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "../supabase/client";
import { isNetworkError } from "../supabase/errors";
import { normalizePseudo, validatePseudo } from "./validation";

export type PseudoCheck = "available" | "taken" | "invalid" | "offline";

const CHECK_TIMEOUT_MS = 6000;
export type PseudoClaim = "ok" | "taken" | "invalid" | "too_soon" | "offline" | "error";

/** Le premier choix est libre ; ensuite, un changement tous les 90 jours (migration 0007). */
export const PSEUDO_COOLDOWN_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Date à partir de laquelle le pseudo peut de nouveau changer, ou null si c'est possible tout de suite. */
export function nextPseudoChangeAt(changedAt: number | null | undefined, now: number): number | null {
  if (!changedAt) return null;
  const next = changedAt + PSEUDO_COOLDOWN_DAYS * DAY_MS;
  return next > now ? next : null;
}

/** « 5 mars 2027 » */
export const formatPseudoDate = (ms: number) => new Date(ms).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

export const PSEUDO_RULE_TEXT = `Tu pourras le changer une fois tous les ${PSEUDO_COOLDOWN_DAYS} jours.`;

/** Disponibilité d'un pseudo (aussi sans compte, pendant l'accueil). */
export async function checkPseudo(candidate: string, client: SupabaseClient | null = supabase): Promise<PseudoCheck> {
  if (validatePseudo(candidate, true)) return "invalid";
  if (!client) return "offline";
  try {
    const pseudo = normalizePseudo(candidate);
    // pseudo_check (migration 0008) distingue « pris » et « refusé » (mot interdit, nom réservé).
    // Réseau lent : au-delà de 6 s, « hors ligne » (l'accueil n'est pas bloqué ; vérifié à la création du compte).
    const timeout = new Promise<{ data: null; error: Error }>((resolve) =>
      setTimeout(() => resolve({ data: null, error: new Error("timeout") }), CHECK_TIMEOUT_MS),
    );
    const { data, error } = await Promise.race([client.rpc("pseudo_check", { candidate: pseudo }), timeout]);
    if (error instanceof Error && error.message === "timeout") return "offline";
    if (!error) return data === "available" || data === "taken" || data === "invalid" ? data : "offline";
    const legacy = await client.rpc("pseudo_available", { candidate: pseudo });
    if (legacy.error) return "offline";
    return legacy.data === true ? "available" : "taken";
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
    return data === "ok" || data === "taken" || data === "invalid" || data === "too_soon" ? data : "error";
  } catch (error) {
    return isNetworkError(error) ? "offline" : "error";
  }
}

export const PSEUDO_TAKEN_TEXT = "Ce pseudo est déjà pris. Essaie une variante (un chiffre, un tiret…).";
export const PSEUDO_REFUSED_TEXT = "Ce pseudo n'est pas autorisé. Choisis-en un autre.";

// Service de parrainage.
// - Connecté et en ligne : RPC Supabase `redeem_referral` (validation serveur, anti-triche).
// - Invité ou hors ligne : mock local qui reproduit les règles ; le code est ensuite revalidé
//   par le serveur dès qu'un compte est connecté (file d'attente de la synchro).
import type { SupabaseClient } from "@supabase/supabase-js";

import { checkRedeem, normalizeReferralCode, type RedeemError, REFEREE_BONUS_DAYS } from "../lib/referral";
import { isNetworkError } from "./supabase/errors";
import type { RedeemReferralResponse, RedeemStatus } from "./supabase/types";

export interface ReferralStats {
  /** Filleuls inscrits et validés par le serveur. */
  referrals: number;
}

export type RedeemResult =
  | {
      ok: true;
      code: string;
      bonusDays: number;
      /** Fin du Pro calculée par le serveur (ms), absente avec le mock. */
      proUntil?: number;
      /** Vrai si le résultat vient du serveur (absent : validation locale provisoire). */
      verified?: boolean;
    }
  | { ok: false; error: RedeemError };

export interface ReferralService {
  getStats(code: string): Promise<ReferralStats>;
  /**
   * Utilise un code de parrainage pour le compte courant. Le serveur vérifie :
   * code existant, pas son propre code, une seule fois par compte, dans les 7 jours, pas de parrainage croisé.
   */
  redeem(input: { code: string; ownCode: string; alreadyRedeemed: boolean }): Promise<RedeemResult>;
}

/** Statut serveur -> erreur de l'app (les 6 statuts de redeem_referral). */
export const REDEEM_STATUS_ERRORS: Record<Exclude<RedeemStatus, "ok">, RedeemError> = {
  code_invalide: "unknown_code",
  deja_utilise: "already_redeemed",
  propre_code: "own_code",
  trop_tard: "too_late",
  croise: "crossed",
  email_non_confirme: "unconfirmed",
};

/** Réponse JSON de redeem_referral -> résultat de l'app. Tout statut inconnu devient une erreur serveur. */
export function redeemResponseToResult(response: RedeemReferralResponse | null | undefined, typedCode: string): RedeemResult {
  const status = response?.status;
  if (status === "ok") {
    const proUntil = response?.pro_until ? Date.parse(response.pro_until) : NaN;
    return {
      ok: true,
      code: response?.code ?? normalizeReferralCode(typedCode),
      bonusDays: response?.bonus_days ?? REFEREE_BONUS_DAYS,
      proUntil: Number.isNaN(proUntil) ? undefined : proUntil,
      verified: true,
    };
  }
  if (status && status in REDEEM_STATUS_ERRORS) {
    return { ok: false, error: REDEEM_STATUS_ERRORS[status as Exclude<RedeemStatus, "ok">] };
  }
  return { ok: false, error: "server" };
}

/** Implémentation serveur : RPC redeem_referral (rôle authenticated). */
export function createServerReferralService(client: SupabaseClient, getUserId: () => string | null): ReferralService {
  return {
    async getStats() {
      const userId = getUserId();
      if (!userId) return { referrals: 0 };
      const { count, error } = await client
        .from("referrals")
        .select("id", { count: "exact", head: true })
        .eq("referrer_id", userId);
      if (error) throw error;
      return { referrals: count ?? 0 };
    },
    async redeem({ code }) {
      const normalized = normalizeReferralCode(code);
      try {
        const { data, error } = await client.rpc("redeem_referral", { code: normalized });
        if (error) return { ok: false, error: isNetworkError(error) ? "network" : "server" };
        return redeemResponseToResult(data as RedeemReferralResponse | null, normalized);
      } catch (error) {
        return { ok: false, error: isNetworkError(error) ? "network" : "server" };
      }
    },
  };
}

/** Mock en mémoire ; `knownCodes` simule la table des codes côté serveur. */
export function createMockReferralService(options: { knownCodes?: (code: string) => boolean } = {}): ReferralService & {
  simulateSignup: () => void;
} {
  let referrals = 0;
  const redeemedAccounts = new Set<string>();
  return {
    async getStats() {
      return { referrals };
    },
    async redeem({ code, ownCode, alreadyRedeemed }) {
      const normalized = normalizeReferralCode(code);
      const error = checkRedeem(normalized, ownCode, alreadyRedeemed || redeemedAccounts.has(ownCode));
      if (error) return { ok: false, error };
      if (options.knownCodes && !options.knownCodes(normalized)) return { ok: false, error: "unknown_code" };
      redeemedAccounts.add(ownCode);
      return { ok: true, code: normalized, bonusDays: REFEREE_BONUS_DAYS };
    },
    simulateSignup() {
      referrals += 1;
    },
  };
}

const mock = createMockReferralService();
/** Mode invité / hors ligne. Le service serveur est choisi par entitlementsStore quand un compte est connecté. */
export const mockReferralService: ReferralService = mock;

/** Outil de développement : simule l'inscription d'un filleul. */
export const __simulateReferralSignup = mock.simulateSignup;

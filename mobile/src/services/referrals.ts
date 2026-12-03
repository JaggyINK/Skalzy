// Service de parrainage. La validation se fera côté serveur (Supabase) : ce mock en
// reproduit les règles localement pour que l'app soit prête.
import { checkRedeem, normalizeReferralCode, type RedeemError, REFEREE_BONUS_DAYS } from "../lib/referral";

export interface ReferralStats {
  /** Filleuls inscrits et validés par le serveur. */
  referrals: number;
}

export type RedeemResult = { ok: true; code: string; bonusDays: number } | { ok: false; error: RedeemError };

export interface ReferralService {
  getStats(code: string): Promise<ReferralStats>;
  /**
   * Utilise un code de parrainage pour le compte courant. Le serveur vérifie :
   * code existant, pas son propre code, une seule fois par compte.
   */
  redeem(input: { code: string; ownCode: string; alreadyRedeemed: boolean }): Promise<RedeemResult>;
}

/** Mock en mémoire ; `existingCodes` simule la table des codes côté serveur. */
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

// TODO(Supabase) : remplacer par des appels serveur (Edge Function « redeem_referral »).
const mock = createMockReferralService();
export const referralService: ReferralService = mock;

/** Outil de développement : simule l'inscription d'un filleul. */
export const __simulateReferralSignup = mock.simulateSignup;

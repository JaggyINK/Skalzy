// Droits de l'utilisateur : abonnement Pro et jours Pro offerts par le parrainage.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { useNow } from "../hooks/useNow";
import { extendProUntil, generateReferralCode, newlyCreditedDays } from "../lib/referral";
import { type PlanId, purchases } from "../services/purchases";
import { type RedeemResult, referralService } from "../services/referrals";

interface EntitlementsData {
  proPurchased: boolean;
  plan: PlanId | null;
  referralCode: string;
  /** Filleuls déjà convertis en jours Pro. */
  creditedReferrals: number;
  /** Fin de la période Pro offerte (ms), ou null. */
  proUntil: number | null;
  /** Code de parrainage utilisé par ce compte (une seule fois). */
  redeemedCode: string | null;
  /** Code reçu par un lien skalzy.app/r/<code>, prérempli dans le champ. */
  pendingReferralCode: string | null;
}

interface EntitlementsActions {
  purchase: (planId: PlanId) => Promise<boolean>;
  restore: () => Promise<boolean>;
  syncReferrals: () => Promise<void>;
  redeemReferral: (code: string) => Promise<RedeemResult>;
  setPendingReferralCode: (code: string | null) => void;
  /** Développement uniquement. */
  resetPurchases: () => void;
}

export const useEntitlements = create<EntitlementsData & EntitlementsActions>()(
  persist(
    (set, get) => ({
      proPurchased: false,
      plan: null,
      referralCode: generateReferralCode(),
      creditedReferrals: 0,
      proUntil: null,
      redeemedCode: null,
      pendingReferralCode: null,

      purchase: async (planId) => {
        const result = await purchases.purchase(planId);
        if (result.ok) set({ proPurchased: result.customer.proActive, plan: result.customer.activePlan });
        return result.ok;
      },
      restore: async () => {
        const customer = await purchases.restore();
        set({ proPurchased: customer.proActive, plan: customer.activePlan });
        return customer.proActive;
      },
      syncReferrals: async () => {
        const { referralCode, creditedReferrals, proUntil } = get();
        const { referrals } = await referralService.getStats(referralCode);
        const days = newlyCreditedDays(referrals, creditedReferrals);
        if (days > 0) set({ creditedReferrals: referrals, proUntil: extendProUntil(proUntil, days, Date.now()) });
      },
      redeemReferral: async (code) => {
        const { referralCode, redeemedCode } = get();
        const result = await referralService.redeem({ code, ownCode: referralCode, alreadyRedeemed: redeemedCode !== null });
        if (result.ok) {
          set((state) => ({
            redeemedCode: result.code,
            pendingReferralCode: null,
            proUntil: extendProUntil(state.proUntil, result.bonusDays, Date.now()),
          }));
        }
        return result;
      },
      setPendingReferralCode: (pendingReferralCode) => set({ pendingReferralCode }),
      resetPurchases: () =>
        set({ proPurchased: false, plan: null, proUntil: null, creditedReferrals: 0, redeemedCode: null }),
    }),
    {
      name: "skalzy.entitlements.v1",
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ proPurchased, plan, referralCode, creditedReferrals, proUntil, redeemedCode, pendingReferralCode }) => ({
        proPurchased,
        plan,
        referralCode,
        creditedReferrals,
        proUntil,
        redeemedCode,
        pendingReferralCode,
      }),
    },
  ),
);

export function isProAt(state: Pick<EntitlementsData, "proPurchased" | "proUntil">, now: number): boolean {
  return state.proPurchased || (state.proUntil !== null && state.proUntil > now);
}

/** Pro actif (abonnement ou jours offerts), réévalué dans le temps. */
export function useIsPro(): boolean {
  const now = useNow(60_000);
  const proPurchased = useEntitlements((s) => s.proPurchased);
  const proUntil = useEntitlements((s) => s.proUntil);
  return isProAt({ proPurchased, proUntil }, now);
}

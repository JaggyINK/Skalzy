// Droits de l'utilisateur : abonnement Pro et jours Pro offerts par le parrainage.
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { useNow } from "../hooks/useNow";
import { isProAt, isTestProActive } from "../lib/pro";
import { TEST_TOOLS_ENABLED } from "../lib/testTools";
import { extendProUntil, generateReferralCode, newlyCreditedDays } from "../lib/referral";
import { type CustomerInfo, type PlanId, PURCHASE_MESSAGES, purchases } from "../services/purchases";
import { createServerReferralService, mockReferralService, type RedeemResult } from "../services/referrals";
import { supabase } from "../services/supabase/client";
import { useAccount } from "./accountStore";
import { safeJSONStorage } from "./safeStorage";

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
  /** Fin de l'essai gratuit Pro (RevenueCat), si l'abonnement est en essai. */
  trialEndsAt: number | null;
  /** Outils de test : Skalzy Pro simulé (pris en compte seulement si les outils sont disponibles). */
  testPro: boolean;
  /** Outils de test : tous les modules ouverts sans Pro (limite gratuite levée). */
  testModulesUnlocked: boolean;
}

export interface PurchaseOutcome {
  ok: boolean;
  cancelled?: boolean;
  pending?: boolean;
  /** Expo Go : achat simulé sans Pro (voir PURCHASE_MESSAGES.previewNoEntitlement). */
  preview?: boolean;
  /** Message à montrer (erreur, achat en attente). */
  message?: string;
}

export interface RestoreOutcome {
  active: boolean;
  message?: string;
}

interface EntitlementsActions {
  purchase: (planId: PlanId) => Promise<PurchaseOutcome>;
  restore: () => Promise<RestoreOutcome>;
  /** Droits renvoyés par RevenueCat (entitlement `skalzy_pro`) : remplacent l'état d'abonnement local. */
  applyCustomerInfo: (customer: CustomerInfo) => void;
  syncReferrals: () => Promise<void>;
  redeemReferral: (code: string) => Promise<RedeemResult>;
  setPendingReferralCode: (code: string | null) => void;
  /** Fin du Pro lue sur le serveur (compte connecté) : remplace la valeur locale. */
  applyServerProUntil: (proUntil: number | null) => void;
  /** Code validé ou refusé par le serveur après coup (saisi en invité ou hors ligne). */
  confirmRedeem: (code: string, result: RedeemResult) => void;
  /** Déconnexion / suppression du compte : on oublie les droits liés au compte. */
  clearAccountEntitlements: () => void;
  /** Développement uniquement. */
  resetPurchases: () => void;
  /** Outils de test uniquement. */
  setTestPro: (on: boolean) => void;
  setTestModulesUnlocked: (on: boolean) => void;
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
      trialEndsAt: null,
      testPro: false,
      testModulesUnlocked: false,

      purchase: async (planId) => {
        const { ok, cancelled, pending, preview, message, customer } = await purchases.purchase(planId);
        if (ok) get().applyCustomerInfo(customer);
        return { ok, cancelled, pending, preview, message };
      },
      restore: async () => {
        const { customer, message } = await purchases.restore();
        if (!customer) return { active: false, message: message ?? PURCHASE_MESSAGES.restoreGeneric };
        get().applyCustomerInfo(customer);
        return { active: customer.proActive };
      },
      applyCustomerInfo: (customer) =>
        set({ proPurchased: customer.proActive, plan: customer.activePlan, trialEndsAt: customer.trialEndsAt ?? null }),
      syncReferrals: async () => {
        const userId = useAccount.getState().userId;
        if (supabase && userId) {
          // Compte connecté : le serveur fait foi (jours Pro déjà crédités dans profiles.pro_until).
          try {
            const { referrals } = await createServerReferralService(supabase, () => userId).getStats("");
            set({ creditedReferrals: referrals });
            useAccount.getState().setReferralCount(referrals);
          } catch {
            // Hors ligne : on garde le dernier nombre connu.
          }
          return;
        }
        const { referralCode, creditedReferrals, proUntil } = get();
        const { referrals } = await mockReferralService.getStats(referralCode);
        const days = newlyCreditedDays(referrals, creditedReferrals);
        if (days > 0) set({ creditedReferrals: referrals, proUntil: extendProUntil(proUntil, days, Date.now()) });
      },
      redeemReferral: async (code) => {
        const { referralCode, redeemedCode } = get();
        const account = useAccount.getState();
        const ownCode = account.profile?.referralCode ?? referralCode;
        if (supabase && account.userId) {
          const userId = account.userId;
          const result = await createServerReferralService(supabase, () => userId).redeem({ code, ownCode, alreadyRedeemed: false });
          if (result.ok) {
            set((state) => ({
              redeemedCode: result.code,
              pendingReferralCode: null,
              proUntil: result.proUntil ?? extendProUntil(state.proUntil, result.bonusDays, Date.now()),
            }));
            account.enqueue({ type: "sync" });
          }
          // Hors ligne : validation locale provisoire, revalidée par le serveur au retour du réseau.
          if (result.ok || result.error !== "network") return result;
        }
        const result = await mockReferralService.redeem({ code, ownCode, alreadyRedeemed: redeemedCode !== null });
        if (result.ok) {
          // Pas de Pro avant la validation du serveur (sinon n'importe quel code, hors ligne ou sans compte,
          // donnait 3 jours de Pro, à répéter). Les jours arrivent avec la réponse du serveur (confirmRedeem).
          set({ redeemedCode: result.code, pendingReferralCode: null });
          // Invité : attend la création du compte. Connecté hors ligne : attend le réseau.
          account.enqueue({ type: "redeem", code: result.code });
        }
        return result;
      },
      setPendingReferralCode: (pendingReferralCode) => set({ pendingReferralCode }),
      applyServerProUntil: (proUntil) => set({ proUntil }),
      confirmRedeem: (code, result) =>
        set((state) => {
          if (result.ok) {
            return { redeemedCode: result.code, proUntil: result.proUntil ?? state.proUntil };
          }
          // Refus définitif : on retire le code provisoire (les jours Pro viennent du serveur).
          return state.redeemedCode === code ? { redeemedCode: null } : {};
        }),
      // L'abonnement suit le compte RevenueCat : l'appareil repart sans Pro, RevenueCat le rend s'il appartient
      // au compte Apple (identité anonyme, ou « Restaurer mes achats »).
      clearAccountEntitlements: () =>
        set({ proUntil: null, creditedReferrals: 0, redeemedCode: null, proPurchased: false, plan: null, trialEndsAt: null }),
      resetPurchases: () =>
        set({ proPurchased: false, plan: null, proUntil: null, creditedReferrals: 0, redeemedCode: null, trialEndsAt: null, testPro: false }),
      setTestPro: (testPro) => set({ testPro }),
      setTestModulesUnlocked: (testModulesUnlocked) => set({ testModulesUnlocked }),
    }),
    {
      name: "skalzy.entitlements.v1",
      version: 1,
      storage: safeJSONStorage(),
      partialize: ({
        proPurchased,
        plan,
        referralCode,
        creditedReferrals,
        proUntil,
        redeemedCode,
        pendingReferralCode,
        trialEndsAt,
        testPro,
        testModulesUnlocked,
      }) => ({
        proPurchased,
        plan,
        referralCode,
        creditedReferrals,
        proUntil,
        redeemedCode,
        pendingReferralCode,
        trialEndsAt,
        testPro,
        testModulesUnlocked,
      }),
    },
  ),
);

export { isProAt };

/** Pro actif (abonnement, jours offerts ou Pro des Outils de test), réévalué dans le temps. */
export function useIsPro(): boolean {
  const now = useNow(60_000);
  const proPurchased = useEntitlements((s) => s.proPurchased);
  const proUntil = useEntitlements((s) => s.proUntil);
  const testPro = useEntitlements((s) => s.testPro);
  return isProAt({ proPurchased, proUntil, testPro }, now);
}

/** « Pro (test) » actif (Outils de test disponibles et Pro simulé activé). */
export function useIsTestPro(): boolean {
  return useEntitlements((s) => isTestProActive(s));
}

/** Limite gratuite levée par les Outils de test (seulement quand ils sont disponibles). */
export function areModulesUnlockedForTests(state: { testModulesUnlocked: boolean }, testToolsEnabled = TEST_TOOLS_ENABLED): boolean {
  return testToolsEnabled && state.testModulesUnlocked;
}

export function useTestModulesUnlocked(): boolean {
  return useEntitlements((s) => areModulesUnlockedForTests(s));
}

/**
 * Code de parrainage à partager : celui du profil serveur si connecté (null tant qu'il n'est pas encore lu),
 * sinon le code local.
 */
export function useMyReferralCode(): string | null {
  const signedIn = useAccount((s) => s.userId !== null);
  const serverCode = useAccount((s) => s.profile?.referralCode ?? null);
  const localCode = useEntitlements((s) => s.referralCode);
  return signedIn ? serverCode : localCode;
}

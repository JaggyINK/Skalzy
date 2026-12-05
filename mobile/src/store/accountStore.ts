// Compte Skalzy : session, profil serveur (cache hors ligne), état de la synchro et file d'attente.
//
// La session elle-même (jetons) est gérée par supabase-js dans un stockage chiffré
// (services/supabase/secureStorage.ts). Ici on ne garde que ce qui sert à l'affichage hors ligne.
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { isSupabaseConfigured } from "../services/supabase/config";
import type { SyncStatus } from "../services/sync/engine";
import type { SyncBase } from "../services/sync/merge";
import type { MotivationBase } from "../services/sync/motivation";
import { enqueue, type QueueOp } from "../services/sync/queue";
import { safeJSONStorage } from "./safeStorage";

export interface AccountProfile {
  pseudo: string | null;
  referralCode: string;
  /** Lus sur le serveur, jamais écrits par l'app. */
  proUntil: number | null;
  energyUntil: number | null;
  referredBy: string | null;
  createdAt: number | null;
  /** Dernier changement de pseudo (le premier choix ne compte pas) : prochain changement 90 jours après. */
  pseudoChangedAt?: number | null;
}

export type { SyncStatus };

interface AccountData {
  userId: string | null;
  email: string | null;
  /** "apple" ou "email". */
  provider: string | null;
  profile: AccountProfile | null;
  referralCount: number;
  lastSyncAt: number | null;
  /** Dernier état commun avec le serveur (voir sync/merge.ts). */
  base: SyncBase | null;
  /** Gels et tenue vus par le serveur à la dernière synchro (migration 0002). */
  motivationBase: MotivationBase | null;
  queue: QueueOp[];
  /** Invitation « Sauvegarde ta progression » après la 1re leçon : déjà montrée. */
  invitePromptSeen: boolean;
  /**
   * Invité devenu compte : l'id anonyme RevenueCat (qui porte les achats faits sans compte) n'est pas encore
   * relié au compte, ou les achats pas encore livrés. Retenté au démarrage et au retour au premier plan.
   */
  guestLinkPending: boolean;
  /** Bannière de l'accueil masquée (ms). */
  bannerDismissedAt: number | null;
  /** Message à montrer une fois (ex. code de parrainage refusé par le serveur après coup). */
  notice: string | null;
}

interface AccountTransient {
  /** La session a été relue au démarrage (sinon on ne sait pas encore si on est connecté). */
  sessionChecked: boolean;
  syncStatus: SyncStatus;
}

interface AccountActions {
  setSignedIn: (user: { id: string; email: string | null; provider: string | null }) => void;
  /** Efface tout ce qui concerne le compte (déconnexion, suppression). */
  clearAccount: () => void;
  setProfile: (profile: AccountProfile) => void;
  /** `changedAt` : renseigné quand un pseudo existant est remplacé (début des 90 jours). */
  setPseudoLocally: (pseudo: string | null, changedAt?: number) => void;
  setReferralCount: (count: number) => void;
  setBase: (base: SyncBase | null) => void;
  setMotivationBase: (base: MotivationBase | null) => void;
  enqueue: (op: QueueOp) => void;
  setQueue: (queue: QueueOp[]) => void;
  setSyncStatus: (status: SyncStatus) => void;
  markSynced: (at: number) => void;
  setSessionChecked: () => void;
  markInvitePromptSeen: () => void;
  dismissBanner: (at: number) => void;
  setNotice: (notice: string | null) => void;
  setGuestLinkPending: (pending: boolean) => void;
}

const initialAccount = {
  userId: null,
  email: null,
  provider: null,
  profile: null,
  referralCount: 0,
  lastSyncAt: null,
  base: null,
  motivationBase: null,
  queue: [],
} satisfies Partial<AccountData>;

export const useAccount = create<AccountData & AccountTransient & AccountActions>()(
  persist(
    (set) => ({
      ...initialAccount,
      invitePromptSeen: false,
      guestLinkPending: false,
      bannerDismissedAt: null,
      notice: null,
      sessionChecked: !isSupabaseConfigured,
      syncStatus: "idle",

      setSignedIn: ({ id, email, provider }) =>
        set((state) =>
          state.userId === id
            ? { email, provider: provider ?? state.provider }
            : // Autre compte : la base et la file de l'ancien ne s'appliquent pas.
              // Code de parrainage saisi en invité : appliqué au compte créé ; jamais celui d'un autre compte.
              { ...initialAccount, userId: id, email, provider, queue: state.userId === null ? state.queue.filter((op) => op.type === "redeem") : [] },
        ),
      clearAccount: () => set({ ...initialAccount, syncStatus: "idle", notice: null }),
      setProfile: (profile) => set({ profile }),
      setPseudoLocally: (pseudo, changedAt) =>
        set((state) =>
          state.profile
            ? { profile: { ...state.profile, pseudo, ...(changedAt !== undefined ? { pseudoChangedAt: changedAt } : {}) } }
            : {},
        ),
      setReferralCount: (referralCount) => set({ referralCount }),
      setBase: (base) => set({ base }),
      setMotivationBase: (motivationBase) => set({ motivationBase }),
      enqueue: (op) => set((state) => ({ queue: enqueue(state.queue, op) })),
      setQueue: (queue) => set({ queue }),
      setSyncStatus: (syncStatus) => set({ syncStatus }),
      markSynced: (lastSyncAt) => set({ lastSyncAt, syncStatus: "idle" }),
      setSessionChecked: () => set({ sessionChecked: true }),
      markInvitePromptSeen: () => set({ invitePromptSeen: true }),
      dismissBanner: (bannerDismissedAt) => set({ bannerDismissedAt }),
      setNotice: (notice) => set({ notice }),
      setGuestLinkPending: (guestLinkPending) => set({ guestLinkPending }),
    }),
    {
      name: "skalzy.account.v1",
      version: 1,
      storage: safeJSONStorage(),
      partialize: ({
        userId,
        email,
        provider,
        profile,
        referralCount,
        lastSyncAt,
        base,
        motivationBase,
        queue,
        invitePromptSeen,
        guestLinkPending,
        bannerDismissedAt,
        notice,
      }) => ({
        guestLinkPending,
        userId,
        email,
        provider,
        profile,
        referralCount,
        lastSyncAt,
        base,
        motivationBase,
        queue,
        invitePromptSeen,
        bannerDismissedAt,
        notice,
      }),
    },
  ),
);

/** Connecté (d'après le dernier état connu, y compris hors ligne). */
export const useIsSignedIn = () => useAccount((s) => s.userId !== null);

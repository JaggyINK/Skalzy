// « Nouveau départ » : efface TOUT ce que l'app garde sur l'appareil, comme une première installation.
//
// Utilisé par les Outils de test ET par « Réinitialiser la progression » (Profil) : un seul code.
//
// Inventaire de ce qui est effacé :
// - stores persistés (AsyncStorage) listés dans PERSISTED_STORES (settingsStore.ts) : réglages, thème, onboarding,
//   progression, gemmes, quêtes, trophées, vies, droits (Pro simulé, parrainage), compte et cache de synchro
//   (file, base), notifications (réglages, historique), alertes, ligues / amis, consentements ;
// - toute autre clé AsyncStorage « skalzy.* » (dont la session Supabase chiffrée « skalzy.secure.* ») ;
// - la clé de chiffrement de la session dans le trousseau iOS (SecureStore) ;
// - la session Supabase (déconnexion locale) ;
// - les notifications programmées et affichées ;
// - l'état en mémoire (célébrations en attente).
import AsyncStorage from "@react-native-async-storage/async-storage";

import { MAX_HEARTS } from "../../lib/gamification";
import { generateReferralCode } from "../../lib/referral";
import { useAccount } from "../../store/accountStore";
import { useAlerts } from "../../store/alertsStore";
import { useCelebrations } from "../../store/celebrationsStore";
import { useEntitlements } from "../../store/entitlementsStore";
import { useProgress } from "../../store/progressStore";
import { PERSISTED_STORES } from "../../store/settingsStore";
import { clearAllNotifications } from "../notifications/native";
import { removeStoredSession, supabase } from "../supabase/client";
import { GENERIC_MESSAGE, isNetworkError, OFFLINE_MESSAGE } from "../supabase/errors";
import { forgetSessionKey } from "../supabase/secureStorage";
import { resetRemoteProgress } from "../sync/remote";

/** Toutes les clés de l'app dans AsyncStorage commencent par ce préfixe. */
export const STORAGE_PREFIX = "skalzy.";

export interface FreshStartOptions {
  /**
   * Compte connecté : efface aussi la progression enregistrée sur le serveur (sinon une reconnexion la ramènerait).
   * « Réinitialiser la progression » le demande ; « Nouveau départ » (Outils de test) laisse le compte intact.
   */
  resetRemote?: boolean;
}

export type FreshStartOutcome = { ok: true; signedOut: boolean } | { ok: false; message: string };

export interface FreshStartDeps {
  resetRemote: (userId: string) => Promise<void>;
  signOut: () => Promise<void>;
  storage: Pick<typeof AsyncStorage, "getAllKeys" | "multiRemove">;
  forgetSessionKey: () => Promise<void>;
  clearNotifications: () => Promise<void>;
}

const defaultDeps: FreshStartDeps = {
  resetRemote: async (userId) => {
    if (supabase) await resetRemoteProgress(supabase, userId);
  },
  signOut: async () => {
    // Déconnexion locale (sans réseau si besoin) ; la session enregistrée est effacée dans tous les cas.
    if (supabase) await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    await removeStoredSession();
  },
  storage: AsyncStorage,
  forgetSessionKey,
  clearNotifications: clearAllNotifications,
};

type ResettableStore = { getInitialState: () => object; setState: (state: object, replace: true) => void };

/** Remet chaque store persisté dans son état de première installation (en mémoire et sur le disque). */
export function resetAllStores(now: number = Date.now()): void {
  for (const store of PERSISTED_STORES as readonly unknown[] as readonly ResettableStore[]) {
    store.setState(store.getInitialState(), true);
  }
  // Valeurs calculées au chargement du module : recalculées comme au tout premier lancement.
  useProgress.setState({ hearts: { count: MAX_HEARTS, updatedAt: now } });
  useEntitlements.setState({ referralCode: generateReferralCode() });
  // Déconnecté explicitement : rien à attendre de la session.
  useAccount.setState({ sessionChecked: true, syncStatus: "idle" });
  useCelebrations.setState({ batches: [] });
  // Les abonnés aux stores (centre d'alertes) ont pu réagir aux remises à zéro ci-dessus : journal vidé en dernier.
  useAlerts.setState(useAlerts.getInitialState(), true);
}

/** Chaque étape est tentée même si une autre échoue (module natif indisponible, etc.). */
async function attempt(step: () => Promise<unknown>): Promise<void> {
  try {
    await step();
  } catch {
    // Étape suivante.
  }
}

/**
 * Efface tout. La navigation vers l'écran de bienvenue est faite par l'appelant (voir features/testTools/restart.ts).
 * Seul échec possible : la progression serveur n'a pas pu être effacée (rien n'est effacé dans ce cas).
 */
export async function startFresh(options: FreshStartOptions = {}, deps: FreshStartDeps = defaultDeps): Promise<FreshStartOutcome> {
  const userId = useAccount.getState().userId;

  if (options.resetRemote && userId) {
    try {
      await deps.resetRemote(userId);
    } catch (error) {
      return { ok: false, message: isNetworkError(error) ? OFFLINE_MESSAGE : GENERIC_MESSAGE };
    }
  }

  await attempt(deps.signOut);
  resetAllStores();
  await attempt(async () => {
    const keys = await deps.storage.getAllKeys();
    const ours = keys.filter((key) => key.startsWith(STORAGE_PREFIX));
    if (ours.length > 0) await deps.storage.multiRemove(ours);
  });
  await attempt(deps.forgetSessionKey);
  await attempt(deps.clearNotifications);
  return { ok: true, signedOut: userId !== null };
}

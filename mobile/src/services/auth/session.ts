// Cycle de vie de la session : démarrage, événements Supabase, liens reçus, déconnexion, suppression.
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Linking from "expo-linking";

import { useAccount } from "../../store/accountStore";
import { useAlerts } from "../../store/alertsStore";
import { useEntitlements } from "../../store/entitlementsStore";
import { useProgress } from "../../store/progressStore";
import { useSettings } from "../../store/settingsStore";
import { useSocial } from "../../store/socialStore";
import { removeStoredSession, supabase } from "../supabase/client";
import { isNetworkError } from "../supabase/errors";
import { startSyncTriggers, syncEngine } from "../sync";
import { handleAuthUrl, markRecoveryPending } from "./authService";
import { type AppleCodeResult, type DeletionDeps, type DeletionOutcome, runAccountDeletion, toInvokeResult } from "./deletion";
import { MAX_HEARTS } from "../../lib/gamification";
import { usePuffy } from "../../store/puffyStore";

/**
 * Efface les données locales du compte. La progression est remise à zéro : elle est sur le serveur
 * et ne doit pas être fusionnée dans un autre compte (ni comptée deux fois si on se reconnecte).
 */
export function clearLocalAccountData({ resetOnboarding }: { resetOnboarding: boolean }) {
  useAccount.getState().clearAccount();
  useEntitlements.getState().clearAccountEntitlements();
  useProgress.getState().reset();
  // Les gemmes du compte restent sur le serveur : l'appareil repart en mode invité, à zéro.
  useProgress.getState().applyWallet({ gemsMode: "local", gems: 0 });
  // Vies achetées et vies illimitées appartiennent au compte (serveur) : l'appareil repart à 5, sans illimité.
  useProgress.setState({ hearts: { count: MAX_HEARTS, updatedAt: Date.now() }, energyUntil: null });
  useSocial.getState().clear();
  // Pseudo et alertes (demandes d'ami, résultats de ligue) du compte précédent : jamais montrés au suivant.
  useSettings.getState().setPseudo(null);
  useAlerts.getState().clear();
  // Compagnon Puffy : aquarium, vitrine et soins du compte précédent ne passent jamais au suivant
  // (sinon ses trophées « soins » seraient réclamés par le nouveau compte).
  usePuffy.setState(usePuffy.getInitialState(), true);
  usePuffy.getState().ensureStarted();
  if (resetOnboarding) useSettings.getState().resetOnboarding();
}

function onSignedIn(session: Session) {
  const account = useAccount.getState();
  const user = session.user;
  // Session d'un autre compte que celui en cache : la progression locale ne lui appartient pas.
  if (account.userId && account.userId !== user.id) clearLocalAccountData({ resetOnboarding: false });
  const provider = typeof user.app_metadata?.provider === "string" ? user.app_metadata.provider : null;
  useAccount.getState().setSignedIn({ id: user.id, email: user.email ?? null, provider });
  // 1re synchro : fusionne la progression invitée dans le compte, ou récupère celle du serveur.
  syncEngine.request();
}

async function onAuthEvent(event: AuthChangeEvent, session: Session | null) {
  if (event === "PASSWORD_RECOVERY") {
    // L'écran « nouveau mot de passe » est ouvert par la route auth/callback (redirectType du code).
    markRecoveryPending();
    if (session) onSignedIn(session);
    return;
  }
  if (session) {
    if (event === "INITIAL_SESSION" || event === "SIGNED_IN" || event === "USER_UPDATED") onSignedIn(session);
    return;
  }
  if (event === "SIGNED_OUT") {
    if (useAccount.getState().userId) clearLocalAccountData({ resetOnboarding: false });
    return;
  }
  if (event === "INITIAL_SESSION" && useAccount.getState().userId && supabase) {
    // Pas de session au démarrage alors qu'un compte était connecté : hors ligne, on attend ;
    // sinon la session a expiré ou été révoquée.
    const { data, error } = await supabase.auth.getSession();
    if (!data.session && !isNetworkError(error)) clearLocalAccountData({ resetOnboarding: false });
  }
}

/** À appeler une fois les stores réhydratés. Renvoie la fonction de nettoyage. */
export function startAuthSession(): () => void {
  const account = useAccount.getState();
  if (!supabase) {
    account.setSessionChecked();
    return () => {};
  }
  const client = supabase;
  const stopTriggers = startSyncTriggers();

  // Supabase recommande de ne pas appeler le client dans le rappel lui-même : on diffère.
  const { data } = client.auth.onAuthStateChange((event, session) => {
    setTimeout(() => {
      void onAuthEvent(event, session).finally(() => useAccount.getState().setSessionChecked());
    }, 0);
  });

  const onUrl = (url: string | null) => {
    if (!url) return;
    void handleAuthUrl(url).then((outcome) => {
      if (outcome && !outcome.ok) useAccount.getState().setNotice(outcome.message);
    });
  };
  void Linking.getInitialURL().then(onUrl);
  const linkSub = Linking.addEventListener("url", ({ url }) => onUrl(url));

  return () => {
    data.subscription.unsubscribe();
    linkSub.remove();
    stopTriggers();
  };
}

const withTimeout = <T,>(promise: Promise<T>, ms: number) =>
  Promise.race([promise, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);

/** Des changements attendent encore d'être envoyés (hors ligne). */
export const hasUnsyncedChanges = () => useAccount.getState().queue.some((op) => op.type !== "sync") || useAccount.getState().syncStatus === "offline";

/** Déconnexion : dernière synchro (5 s max), fermeture de la session, nettoyage local. */
export async function signOut(): Promise<void> {
  await withTimeout(syncEngine.flush(), 5_000);
  if (supabase) {
    const { error } = await supabase.auth.signOut({ scope: "local" }).catch((e: unknown) => ({ error: e }));
    if (error) await removeStoredSession(); // hors ligne : on efface quand même la session de l'appareil
  }
  clearLocalAccountData({ resetOnboarding: false });
}

async function requestAppleCode(): Promise<AppleCodeResult> {
  try {
    const credential = await AppleAuthentication.signInAsync({ requestedScopes: [] });
    return credential.authorizationCode ? { kind: "code", code: credential.authorizationCode } : { kind: "unavailable" };
  } catch (error) {
    return (error as { code?: string }).code === "ERR_REQUEST_CANCELED" ? { kind: "cancelled" } : { kind: "unavailable" };
  }
}

/**
 * Suppression définitive du compte (obligatoire App Store) puis nettoyage local.
 * Compte Apple : nouvelle feuille Apple pour révoquer le lien (voir deletion.ts).
 */
export async function deleteAccount(options: {
  confirmWithoutRevoke: DeletionDeps["confirmWithoutRevoke"];
}): Promise<DeletionOutcome> {
  if (!supabase) return { ok: false, reason: "server" };
  const client = supabase;
  const outcome = await runAccountDeletion({
    provider: useAccount.getState().provider,
    requestAppleCode,
    invokeFunction: async (body) => {
      try {
        return await toInvokeResult(await client.functions.invoke("delete-account", { body }));
      } catch {
        return { kind: "network" };
      }
    },
    rpcDelete: async () => {
      try {
        const { error } = await client.rpc("delete_my_account");
        return error ? { ok: false, network: isNetworkError(error) } : { ok: true };
      } catch (error) {
        return { ok: false, network: isNetworkError(error) };
      }
    },
    confirmWithoutRevoke: options.confirmWithoutRevoke,
  });
  if (!outcome.ok) return outcome;
  // L'utilisateur n'existe plus : la déconnexion serveur peut échouer, on efface la session locale.
  await client.auth.signOut({ scope: "local" }).catch(() => undefined);
  await removeStoredSession();
  clearLocalAccountData({ resetOnboarding: true });
  useAccount.setState({ invitePromptSeen: false, bannerDismissedAt: null });
  return outcome;
}

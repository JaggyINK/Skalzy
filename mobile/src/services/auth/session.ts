// Cycle de vie de la session : démarrage, événements Supabase, liens reçus, déconnexion, suppression.
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { router } from "expo-router";
import * as Linking from "expo-linking";

import { useAccount } from "../../store/accountStore";
import { useEntitlements } from "../../store/entitlementsStore";
import { useProgress } from "../../store/progressStore";
import { useSettings } from "../../store/settingsStore";
import { removeStoredSession, supabase } from "../supabase/client";
import { GENERIC_MESSAGE, isNetworkError, OFFLINE_MESSAGE } from "../supabase/errors";
import { startSyncTriggers, syncEngine } from "../sync";
import { handleAuthUrl } from "./authService";

/**
 * Efface les données locales du compte. La progression est remise à zéro : elle est sur le serveur
 * et ne doit pas être fusionnée dans un autre compte (ni comptée deux fois si on se reconnecte).
 */
export function clearLocalAccountData({ resetOnboarding }: { resetOnboarding: boolean }) {
  useAccount.getState().clearAccount();
  useEntitlements.getState().clearAccountEntitlements();
  useProgress.getState().reset();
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
    if (session) onSignedIn(session);
    router.push("/account/new-password");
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

/** Suppression définitive du compte (obligatoire App Store) puis retour à l'onboarding. */
export async function deleteAccount(): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!supabase) return { ok: false, message: GENERIC_MESSAGE };
  try {
    const { error } = await supabase.rpc("delete_my_account");
    if (error) return { ok: false, message: isNetworkError(error) ? OFFLINE_MESSAGE : GENERIC_MESSAGE };
  } catch (error) {
    return { ok: false, message: isNetworkError(error) ? OFFLINE_MESSAGE : GENERIC_MESSAGE };
  }
  // L'utilisateur n'existe plus : la déconnexion serveur peut échouer, on efface la session locale.
  await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
  await removeStoredSession();
  clearLocalAccountData({ resetOnboarding: true });
  useAccount.setState({ invitePromptSeen: false, bannerDismissedAt: null });
  return { ok: true };
}

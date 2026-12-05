// Connexion : Sign in with Apple (natif), email + mot de passe, lien magique, mot de passe oublié.
// Chaque fonction renvoie un résultat affichable, jamais d'exception.
import * as AppleAuthentication from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import * as Linking from "expo-linking";

import { supabase } from "../supabase/client";
import { authErrorMessage, GENERIC_MESSAGE, isNetworkError } from "../supabase/errors";
import { type AuthRedirect, parseAuthRedirect } from "./redirect";
import { normalizeEmail, normalizePseudo } from "./validation";

export type AuthOutcome =
  | { ok: true; needsConfirmation?: boolean; recovery?: boolean }
  | { ok: false; message: string; cancelled?: boolean };

export const NOT_CONFIGURED_MESSAGE =
  "Les comptes arrivent très bientôt. En attendant, ta progression reste sauvegardée sur ce téléphone.";

/** Adresse de retour des emails : skalzy://auth/callback (exp://…/--/auth/callback dans Expo Go). */
export const authRedirectUrl = () => Linking.createURL("auth/callback");

const fail = (error: unknown): AuthOutcome => ({ ok: false, message: authErrorMessage(error) });
const notConfigured: AuthOutcome = { ok: false, message: NOT_CONFIGURED_MESSAGE };

// ---------------------------------------------------------------------------
// Sign in with Apple
// ---------------------------------------------------------------------------

export async function isAppleSignInAvailable(): Promise<boolean> {
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

/**
 * Feuille native Apple puis échange du jeton avec Supabase.
 * Le nonce : Apple reçoit son empreinte SHA-256, Supabase la valeur brute (protection contre le rejeu).
 */
export async function signInWithApple(): Promise<AuthOutcome> {
  if (!supabase) return notConfigured;
  const rawNonce = `${Crypto.randomUUID()}${Crypto.randomUUID()}`;
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashedNonce,
    });
  } catch (error) {
    if ((error as { code?: string }).code === "ERR_REQUEST_CANCELED") return { ok: false, message: "", cancelled: true };
    return { ok: false, message: "La connexion avec Apple n'a pas abouti. Réessaie." };
  }
  if (!credential.identityToken) return { ok: false, message: "Apple n'a pas renvoyé d'identifiant. Réessaie." };

  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: "apple",
    token: credential.identityToken,
    nonce: rawNonce,
  });
  if (error) return fail(error);

  // Le pseudo (unique) n'est plus pris du prénom Apple : celui choisi à l'accueil est donné au compte
  // par features/account/usePseudoClaim, sinon l'app en demande un.
  return data.user ? { ok: true } : { ok: false, message: "La connexion avec Apple n'a pas abouti. Réessaie." };
}

// ---------------------------------------------------------------------------
// Email + mot de passe
// ---------------------------------------------------------------------------

export async function signUpWithEmail(input: { email: string; password: string; pseudo?: string }): Promise<AuthOutcome> {
  if (!supabase) return notConfigured;
  const pseudo = input.pseudo ? normalizePseudo(input.pseudo) : "";
  try {
    const { data, error } = await supabase.auth.signUp({
      email: normalizeEmail(input.email),
      password: input.password,
      options: { emailRedirectTo: authRedirectUrl(), data: pseudo ? { pseudo } : undefined },
    });
    if (error) return fail(error);
    // Email déjà inscrit (avec confirmation activée) : Supabase renvoie un utilisateur sans identité.
    if (data.user && data.user.identities?.length === 0) return fail({ code: "user_already_exists" });
    return { ok: true, needsConfirmation: !data.session };
  } catch (error) {
    return fail(error);
  }
}

export async function signInWithEmail(input: { email: string; password: string }): Promise<AuthOutcome> {
  if (!supabase) return notConfigured;
  try {
    const { error } = await supabase.auth.signInWithPassword({ email: normalizeEmail(input.email), password: input.password });
    return error ? fail(error) : { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/** Lien magique : connexion (ou inscription) sans mot de passe. */
export async function sendMagicLink(email: string): Promise<AuthOutcome> {
  if (!supabase) return notConfigured;
  try {
    const { error } = await supabase.auth.signInWithOtp({
      email: normalizeEmail(email),
      // Connexion seulement : l'inscription passe par l'écran dédié (pseudo, CGU). Évite aussi qu'un
      // script crée des comptes et épuise le quota d'emails avec la seule clé publique.
      options: { emailRedirectTo: authRedirectUrl(), shouldCreateUser: false },
    });
    return error ? fail(error) : { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function sendPasswordReset(email: string): Promise<AuthOutcome> {
  if (!supabase) return notConfigured;
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(normalizeEmail(email), { redirectTo: authRedirectUrl() });
    return error ? fail(error) : { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/**
 * Lien « mot de passe oublié » ouvert sur cet appareil (événement PASSWORD_RECOVERY) : seul cas où l'écran
 * « nouveau mot de passe » s'affiche. Sans lui, un lien skalzy://account/new-password permettrait d'ajouter
 * un mot de passe à un compte Apple ou lien magique sur un iPhone laissé déverrouillé.
 */
let recoveryPendingUntil = 0;
const RECOVERY_WINDOW_MS = 15 * 60 * 1000;
export const markRecoveryPending = (now = Date.now()) => {
  recoveryPendingUntil = now + RECOVERY_WINDOW_MS;
};
export const isRecoveryPending = (now = Date.now()) => now < recoveryPendingUntil;

export async function updatePassword(password: string): Promise<AuthOutcome> {
  if (!supabase) return notConfigured;
  if (!isRecoveryPending()) return { ok: false, message: "Ce lien a expiré. Redemande un lien « mot de passe oublié »." };
  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (!error) recoveryPendingUntil = 0;
    return error ? fail(error) : { ok: true };
  } catch (error) {
    return fail(error);
  }
}

// ---------------------------------------------------------------------------
// Retour par lien (skalzy://auth/callback)
// ---------------------------------------------------------------------------

/** Un même lien arrive par deux chemins (écouteur global + route /auth/callback) : traité une seule fois. */
const handledUrls = new Map<string, Promise<AuthOutcome>>();

/** Ouvre la session à partir d'un lien reçu par email. null si l'URL n'est pas un lien d'authentification. */
export async function handleAuthUrl(url: string): Promise<AuthOutcome | null> {
  const redirect = parseAuthRedirect(url);
  if (!redirect) return null;
  if (!supabase) return notConfigured;
  let pending = handledUrls.get(url);
  if (!pending) {
    pending = openSessionFromRedirect(redirect);
    handledUrls.set(url, pending);
    // Échec (hors ligne…) : le même lien pourra être retenté ; réussite : gardé le temps du double appel.
    void pending.then((outcome) => {
      if (!outcome.ok) handledUrls.delete(url);
      else setTimeout(() => handledUrls.delete(url), 60_000);
    });
  }
  return pending;
}

async function openSessionFromRedirect(redirect: AuthRedirect): Promise<AuthOutcome> {
  if (!supabase) return notConfigured;
  try {
    switch (redirect.kind) {
      case "error":
        return fail({ code: redirect.code ?? undefined, message: redirect.description ?? GENERIC_MESSAGE });
      case "code": {
        // redirectType vient du code_verifier gardé sur l'appareil (« recovery » si la demande était un mot de passe oublié).
        const { data, error } = await supabase.auth.exchangeCodeForSession(redirect.code);
        // Hors ligne : le vérificateur PKCE est effacé par auth-js, ce lien ne resservira pas.
        if (error && isNetworkError(error)) return { ok: false, message: "Pas de connexion. Une fois connecté, redemande un lien depuis l'app." };
        if (error) return fail(error);
        // Présent à l'exécution (auth-js ≥ 2.6x) mais absent du type public.
        const recovery = (data as { redirectType?: string | null }).redirectType === "recovery";
        if (recovery) markRecoveryPending();
        return { ok: true, recovery };
      }
    }
  } catch (error) {
    return fail(error);
  }
}

// Erreurs Supabase -> messages en français, au ton de l'app.

interface ErrorLike {
  name?: string;
  message?: string;
  code?: string;
  status?: number;
}

const asErrorLike = (error: unknown): ErrorLike =>
  typeof error === "object" && error !== null ? (error as ErrorLike) : { message: String(error) };

/** Vrai quand la requête n'a pas pu partir (hors ligne, serveur injoignable, délai dépassé). */
export function isNetworkError(error: unknown): boolean {
  if (!error) return false;
  const e = asErrorLike(error);
  if (e.name === "AuthRetryableFetchError") return true;
  const message = (e.message ?? "").toLowerCase();
  return (
    message.includes("network request failed") ||
    message.includes("failed to fetch") ||
    message.includes("network error") ||
    message.includes("the internet connection appears to be offline") ||
    message.includes("timed out") ||
    message.includes("aborted")
  );
}

export const OFFLINE_MESSAGE = "Pas de connexion. Vérifie ton réseau et réessaie.";
export const GENERIC_MESSAGE = "Oups, Puffy s'est emmêlé les nageoires. Réessaie dans un instant.";

const AUTH_MESSAGES: Record<string, string> = {
  invalid_credentials: "Email ou mot de passe incorrect.",
  email_not_confirmed: "Confirme d'abord ton email : clique sur le lien qu'on t'a envoyé",
  user_already_exists: "Un compte existe déjà avec cet email. Connecte-toi plutôt !",
  email_exists: "Un compte existe déjà avec cet email. Connecte-toi plutôt !",
  weak_password: "Mot de passe trop faible : 8 caractères minimum, avec au moins une lettre et un chiffre.",
  same_password: "Ce mot de passe est le même que l'ancien. Choisis-en un nouveau.",
  email_address_invalid: "Cette adresse email n'est pas valide.",
  over_email_send_rate_limit: "Trop d'emails envoyés. Attends quelques minutes avant de réessayer.",
  over_request_rate_limit: "Trop de tentatives. Souffle un coup et réessaie dans une minute.",
  otp_expired: "Ce lien a expiré. Demande-en un nouveau.",
  // Lien ouvert sur un autre appareil que celui qui l'a demandé (PKCE), ou lien d'un format refusé.
  pkce_code_verifier_not_found: "Ouvre ce lien sur l'iPhone où tu l'as demandé, ou redemande-en un depuis l'app.",
  bad_code_verifier: "Ouvre ce lien sur l'iPhone où tu l'as demandé, ou redemande-en un depuis l'app.",
  lien_refuse: "Ce lien n'est pas valable. Redemande un lien depuis l'app.",
  flow_state_expired: "Ce lien a expiré. Demande-en un nouveau.",
  signup_disabled: "Les inscriptions sont fermées pour le moment.",
  user_not_found: "Aucun compte avec cet email.",
  // Lien magique demandé pour un email sans compte (shouldCreateUser: false).
  otp_disabled: "Aucun compte avec cet email. Crée d'abord ton compte.",
  session_not_found: "Ta session a expiré. Reconnecte-toi.",
  provider_disabled: "Ce mode de connexion n'est pas encore activé.",
};

/** Message à afficher pour une erreur d'authentification. */
export function authErrorMessage(error: unknown): string {
  if (isNetworkError(error)) return OFFLINE_MESSAGE;
  const e = asErrorLike(error);
  if (e.code && AUTH_MESSAGES[e.code]) return AUTH_MESSAGES[e.code];
  const message = (e.message ?? "").toLowerCase();
  if (message.includes("invalid login credentials")) return AUTH_MESSAGES.invalid_credentials;
  if (message.includes("email not confirmed")) return AUTH_MESSAGES.email_not_confirmed;
  if (message.includes("already registered")) return AUTH_MESSAGES.user_already_exists;
  if (message.includes("rate limit")) return AUTH_MESSAGES.over_request_rate_limit;
  if (message.includes("expired")) return AUTH_MESSAGES.otp_expired;
  return GENERIC_MESSAGE;
}

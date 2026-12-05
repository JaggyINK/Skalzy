// Lecture des liens de retour de Supabase (lien magique, confirmation d'email, mot de passe oublié).
// Seul le flux PKCE est accepté : skalzy://auth/callback?code=… (le code ne s'échange qu'avec le
// code_verifier gardé sur l'appareil qui a fait la demande). Les jetons dans l'adresse (flux implicite)
// et les token_hash sont refusés : n'importe qui pourrait fabriquer un tel lien vers son propre compte.
//   skalzy://auth/callback#error=access_denied&error_code=otp_expired&error_description=…

export type AuthRedirect = { kind: "code"; code: string; type: string | null } | { kind: "error"; code: string | null; description: string | null };

/** Lien d'auth reçu sous une forme non acceptée (jetons ou token_hash dans l'adresse). */
export const REFUSED_LINK_CODE = "lien_refuse";

function parseParams(part: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const pair of part.split("&")) {
    if (!pair) continue;
    const i = pair.indexOf("=");
    const key = decodeURIComponent((i === -1 ? pair : pair.slice(0, i)).replace(/\+/g, " "));
    const value = i === -1 ? "" : decodeURIComponent(pair.slice(i + 1).replace(/\+/g, " "));
    params[key] = value;
  }
  return params;
}

/** Chemin de retour attendu (skalzy://auth/callback, ou exp://…/--/auth/callback en développement). */
const CALLBACK_PATH = /^[a-z][a-z0-9+.-]*:\/\/(?:[^/?#]*\/--\/)?auth\/callback\/?(?:[?#]|$)/i;

/** null si l'URL n'est pas un retour d'authentification. */
export function parseAuthRedirect(url: string): AuthRedirect | null {
  if (!CALLBACK_PATH.test(url)) return null;
  const hashIndex = url.indexOf("#");
  const beforeHash = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const hash = hashIndex === -1 ? "" : url.slice(hashIndex + 1);
  const queryIndex = beforeHash.indexOf("?");
  const query = queryIndex === -1 ? "" : beforeHash.slice(queryIndex + 1);
  // Le fragment l'emporte (c'est là que Supabase met les erreurs).
  const params = { ...parseParams(query), ...parseParams(hash) };

  if (params.error || params.error_code) {
    return { kind: "error", code: params.error_code || params.error || null, description: params.error_description || null };
  }
  if (params.access_token || params.token_hash) return { kind: "error", code: REFUSED_LINK_CODE, description: null };
  if (params.code) return { kind: "code", code: params.code, type: params.type || null };
  return null;
}


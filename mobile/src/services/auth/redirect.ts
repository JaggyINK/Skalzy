// Lecture des liens de retour de Supabase (lien magique, confirmation d'email, mot de passe oublié).
// Exemples :
//   skalzy://auth/callback#access_token=…&refresh_token=…&type=magiclink   (flux implicite)
//   skalzy://auth/callback?code=…                                          (flux PKCE)
//   skalzy://auth/callback?token_hash=…&type=recovery                      (modèle d'email personnalisé)
//   skalzy://auth/callback#error=access_denied&error_code=otp_expired&error_description=…

export type AuthRedirect =
  | { kind: "tokens"; accessToken: string; refreshToken: string; type: string | null }
  | { kind: "code"; code: string; type: string | null }
  | { kind: "token_hash"; tokenHash: string; type: string }
  | { kind: "error"; code: string | null; description: string | null };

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

/** null si l'URL n'est pas un retour d'authentification. */
export function parseAuthRedirect(url: string): AuthRedirect | null {
  const hashIndex = url.indexOf("#");
  const beforeHash = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const hash = hashIndex === -1 ? "" : url.slice(hashIndex + 1);
  const queryIndex = beforeHash.indexOf("?");
  const query = queryIndex === -1 ? "" : beforeHash.slice(queryIndex + 1);
  // Le fragment l'emporte (c'est là que Supabase met les jetons et les erreurs).
  const params = { ...parseParams(query), ...parseParams(hash) };

  if (params.error || params.error_code) {
    return { kind: "error", code: params.error_code || params.error || null, description: params.error_description || null };
  }
  if (params.access_token && params.refresh_token) {
    return { kind: "tokens", accessToken: params.access_token, refreshToken: params.refresh_token, type: params.type || null };
  }
  if (params.code) return { kind: "code", code: params.code, type: params.type || null };
  if (params.token_hash && params.type) return { kind: "token_hash", tokenHash: params.token_hash, type: params.type };
  return null;
}

export const isRecoveryRedirect = (redirect: AuthRedirect) => redirect.kind !== "error" && redirect.type === "recovery";

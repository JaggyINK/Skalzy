// Règles pures de la suppression de compte avec révocation Sign in with Apple.
// Pas de dépendance Deno : WebCrypto (crypto.subtle) existe dans Deno et dans Node ≥ 20.
// Testé avec Node (supabase/functions/_tests).

export const APPLE_AUDIENCE = "https://appleid.apple.com";
export const APPLE_TOKEN_URL = "https://appleid.apple.com/auth/token";
export const APPLE_REVOKE_URL = "https://appleid.apple.com/auth/revoke";
/** Durée de vie du client secret : courte, il est recréé à chaque suppression. */
export const CLIENT_SECRET_TTL_S = 300;

export type AppleConfig = { teamId: string; keyId: string; privateKey: string; clientId: string };

export const base64url = (bytes: Uint8Array): string => {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const encodeJson = (value: unknown) => base64url(new TextEncoder().encode(JSON.stringify(value)));

/** Clé .p8 (PEM PKCS#8) -> octets DER. Accepte les « \n » littéraux d'un secret collé sur une ligne. */
export function pemToPkcs8(pem: string): Uint8Array {
  const body = pem
    .replace(/\\n/g, "\n")
    .replace(/-----BEGIN PRIVATE KEY-----/, "")
    .replace(/-----END PRIVATE KEY-----/, "")
    .replace(/\s+/g, "");
  if (!body) throw new Error("APPLE_PRIVATE_KEY vide ou mal formée");
  const bin = atob(body);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function clientSecretParts(cfg: AppleConfig, nowSeconds: number) {
  return {
    header: { alg: "ES256", kid: cfg.keyId, typ: "JWT" },
    payload: {
      iss: cfg.teamId,
      iat: nowSeconds,
      exp: nowSeconds + CLIENT_SECRET_TTL_S,
      aud: APPLE_AUDIENCE,
      sub: cfg.clientId,
    },
  };
}

/** Client secret Apple : JWT ES256 signé par la clé .p8 (signature JOSE r||s, 64 octets). */
export async function createAppleClientSecret(
  cfg: AppleConfig,
  nowSeconds = Math.floor(Date.now() / 1000),
  subtle: SubtleCrypto = crypto.subtle,
): Promise<string> {
  const missing = (["teamId", "keyId", "privateKey", "clientId"] as const).filter((k) => !cfg[k]);
  if (missing.length) throw new Error(`Secrets Apple manquants : ${missing.join(", ")}`);
  const { header, payload } = clientSecretParts(cfg, nowSeconds);
  const signingInput = `${encodeJson(header)}.${encodeJson(payload)}`;
  const key = await subtle.importKey(
    "pkcs8",
    pemToPkcs8(cfg.privateKey).buffer as ArrayBuffer, // tableau neuf : son buffer est exactement la clé
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const signature = await subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${base64url(new Uint8Array(signature))}`;
}

/** Corps x-www-form-urlencoded : échange de l'authorization code contre des jetons. */
export const tokenRequestBody = (clientId: string, clientSecret: string, code: string) =>
  new URLSearchParams({ client_id: clientId, client_secret: clientSecret, code, grant_type: "authorization_code" });

/** Corps x-www-form-urlencoded : révocation (refresh token de préférence, sinon access token). */
export const revokeRequestBody = (clientId: string, clientSecret: string, token: string, hint: "refresh_token" | "access_token") =>
  new URLSearchParams({ client_id: clientId, client_secret: clientSecret, token, token_type_hint: hint });

type MinimalUser = {
  app_metadata?: { provider?: string; providers?: string[] } | null;
  identities?: { provider?: string }[] | null;
};

export function isAppleUser(user: MinimalUser): boolean {
  const meta = user.app_metadata ?? {};
  return (
    meta.provider === "apple" ||
    (meta.providers ?? []).includes("apple") ||
    (user.identities ?? []).some((i) => i.provider === "apple")
  );
}

export type DeletionRequest = { authorization_code?: unknown; force?: unknown };

export type DeletionStep =
  | { step: "delete_only" }
  | { step: "revoke_then_delete"; code: string }
  | { step: "need_apple_code" }
  | { step: "delete_without_revoke"; reason: "code_absent" };

/**
 * Compte Apple sans code : on demande d'abord à l'app un code frais (428), sauf si
 * `force: true` (l'utilisateur a annulé la feuille Apple) : on supprime quand même,
 * sans révocation (l'utilisateur pourra la faire dans Réglages > Identifiant Apple).
 */
export function decideDeletion(user: MinimalUser, body: DeletionRequest | null | undefined): DeletionStep {
  if (!isAppleUser(user)) return { step: "delete_only" };
  const code = typeof body?.authorization_code === "string" ? body.authorization_code.trim() : "";
  if (code) return { step: "revoke_then_delete", code };
  if (body?.force === true) return { step: "delete_without_revoke", reason: "code_absent" };
  return { step: "need_apple_code" };
}

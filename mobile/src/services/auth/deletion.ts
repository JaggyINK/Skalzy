// Suppression du compte avec révocation Sign in with Apple (Edge Function delete-account).
//
// Contrat (supabase/functions/delete-account/index.ts) :
//   200 {"status":"ok","apple":{"revoked":true|false}}   compte supprimé
//   428 {"status":"code_apple_requis"}                     compte Apple sans code : relancer la feuille Apple,
//                                                          ou renvoyer {"force": true} (suppression sans révocation)
//   401 non connecté ; 500 / injoignable -> repli sur la RPC delete_my_account (sans révocation)
//
// Compte Apple : la feuille Apple est rouverte au moment de supprimer (le code d'autorisation ne vit que 5 min
// et ne sert qu'une fois). Si l'utilisateur l'annule, on lui propose de supprimer quand même, sans révocation.
// Compte email : appel direct de la fonction. Toutes les dépendances sont injectées (tests : client simulé).

export type AppleCodeResult = { kind: "code"; code: string } | { kind: "cancelled" } | { kind: "unavailable" };

export type InvokeResult = { kind: "ok"; data: unknown } | { kind: "http"; status: number; body: unknown } | { kind: "network" };

export interface DeletionDeps {
  /** Fournisseur du compte : "apple" ou "email". */
  provider: string | null;
  /** Rouvre la feuille Apple pour obtenir un authorizationCode frais. */
  requestAppleCode: () => Promise<AppleCodeResult>;
  invokeFunction: (body: Record<string, unknown>) => Promise<InvokeResult>;
  /** Repli : RPC delete_my_account (supprime sans révoquer). */
  rpcDelete: () => Promise<{ ok: true } | { ok: false; network: boolean }>;
  /** Feuille Apple annulée ou impossible : supprimer quand même, sans révocation ? */
  confirmWithoutRevoke: (reason: "cancelled" | "unavailable") => Promise<boolean>;
}

export type DeletionOutcome =
  | {
      ok: true;
      via: "function" | "rpc";
      /** Compte Apple : lien coupé chez Apple ? (null pour un compte email). */
      appleRevoked: boolean | null;
    }
  | { ok: false; reason: "cancelled" | "offline" | "session" | "server" };

export const DELETION_ERROR_TEXT: Record<Exclude<DeletionOutcome, { ok: true }>["reason"], string> = {
  cancelled: "",
  offline: "Pas de connexion 📡 Ton compte n'a pas été supprimé. Réessaie avec du réseau.",
  session: "Ta session a expiré. Reconnecte-toi, puis recommence la suppression.",
  server: "La suppression n'a pas abouti. Réessaie dans un instant, ou écris-nous si ça continue.",
};

/** Message après une suppression d'un compte Apple sans révocation : retirer Skalzy à la main. */
export const APPLE_MANUAL_REVOKE_TEXT =
  "Ton compte est supprimé. Pour couper aussi le lien avec ton identifiant Apple : Réglages › [ton nom] › Connexion et sécurité › Se connecter avec Apple › Skalzy › Ne plus utiliser.";

const appleRevoked = (data: unknown): boolean =>
  !!data && typeof data === "object" && (data as { apple?: { revoked?: unknown } | null }).apple?.revoked === true;

/** Corps à envoyer pour un compte Apple : code frais, ou `force` si l'utilisateur accepte, ou null (abandon). */
async function appleBody(deps: DeletionDeps): Promise<Record<string, unknown> | null> {
  const sheet = await deps.requestAppleCode();
  if (sheet.kind === "code") return { authorization_code: sheet.code };
  return (await deps.confirmWithoutRevoke(sheet.kind)) ? { force: true } : null;
}

export async function runAccountDeletion(deps: DeletionDeps): Promise<DeletionOutcome> {
  const isApple = deps.provider === "apple";
  let body: Record<string, unknown> = {};
  if (isApple) {
    const first = await appleBody(deps);
    if (!first) return { ok: false, reason: "cancelled" };
    body = first;
  }

  let result = await deps.invokeFunction(body);
  if (result.kind === "http" && result.status === 428) {
    // Le serveur réclame un code Apple (compte lié à Apple, ou code périmé) : nouvelle feuille Apple.
    const again = await appleBody(deps);
    if (!again) return { ok: false, reason: "cancelled" };
    result = await deps.invokeFunction(again);
    if (result.kind === "http" && result.status === 428 && !again.force) {
      if (!(await deps.confirmWithoutRevoke("unavailable"))) return { ok: false, reason: "cancelled" };
      result = await deps.invokeFunction({ force: true });
    }
  }

  if (result.kind === "ok") return { ok: true, via: "function", appleRevoked: isApple ? appleRevoked(result.data) : null };
  if (result.kind === "http" && result.status === 401) return { ok: false, reason: "session" };

  // Fonction injoignable (réseau, pas encore déployée, erreur 5xx) : repli sur la RPC, sans révocation.
  const fallback = await deps.rpcDelete();
  if (fallback.ok) return { ok: true, via: "rpc", appleRevoked: isApple ? false : null };
  return { ok: false, reason: fallback.network ? "offline" : "server" };
}

/** Réponse de supabase.functions.invoke -> résultat neutre (FunctionsHttpError, FunctionsFetchError…). */
export async function toInvokeResult(response: { data: unknown; error: unknown }): Promise<InvokeResult> {
  if (!response.error) return { kind: "ok", data: response.data };
  const error = response.error as { name?: string; context?: { status?: number; json?: () => Promise<unknown> } };
  if (error.name === "FunctionsHttpError" && typeof error.context?.status === "number") {
    const body = await Promise.resolve(error.context.json?.()).catch(() => null);
    return { kind: "http", status: error.context.status, body: body ?? null };
  }
  // FunctionsFetchError (réseau) ou FunctionsRelayError (fonction pas joignable par le relais).
  return { kind: "network" };
}

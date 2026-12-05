// Achats faits en invité, réclamés juste après le passage à un compte (Edge Function claim-purchases,
// migration 0005). RevenueCat relie l'id anonyme au compte lors de logIn sans envoyer de webhook :
// le serveur demande alors lui-même à RevenueCat les achats de ce compte et livre ceux en attente.
// Jamais bloquant : toute erreur est silencieuse (le webhook TRANSFER / alias reste le filet).

/** Réponse brute de supabase.functions.invoke. */
export type InvokeResponse = { data: unknown; error: unknown };

/** Vrai quand un logIn RevenueCat réussi fait passer un invité (pas d'id) à un compte. */
export function isGuestToAccount(previousUserId: string | null, nextUserId: string | null, loggedIn: boolean): boolean {
  return previousUserId === null && nextUserId !== null && loggedIn;
}

/**
 * Appelle claim-purchases (JWT envoyé par supabase-js), puis relit le solde si des achats ont été livrés.
 * Renvoie le nombre d'achats livrés, ou null en cas d'erreur (réseau, 429, RevenueCat indisponible) : à retenter.
 */
export async function claimGuestPurchases(deps: {
  invoke: () => Promise<InvokeResponse>;
  onDelivered: (count: number) => void;
}): Promise<number | null> {
  try {
    const { data, error } = await deps.invoke();
    if (error) return null;
    const delivered = Number((data as { delivered?: unknown } | null)?.delivered ?? 0);
    if (!Number.isFinite(delivered) || delivered <= 0) return 0;
    deps.onDelivered(delivered);
    return delivered;
  } catch {
    return null;
  }
}

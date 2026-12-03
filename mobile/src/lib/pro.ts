// État Skalzy Pro (logique pure).

export interface ProState {
  /** Entitlement RevenueCat `pro` actif (abonnement). */
  proPurchased: boolean;
  /** Fin des jours Pro offerts par le parrainage (`profiles.pro_until`, ms), ou null. */
  proUntil: number | null;
}

/** Pro = entitlement `pro` actif (abonnement) OU jours offerts (`pro_until` du serveur) pas encore finis. */
export function isProAt(state: ProState, now: number): boolean {
  return state.proPurchased || (state.proUntil !== null && state.proUntil > now);
}

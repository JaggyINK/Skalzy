// État Skalzy Pro (logique pure).
import { TEST_TOOLS_ENABLED } from "./testTools";

export interface ProState {
  /** Entitlement RevenueCat `pro` actif (abonnement). */
  proPurchased: boolean;
  /** Fin des jours Pro offerts par le parrainage (`profiles.pro_until`, ms), ou null. */
  proUntil: number | null;
  /** « Pro (test) » activé depuis les Outils de test. Ignoré quand les outils ne sont pas disponibles. */
  testPro?: boolean;
}

/** Le Pro simulé des Outils de test s'applique (seulement si les outils sont disponibles dans ce build). */
export function isTestProActive(state: Pick<ProState, "testPro">, testToolsEnabled: boolean = TEST_TOOLS_ENABLED): boolean {
  return testToolsEnabled && state.testPro === true;
}

/**
 * Pro = entitlement `skalzy_pro` actif (abonnement) OU jours offerts (`pro_until` du serveur) pas encore finis,
 * OU « Pro (test) » quand les Outils de test sont disponibles.
 */
export function isProAt(state: ProState, now: number, testToolsEnabled: boolean = TEST_TOOLS_ENABLED): boolean {
  return (
    isTestProActive(state, testToolsEnabled) || state.proPurchased || (state.proUntil !== null && state.proUntil > now)
  );
}

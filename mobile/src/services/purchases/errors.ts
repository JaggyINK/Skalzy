// Erreurs d'achat (RevenueCat / StoreKit) traduites en messages au ton de l'app.
// Les codes sont ceux de PURCHASES_ERROR_CODE (react-native-purchases), recopiés pour garder ce module pur.

const CODES = {
  cancelled: "1",
  storeProblem: "2",
  notAllowed: "3",
  productUnavailable: "5",
  alreadyPurchased: "6",
  network: "10",
  alreadyInProgress: "15",
  pending: "20",
  timedOut: "32",
  offline: "35",
  testStoreFailure: "42",
} as const;

export const PURCHASE_MESSAGES = {
  pending:
    "Ton achat est en attente de validation (par exemple « Demander l'achat »). Dès qu'Apple le confirme, il s'active tout seul.",
  // Le paiement Apple a pu passer avant la coupure : ne pas inciter à racheter.
  network: "Connexion perdue pendant l'achat. Si tu as été débité, ton achat arrivera tout seul au retour du réseau : ne le rachète pas.",
  notAllowed: "Les achats sont désactivés sur cet iPhone (Réglages → Temps d'écran → Achats).",
  storeProblem: "L'App Store ne répond pas pour le moment. Réessaie dans un instant.",
  alreadyPurchased: "Tu as déjà cet abonnement. Utilise « Restaurer mes achats » pour le récupérer.",
  alreadyInProgress: "Un achat est déjà en cours, patiente une seconde.",
  testStoreFailure: "Achat de test refusé (échec simulé par le Test Store RevenueCat).",
  unavailable: "Cette offre n'est pas disponible pour le moment. Réessaie un peu plus tard.",
  unavailableInExpoGo:
    "Les packs ne s'achètent pas dans Expo Go : installe l'app (build de dev, TestFlight ou App Store) pour les tester.",
  previewNoEntitlement: "Dans Expo Go, les achats sont simulés : utilise “Outils de test → Activer Pro”",
  notActivated:
    "Paiement reçu, mais Skalzy Pro n'est pas encore activé. Réessaie « Restaurer mes achats » dans un instant.",
  generic: "Oups, l'achat n'a pas abouti. Si tu as été débité, il arrivera tout seul : ne le rachète pas et écris-nous à app.skalzy@gmail.com.",
  restoreGeneric: "Impossible de restaurer tes achats pour le moment. Réessaie dans un instant.",
} as const;

export interface PurchaseFailure {
  cancelled?: boolean;
  pending?: boolean;
  message?: string;
}

function errorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" || typeof code === "number" ? String(code) : null;
}

/** Annulation, achat en attente ou message d'erreur, à partir d'une erreur du SDK. */
export function describePurchaseError(error: unknown): PurchaseFailure {
  const code = errorCode(error);
  const userCancelled = typeof error === "object" && error !== null && (error as { userCancelled?: unknown }).userCancelled === true;
  if (userCancelled || code === CODES.cancelled) return { cancelled: true };
  switch (code) {
    case CODES.pending:
      return { pending: true, message: PURCHASE_MESSAGES.pending };
    case CODES.network:
    case CODES.offline:
    case CODES.timedOut:
      return { message: PURCHASE_MESSAGES.network };
    case CODES.notAllowed:
      return { message: PURCHASE_MESSAGES.notAllowed };
    case CODES.storeProblem:
      return { message: PURCHASE_MESSAGES.storeProblem };
    case CODES.productUnavailable:
      return { message: PURCHASE_MESSAGES.unavailable };
    case CODES.alreadyPurchased:
      return { message: PURCHASE_MESSAGES.alreadyPurchased };
    case CODES.alreadyInProgress:
      return { message: PURCHASE_MESSAGES.alreadyInProgress };
    case CODES.testStoreFailure:
      return { message: PURCHASE_MESSAGES.testStoreFailure };
    default:
      return { message: PURCHASE_MESSAGES.generic };
  }
}

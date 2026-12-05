// Point d'entrée de la couche d'achats : RevenueCat si une clé est fournie, sinon le mock.
//
// TODO(RevenueCat → serveur) : aujourd'hui un consommable acheté est crédité localement (vies, vies illimitées ; gemmes en invité)
// dès que le store confirme la transaction. La source de vérité devra être un webhook RevenueCat
// (NON_RENEWING_PURCHASE / INITIAL_PURCHASE) qui écrit dans la table `purchases_ledger`, puis la synchro
// relit le solde côté serveur. Cela couvre aussi les achats en attente validés plus tard.
import Constants, { ExecutionEnvironment } from "expo-constants";
import { Linking } from "react-native";
import Purchases, { PRODUCT_CATEGORY } from "react-native-purchases";

import { MANAGE_SUBSCRIPTIONS_URL } from "../../lib/legal";

import type { PurchasesService } from "./catalog";
import { alertConfirm, createMockPurchases, createUnavailablePurchases } from "./mock";
import { createRevenueCatPurchases } from "./revenuecat";

export * from "./catalog";
export { describePurchaseError, PURCHASE_MESSAGES } from "./errors";
export { alertConfirm, createMockPurchases } from "./mock";
export { createRevenueCatPurchases, isKeyUsableWithoutNativeStore, toCustomerInfo } from "./revenuecat";

interface SelectOptions {
  apiKey: string | undefined;
  /** Usine du service RevenueCat (injectable pour les tests). */
  revenueCat: (apiKey: string) => PurchasesService;
  mock: () => PurchasesService;
  /** Sans clé hors développement : service sans achat (jamais le mock qui « réussit » tout). */
  unavailable?: () => PurchasesService;
  /** __DEV__ (injectable pour les tests). */
  dev?: boolean;
}

/** Erreur RevenueCat non bloquante : journalisée en développement seulement (rien en production). */
export function warnInDev(error: unknown): void {
  if (!__DEV__) return;
  const message = error instanceof Error ? error.message : String(error);
  console.warn(`[achats] RevenueCat indisponible : ${message}`);
}

/** RevenueCat quand la clé publique est présente ; sinon le mock en développement, et aucun achat en production. */
export function selectPurchasesService({ apiKey, revenueCat, mock, unavailable = createUnavailablePurchases, dev = __DEV__ }: SelectOptions): PurchasesService {
  const key = apiKey?.trim();
  if (key) return revenueCat(key);
  return dev ? mock() : unavailable();
}

/** Expo Go : pas de StoreKit (le SDK RevenueCat passe en « Preview API Mode »). */
export const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

export const purchases: PurchasesService = selectPurchasesService({
  apiKey: process.env.EXPO_PUBLIC_REVENUECAT_API_KEY,
  revenueCat: (apiKey) =>
    createRevenueCatPurchases({
      apiKey,
      sdk: Purchases,
      nativeStoreAvailable: !isExpoGo,
      nonSubscriptionCategory: PRODUCT_CATEGORY.NON_SUBSCRIPTION,
      onConfigureError: warnInDev,
    }),
  mock: () => createMockPurchases({ confirm: alertConfirm }),
});

/**
 * « Gérer mon abonnement » / « Changer de formule » : fenêtre native d'iOS, sinon la page web des
 * abonnements (qui peut afficher « Connexion impossible » en sandbox).
 */
export async function openManageSubscriptions(): Promise<void> {
  if (await purchases.manageSubscriptions()) return;
  await Linking.openURL(MANAGE_SUBSCRIPTIONS_URL).catch(() => undefined);
}

/** Mode des achats affiché dans les Outils de test. */
export type PurchasesMode = "aperçu" | "réel" | "simulé";

export function purchasesModeOf(source: PurchasesService["source"], expoGo: boolean): PurchasesMode {
  if (source === "mock") return "simulé";
  return expoGo ? "aperçu" : "réel";
}

export const purchasesMode: PurchasesMode = purchasesModeOf(purchases.source, isExpoGo);

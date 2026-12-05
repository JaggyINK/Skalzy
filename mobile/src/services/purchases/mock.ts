// Achats simulés : utilisés quand EXPO_PUBLIC_REVENUECAT_API_KEY est absente. Rien n'est facturé.
import { Alert } from "react-native";

import { CONSUMABLES, type Consumable, type CustomerInfo, getConsumable, PLANS, type PurchasesService } from "./catalog";
import { PURCHASE_MESSAGES } from "./errors";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Confirmation simulée (remplace la feuille d'achat Apple) : true pour acheter. */
export type ConfirmPurchase = (product: Consumable) => Promise<boolean>;

interface MockOptions {
  confirm?: ConfirmPurchase;
  delayMs?: number;
}

/** Feuille de confirmation du mock : rien n'est débité. */
export const alertConfirm: ConfirmPurchase = (product) =>
  new Promise((resolve) =>
    Alert.alert(
      `${product.title} · ${product.priceLabel}`,
      "Achat de test : aucun débit réel.",
      [
        { text: "Annuler", style: "cancel", onPress: () => resolve(false) },
        { text: "Acheter", onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );

/**
 * Build de production sans clé RevenueCat (variable EAS manquante) : rien ne s'achète, rien n'est donné.
 * Le mock, qui « réussit » toujours, n'est réservé qu'au développement.
 */
export function createUnavailablePurchases(): PurchasesService {
  const none: CustomerInfo = { proActive: false, activePlan: null };
  return {
    source: "unavailable",
    async getPlans() {
      return PLANS.slice();
    },
    async purchase() {
      return { ok: false, message: PURCHASE_MESSAGES.unavailable, customer: none };
    },
    async getConsumables() {
      return CONSUMABLES.slice();
    },
    async purchaseConsumable(id) {
      return { ok: false, message: PURCHASE_MESSAGES.unavailable, productId: id };
    },
    async restore() {
      return { customer: null, message: PURCHASE_MESSAGES.unavailable };
    },
    async getCustomerInfo() {
      return null;
    },
    async manageSubscriptions() {
      return false;
    },
    async identify() {
      return null;
    },
    subscribe() {
      return () => {};
    },
  };
}

/**
 * Implémentation factice : l'abonnement réussit toujours ; un consommable réussit
 * après confirmation. Rien n'est facturé. L'état Pro du mock reste celui du store local.
 */
export function createMockPurchases({ confirm = async () => true, delayMs = 600 }: MockOptions = {}): PurchasesService {
  let customer: CustomerInfo = { proActive: false, activePlan: null };
  let transactions = 0;
  return {
    source: "mock",
    async getPlans() {
      return PLANS.slice();
    },
    async purchase(planId) {
      await wait(delayMs);
      customer = { proActive: true, activePlan: planId };
      return { ok: true, customer };
    },
    async getConsumables() {
      return CONSUMABLES.slice();
    },
    async purchaseConsumable(id) {
      const product = getConsumable(id);
      if (!(await confirm(product))) return { ok: false, cancelled: true, productId: id };
      await wait(delayMs);
      transactions += 1;
      return { ok: true, productId: id, transactionId: `mock-${id}-${Date.now()}-${transactions}` };
    },
    async restore() {
      await wait(delayMs);
      return { customer };
    },
    async getCustomerInfo() {
      return null;
    },
    async manageSubscriptions() {
      return false;
    },
    async identify() {
      return null;
    },
    subscribe() {
      return () => {};
    },
  };
}

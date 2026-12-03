// Couche d'achats in-app. Interface calquée sur RevenueCat (offerings, achat, restauration,
// droits « pro », consommables) ; l'implémentation mock sera remplacée par react-native-purchases.
import { Alert } from "react-native";

import { ENERGY_24H_MS, ENERGY_7D_MS } from "../lib/gamification";

export type PlanId = "annual" | "monthly";

export interface Plan {
  id: PlanId;
  /** Identifiant produit App Store Connect (à créer). */
  productId: string;
  title: string;
  price: number;
  priceLabel: string;
  period: "year" | "month";
  /** Prix mensuel équivalent, pour l'affichage. */
  monthlyEquivalentLabel?: string;
  trialDays?: number;
  savingsLabel?: string;
}

export interface CustomerInfo {
  /** Droit « pro » actif via un abonnement. */
  proActive: boolean;
  activePlan: PlanId | null;
}

export interface PurchaseResult {
  ok: boolean;
  cancelled?: boolean;
  customer: CustomerInfo;
}

/** Achats consommables (packs de vies et d'énergie). */
export type ConsumableId = "hearts5" | "hearts15" | "energy24h" | "energy7d";

/** Ce que l'achat crédite, appliqué côté app après confirmation du store. */
export type ConsumableGrant = { kind: "hearts"; amount: number } | { kind: "energy"; durationMs: number };

export interface Consumable {
  id: ConsumableId;
  /** Identifiant produit App Store Connect (type « consommable », à créer). */
  productId: string;
  title: string;
  /** Libellé court affiché sur la tuile (« ×5 », « 24 h »). */
  shortLabel: string;
  price: number;
  priceLabel: string;
  grant: ConsumableGrant;
  /** Mise en avant (« Meilleur prix »). */
  highlight?: string;
}

export interface ConsumablePurchaseResult {
  ok: boolean;
  cancelled?: boolean;
  /** Identifiant de transaction (RevenueCat : `transaction.transactionIdentifier`). */
  transactionId?: string;
  productId: ConsumableId;
}

export interface PurchasesService {
  getPlans(): Promise<Plan[]>;
  purchase(planId: PlanId): Promise<PurchaseResult>;
  getConsumables(): Promise<Consumable[]>;
  /** Achète un consommable. Le crédit (vies, énergie) est appliqué par l'appelant si `ok`. */
  purchaseConsumable(id: ConsumableId): Promise<ConsumablePurchaseResult>;
  restore(): Promise<CustomerInfo>;
  getCustomerInfo(): Promise<CustomerInfo>;
}

export const PLANS: readonly Plan[] = [
  {
    id: "annual",
    productId: "app.skalzy.ios.pro.yearly",
    title: "Annuel",
    price: 59.99,
    priceLabel: "59,99 €/an",
    period: "year",
    monthlyEquivalentLabel: "≈ 5 €/mois",
    trialDays: 7,
    savingsLabel: "−50 %",
  },
  {
    id: "monthly",
    productId: "app.skalzy.ios.pro.monthly",
    title: "Mensuel",
    price: 9.99,
    priceLabel: "9,99 €/mois",
    period: "month",
  },
];

export const CONSUMABLES: readonly Consumable[] = [
  {
    id: "hearts5",
    productId: "app.skalzy.ios.hearts5",
    title: "5 vies",
    shortLabel: "×5",
    price: 0.99,
    priceLabel: "0,99 €",
    grant: { kind: "hearts", amount: 5 },
  },
  {
    id: "hearts15",
    productId: "app.skalzy.ios.hearts15",
    title: "15 vies",
    shortLabel: "×15",
    price: 2.49,
    priceLabel: "2,49 €",
    grant: { kind: "hearts", amount: 15 },
    highlight: "−16 %",
  },
  {
    id: "energy24h",
    productId: "app.skalzy.ios.energy24h",
    title: "Énergie 24 h",
    shortLabel: "24 h",
    price: 1.99,
    priceLabel: "1,99 €",
    grant: { kind: "energy", durationMs: ENERGY_24H_MS },
  },
  {
    id: "energy7d",
    productId: "app.skalzy.ios.energy7d",
    title: "Énergie 7 jours",
    shortLabel: "7 jours",
    price: 4.99,
    priceLabel: "4,99 €",
    grant: { kind: "energy", durationMs: ENERGY_7D_MS },
    highlight: "−64 %",
  },
];

export function getConsumable(id: ConsumableId): Consumable {
  return CONSUMABLES.find((p) => p.id === id)!;
}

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
 * Implémentation factice : l'abonnement réussit toujours ; un consommable réussit
 * après confirmation. Rien n'est facturé.
 */
export function createMockPurchases({ confirm = async () => true, delayMs = 600 }: MockOptions = {}): PurchasesService {
  let customer: CustomerInfo = { proActive: false, activePlan: null };
  let transactions = 0;
  return {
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
      return { ok: true, productId: id, transactionId: `mock-${id}-${transactions}` };
    },
    async restore() {
      await wait(delayMs);
      return customer;
    },
    async getCustomerInfo() {
      return customer;
    },
  };
}

// TODO(RevenueCat) : remplacer par une implémentation basée sur react-native-purchases.
// Les consommables ne se restaurent pas (règle App Store) : le crédit est appliqué une seule fois,
// à la réception de la transaction. Avec RevenueCat, valider la transaction côté serveur avant de créditer.
export const purchases: PurchasesService = createMockPurchases({ confirm: alertConfirm });

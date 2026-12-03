// Catalogue des achats in-app et contrat de la couche d'achats (RevenueCat ou mock).
// Les prix ci-dessous ne servent que de repli : l'app affiche ceux renvoyés par le store.
import { ENERGY_24H_MS, ENERGY_7D_MS } from "../../lib/gamification";

export type PlanId = "annual" | "monthly";

/** Identifiant de l'entitlement RevenueCat qui donne Skalzy Pro. */
export const PRO_ENTITLEMENT = "pro";

export interface Plan {
  id: PlanId;
  /** Identifiant produit App Store Connect. */
  productId: string;
  title: string;
  price: number;
  /** Prix et période, ex. « 59,99 €/an ». */
  priceLabel: string;
  period: "year" | "month";
  /** Prix mensuel équivalent, pour l'affichage. */
  monthlyEquivalentLabel?: string;
  trialDays?: number;
  savingsLabel?: string;
  /** "store" : prix localisé renvoyé par le store ; "fallback" : prix codé en dur. */
  source: "store" | "fallback";
}

export interface CustomerInfo {
  /** Entitlement « pro » actif via un abonnement. */
  proActive: boolean;
  activePlan: PlanId | null;
  /** Fin de la période en cours (ms), si connue. */
  proExpiresAt?: number | null;
  /** Fin de l'essai gratuit (ms) si l'abonnement est en période d'essai (RevenueCat `periodType` TRIAL). */
  trialEndsAt?: number | null;
}

export interface PurchaseResult {
  ok: boolean;
  cancelled?: boolean;
  /** Achat en attente (ex. « Demander l'achat ») : rien à créditer pour l'instant. */
  pending?: boolean;
  /** Message à montrer (en français), absent pour un succès ou une annulation. */
  message?: string;
  /** Expo Go (mode aperçu RevenueCat) : achat simulé terminé sans entitlement, le Pro ne s'active jamais. */
  preview?: boolean;
  customer: CustomerInfo;
}

/** Achats consommables (packs de vies et d'énergie). */
export type ConsumableId = "hearts5" | "hearts15" | "energy24h" | "energy7d";

/** Ce que l'achat crédite, appliqué côté app après confirmation du store. */
export type ConsumableGrant = { kind: "hearts"; amount: number } | { kind: "energy"; durationMs: number };

export interface Consumable {
  id: ConsumableId;
  /** Identifiant produit App Store Connect (type « consommable »). */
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
  pending?: boolean;
  message?: string;
  /** Identifiant de transaction (RevenueCat : `transaction.transactionIdentifier`). */
  transactionId?: string;
  productId: ConsumableId;
}

export interface RestoreResult {
  customer: CustomerInfo | null;
  /** Erreur (réseau…) : message à montrer. */
  message?: string;
}

export interface PurchasesService {
  readonly source: "revenuecat" | "mock";
  getPlans(): Promise<Plan[]>;
  purchase(planId: PlanId): Promise<PurchaseResult>;
  getConsumables(): Promise<Consumable[]>;
  /** Achète un consommable. Le crédit (vies, énergie) est appliqué par l'appelant si `ok`. */
  purchaseConsumable(id: ConsumableId): Promise<ConsumablePurchaseResult>;
  restore(): Promise<RestoreResult>;
  getCustomerInfo(): Promise<CustomerInfo | null>;
  /** Compte Supabase connecté (`logIn`) ou invité (`logOut`, client anonyme). */
  identify(userId: string | null): Promise<CustomerInfo | null>;
  /** Changements de droits poussés par le store (renouvellement, expiration). */
  subscribe(listener: (customer: CustomerInfo) => void): () => void;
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
    source: "fallback",
  },
  {
    id: "monthly",
    productId: "app.skalzy.ios.pro.monthly",
    title: "Mensuel",
    price: 9.99,
    priceLabel: "9,99 €/mois",
    period: "month",
    source: "fallback",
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

/** Formule d'un identifiant produit (App Store ou Test Store). */
export function planFromProductId(productId: string | null | undefined): PlanId | null {
  if (!productId) return null;
  const known = PLANS.find((p) => p.productId === productId);
  if (known) return known.id;
  const id = productId.toLowerCase();
  if (id.includes("year") || id.includes("annual")) return "annual";
  if (id.includes("month")) return "monthly";
  return null;
}

// Couche d'achats réelle, branchée sur RevenueCat (react-native-purchases).
//
// - Le SDK est injecté (`sdk`) : l'app passe le module `Purchases`, les tests un faux.
// - Abonnement : offering par défaut (packages Monthly / Annual), prix localisés du store.
// - Pro = entitlement `skalzy_pro` actif (les jours offerts par le parrainage sont combinés ailleurs, voir isProAt).
// - Consommables : `getProducts` sur les 4 identifiants App Store.
// - Expo Go : le SDK passe en « Preview API Mode » (purchases-js + Test Store) : l'offering et l'achat
//   simulé d'un package marchent, mais pas `getProducts` ni l'achat d'un produit isolé (consommables).
import type {
  CustomerInfo as RcCustomerInfo,
  CustomerInfoUpdateListener,
  MakePurchaseResult,
  PurchasesOffering,
  PurchasesOfferings,
  PurchasesPackage,
  PRODUCT_CATEGORY,
  PurchasesStoreProduct,
} from "react-native-purchases";

import {
  CONSUMABLES,
  type Consumable,
  type ConsumableId,
  type CustomerInfo,
  getConsumable,
  type Plan,
  type PlanId,
  planFromProductId,
  PLANS,
  PRO_ENTITLEMENT,
  type PurchasesService,
} from "./catalog";
import { describePurchaseError, PURCHASE_MESSAGES } from "./errors";

/** Sous-ensemble du module `Purchases` utilisé ici (facile à simuler dans les tests). */
export interface RevenueCatSdk {
  configure(config: { apiKey: string; appUserID?: string | null }): void;
  getOfferings(): Promise<PurchasesOfferings>;
  getProducts(productIdentifiers: string[], type?: PRODUCT_CATEGORY): Promise<PurchasesStoreProduct[]>;
  purchasePackage(aPackage: PurchasesPackage): Promise<MakePurchaseResult>;
  purchaseStoreProduct(product: PurchasesStoreProduct): Promise<MakePurchaseResult>;
  restorePurchases(): Promise<RcCustomerInfo>;
  getCustomerInfo(): Promise<RcCustomerInfo>;
  logIn(appUserID: string): Promise<{ customerInfo: RcCustomerInfo; created: boolean }>;
  logOut(): Promise<RcCustomerInfo>;
  isAnonymous(): Promise<boolean>;
  showManageSubscriptions(): Promise<void>;
  checkTrialOrIntroductoryPriceEligibility(productIdentifiers: string[]): Promise<Record<string, { status: number }>>;
  addCustomerInfoUpdateListener(listener: CustomerInfoUpdateListener): void;
}

export interface RevenueCatOptions {
  apiKey: string;
  sdk: RevenueCatSdk;
  /**
   * Utilisateur si le SDK doit être configuré avant le premier `identify` (null = client anonyme).
   * En pratique `identify` (services/purchases/session.ts) arrive d'abord et configure avec l'id Supabase.
   */
  initialUserId?: () => string | null;
  /** false dans Expo Go : pas de StoreKit, donc pas de consommables. */
  nativeStoreAvailable?: boolean;
  /** PRODUCT_CATEGORY.NON_SUBSCRIPTION (passé par l'appelant : ce module n'importe pas le SDK). */
  nonSubscriptionCategory?: PRODUCT_CATEGORY;
  /**
   * Échec de configuration (clé refusée…). L'app ne le signale qu'en développement (`console.warn`) ;
   * dans tous les cas les offres retombent sur le catalogue et aucune promesse n'est rejetée.
   */
  onConfigureError?: (error: unknown) => void;
}

/** Préfixes de clé acceptés par le « Preview API Mode » (Expo Go) : Test Store et Web Billing. */
const PREVIEW_KEY_PREFIXES = ["test_", "rcb_"];

/**
 * Expo Go n'a pas StoreKit : le SDK y refuse une clé App Store (`appl_…`) en levant
 * « Invalid API key… » (et en l'écrivant avec console.error). On le détecte avant d'appeler le SDK.
 */
export function isKeyUsableWithoutNativeStore(apiKey: string): boolean {
  return PREVIEW_KEY_PREFIXES.some((prefix) => apiKey.startsWith(prefix));
}

/** Droits RevenueCat -> droits de l'app (entitlement `skalzy_pro`). */
export function toCustomerInfo(info: Pick<RcCustomerInfo, "entitlements">): CustomerInfo {
  const pro = info.entitlements.active[PRO_ENTITLEMENT];
  const proActive = pro?.isActive === true;
  return {
    proActive,
    activePlan: proActive ? planFromProductId(pro.productIdentifier) : null,
    proExpiresAt: proActive ? (pro.expirationDateMillis ?? null) : null,
    // Essai gratuit : la fin de période est la fin de l'essai (champ absent hors essai).
    ...(proActive && pro.periodType === "TRIAL" ? { trialEndsAt: pro.expirationDateMillis ?? null } : {}),
  };
}

const TRIAL_UNIT_DAYS: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };

function trialDays(product: PurchasesStoreProduct): number | undefined {
  const intro = product.introPrice;
  if (!intro || intro.price !== 0) return undefined;
  const unit = TRIAL_UNIT_DAYS[intro.periodUnit.toUpperCase()];
  return unit ? unit * intro.periodNumberOfUnits * Math.max(1, intro.cycles) : undefined;
}

function findPackage(offering: PurchasesOffering, id: PlanId): PurchasesPackage | null {
  if (id === "annual") return offering.annual ?? offering.availablePackages.find((p) => p.packageType === "ANNUAL") ?? null;
  return offering.monthly ?? offering.availablePackages.find((p) => p.packageType === "MONTHLY") ?? null;
}

/** Offres affichées à partir de l'offering par défaut (prix du store), repli sur le catalogue. */
export function plansFromOffering(offering: PurchasesOffering | null): { plans: Plan[]; packages: Map<PlanId, PurchasesPackage> } {
  const packages = new Map<PlanId, PurchasesPackage>();
  if (!offering) return { plans: PLANS.slice(), packages };
  const annual = findPackage(offering, "annual");
  const monthly = findPackage(offering, "monthly");
  if (annual) packages.set("annual", annual);
  if (monthly) packages.set("monthly", monthly);

  const plans = PLANS.map((fallback): Plan => {
    const pkg = packages.get(fallback.id);
    if (!pkg) return fallback;
    const product = pkg.product;
    if (fallback.id === "annual") {
      const monthlyPrice = monthly?.product.price;
      const savings = monthlyPrice ? Math.round((1 - product.price / (monthlyPrice * 12)) * 100) : 0;
      return {
        ...fallback,
        productId: product.identifier,
        price: product.price,
        priceLabel: `${product.priceString}/an`,
        monthlyEquivalentLabel: product.pricePerMonthString ? `≈ ${product.pricePerMonthString}/mois` : undefined,
        trialDays: trialDays(product),
        savingsLabel: savings > 0 ? `−${savings} %` : undefined,
        source: "store",
      };
    }
    return {
      ...fallback,
      productId: product.identifier,
      price: product.price,
      priceLabel: `${product.priceString}/mois`,
      trialDays: trialDays(product),
      source: "store",
    };
  });
  return { plans, packages };
}

/** Packs avec le prix du store quand il est connu. */
export function consumablesFromProducts(products: readonly PurchasesStoreProduct[]): Consumable[] {
  return CONSUMABLES.map((item) => {
    const product = products.find((p) => p.identifier === item.productId);
    return product ? { ...item, price: product.price, priceLabel: product.priceString } : item;
  });
}

/** INTRO_ELIGIBILITY_STATUS : 1 = déjà utilisé, 3 = aucune offre d'essai. Inconnu (0) : on garde l'affichage. */
const NOT_ELIGIBLE = new Set([1, 3]);

/**
 * Essai gratuit affiché seulement si ce compte Apple y a encore droit (règle App Store 3.1.2 : ne pas
 * promettre « 7 jours gratuits » à quelqu'un qui sera débité tout de suite).
 */
export function applyTrialEligibility(plans: Plan[], eligibility: Record<string, { status: number }>): Plan[] {
  return plans.map((plan) => (plan.trialDays && NOT_ELIGIBLE.has(eligibility[plan.productId]?.status ?? 0) ? { ...plan, trialDays: undefined } : plan));
}

export function createRevenueCatPurchases({
  apiKey,
  sdk,
  initialUserId = () => null,
  nativeStoreAvailable = true,
  nonSubscriptionCategory,
  onConfigureError,
}: RevenueCatOptions): PurchasesService {
  let configured = false;
  // Configuration refusée une fois : on ne réessaie pas (même clé, même environnement).
  let configureError: unknown = null;
  let currentUserId: string | null = null;
  let packages = new Map<PlanId, PurchasesPackage>();
  const storeProducts = new Map<string, PurchasesStoreProduct>();
  const listeners = new Set<(customer: CustomerInfo) => void>();
  // Les changements d'identité passent l'un après l'autre (logIn / logOut ne doivent pas se croiser).
  let identityQueue: Promise<unknown> = Promise.resolve();

  const ensureConfigured = (userId: string | null = initialUserId()) => {
    if (configured) return;
    if (configureError) throw configureError;
    try {
      if (!nativeStoreAvailable && !isKeyUsableWithoutNativeStore(apiKey)) {
        throw new Error("Clé RevenueCat App Store inutilisable dans Expo Go : achats indisponibles (utilise une clé Test Store ou un build de développement).");
      }
      sdk.configure({ apiKey, appUserID: userId });
    } catch (error) {
      configureError = error;
      onConfigureError?.(error);
      throw error;
    }
    currentUserId = userId;
    sdk.addCustomerInfoUpdateListener((info) => {
      const customer = toCustomerInfo(info);
      listeners.forEach((listener) => listener(customer));
    });
    configured = true;
  };

  const loadProducts = async (): Promise<boolean> => {
    if (!nativeStoreAvailable) return false;
    const products = await sdk.getProducts(
      CONSUMABLES.map((p) => p.productId),
      nonSubscriptionCategory,
    );
    products.forEach((p) => storeProducts.set(p.identifier, p));
    return products.length > 0;
  };

  const withTrialEligibility = async (plans: Plan[]): Promise<Plan[]> => {
    const ids = plans.filter((p) => p.trialDays && p.source === "store").map((p) => p.productId);
    if (ids.length === 0) return plans;
    try {
      return applyTrialEligibility(plans, await sdk.checkTrialOrIntroductoryPriceEligibility(ids));
    } catch {
      return plans;
    }
  };

  const service: PurchasesService = {
    source: "revenuecat",

    async getPlans() {
      try {
        ensureConfigured();
        const offerings = await sdk.getOfferings();
        const result = plansFromOffering(offerings.current);
        packages = result.packages;
        return await withTrialEligibility(result.plans);
      } catch {
        return PLANS.slice();
      }
    },

    async purchase(planId) {
      const none: CustomerInfo = { proActive: false, activePlan: null };
      try {
        ensureConfigured();
        if (!packages.has(planId)) await service.getPlans();
        const pkg = packages.get(planId);
        if (!pkg) return { ok: false, message: PURCHASE_MESSAGES.unavailable, customer: none };
        const { customerInfo } = await sdk.purchasePackage(pkg);
        const customer = toCustomerInfo(customerInfo);
        if (customer.proActive) return { ok: true, customer };
        // Expo Go : le « Preview API Mode » simule l'achat mais n'active jamais l'entitlement.
        if (!nativeStoreAvailable) return { ok: false, preview: true, message: PURCHASE_MESSAGES.previewNoEntitlement, customer };
        return { ok: false, message: PURCHASE_MESSAGES.notActivated, customer };
      } catch (error) {
        return { ok: false, ...describePurchaseError(error), customer: none };
      }
    },

    async getConsumables() {
      try {
        ensureConfigured();
        if (storeProducts.size === 0) await loadProducts();
        return consumablesFromProducts([...storeProducts.values()]);
      } catch {
        return CONSUMABLES.slice();
      }
    },

    async purchaseConsumable(id: ConsumableId) {
      if (!nativeStoreAvailable) return { ok: false, message: PURCHASE_MESSAGES.unavailableInExpoGo, productId: id };
      try {
        ensureConfigured();
        const { productId } = getConsumable(id);
        if (!storeProducts.has(productId)) await loadProducts();
        const product = storeProducts.get(productId);
        if (!product) return { ok: false, message: PURCHASE_MESSAGES.unavailable, productId: id };
        const result = await sdk.purchaseStoreProduct(product);
        return { ok: true, productId: id, transactionId: result.transaction?.transactionIdentifier };
      } catch (error) {
        return { ok: false, ...describePurchaseError(error), productId: id };
      }
    },

    async restore() {
      try {
        ensureConfigured();
        return { customer: toCustomerInfo(await sdk.restorePurchases()) };
      } catch (error) {
        const { message } = describePurchaseError(error);
        return { customer: null, message: message ?? PURCHASE_MESSAGES.restoreGeneric };
      }
    },

    async getCustomerInfo() {
      try {
        ensureConfigured();
        return toCustomerInfo(await sdk.getCustomerInfo());
      } catch {
        return null;
      }
    },

    async manageSubscriptions() {
      if (!nativeStoreAvailable) return false;
      try {
        ensureConfigured();
        await sdk.showManageSubscriptions();
        return true;
      } catch {
        return false;
      }
    },

    identify(userId, options) {
      const linkGuest = options?.linkGuest === true && userId !== null;
      const run = async (): Promise<CustomerInfo | null> => {
        // Premier appel : `configure` directement avec le bon appUserID (pas de logIn superflu)…
        // …sauf s'il reste un invité à relier : configurer avec l'id anonyme en cache, puis logIn,
        // sinon cet id (et ses achats) serait perdu.
        if (!configured) {
          try {
            ensureConfigured(linkGuest ? null : userId);
          } catch {
            // Déjà signalé par onConfigureError : pas de promesse rejetée (« Uncaught (in promise) »).
            return null;
          }
          if (!linkGuest) return null;
        }
        if (userId === currentUserId) return null;
        try {
          if (userId) {
            const { customerInfo } = await sdk.logIn(userId);
            currentUserId = userId;
            return toCustomerInfo(customerInfo);
          }
          // Déconnexion : nouveau client anonyme (logOut refuse un client déjà anonyme).
          if (await sdk.isAnonymous()) {
            currentUserId = null;
            return null;
          }
          const info = await sdk.logOut();
          currentUserId = null;
          return toCustomerInfo(info);
        } catch {
          // Hors ligne : on réessaiera au prochain changement de session ou démarrage.
          return null;
        }
      };
      const next = identityQueue.then(run, run);
      identityQueue = next;
      return next;
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
  return service;
}

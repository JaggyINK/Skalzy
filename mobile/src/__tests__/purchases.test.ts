import type { PurchasesOffering, PurchasesPackage, PurchasesStoreProduct } from "react-native-purchases";

import { subscriptionDisclosure, WITHDRAWAL_WAIVER_TEXT, WITHDRAWAL_WAIVER_VERSION } from "../lib/legal";
import {
  createMockPurchases,
  PLANS,
  PRO_ENTITLEMENT,
  PURCHASE_MESSAGES,
  type PurchasesService,
  purchasesModeOf,
  selectPurchasesService,
  toCustomerInfo,
} from "../services/purchases";
import { createRevenueCatPurchases, type RevenueCatSdk } from "../services/purchases/revenuecat";
import { isProAt } from "../lib/pro";
import { runWithWaiver, type WaiverRecord } from "../lib/withdrawal";
import { purchaseWithWaiver, useConsent } from "../store/consentStore";

jest.mock("@react-native-async-storage/async-storage", () => jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 3, 12);

// --- Faux SDK RevenueCat ----------------------------------------------------------------------

type RcInfo = Parameters<typeof toCustomerInfo>[0];

function rcInfo(pro?: { productIdentifier: string; expirationDateMillis?: number | null }): RcInfo {
  const active = pro
    ? { skalzy_pro: { identifier: "skalzy_pro", isActive: true, productIdentifier: pro.productIdentifier, expirationDateMillis: pro.expirationDateMillis ?? null } }
    : {};
  return { entitlements: { all: active, active, verification: "NOT_REQUESTED" } } as unknown as RcInfo;
}

function product(identifier: string, price: number, priceString: string, extra: Partial<PurchasesStoreProduct> = {}) {
  return { identifier, price, priceString, pricePerMonthString: null, introPrice: null, ...extra } as unknown as PurchasesStoreProduct;
}

function pkg(packageType: "ANNUAL" | "MONTHLY", p: PurchasesStoreProduct) {
  return { identifier: `$rc_${packageType.toLowerCase()}`, packageType, product: p } as unknown as PurchasesPackage;
}

const annualProduct = product("app.skalzy.ios.pro.yearly", 59.99, "59,99 €", {
  pricePerMonthString: "5,00 €",
  introPrice: { price: 0, priceString: "0,00 €", cycles: 1, period: "P1W", periodUnit: "WEEK", periodNumberOfUnits: 1 },
} as Partial<PurchasesStoreProduct>);
const monthlyProduct = product("app.skalzy.ios.pro.monthly", 9.99, "9,99 €");
const offering = {
  identifier: "default",
  annual: pkg("ANNUAL", annualProduct),
  monthly: pkg("MONTHLY", monthlyProduct),
  availablePackages: [],
} as unknown as PurchasesOffering;

function fakeSdk(overrides: Partial<RevenueCatSdk> = {}) {
  const calls: string[] = [];
  const sdk: RevenueCatSdk = {
    configure: jest.fn((config) => void calls.push(`configure:${config.appUserID ?? "anonyme"}`)),
    getOfferings: jest.fn(async () => ({ current: offering, all: { default: offering } }) as never),
    getProducts: jest.fn(async () => [product("app.skalzy.ios.hearts5", 1.09, "1,09 €"), product("app.skalzy.ios.unlimited7d", 5.49, "5,49 €")]),
    purchasePackage: jest.fn(async () => ({ customerInfo: rcInfo({ productIdentifier: "app.skalzy.ios.pro.yearly" }) }) as never),
    purchaseStoreProduct: jest.fn(async () => ({ transaction: { transactionIdentifier: "tx-1" } }) as never),
    restorePurchases: jest.fn(async () => rcInfo() as never),
    getCustomerInfo: jest.fn(async () => rcInfo() as never),
    showManageSubscriptions: jest.fn(async () => undefined),
    checkTrialOrIntroductoryPriceEligibility: jest.fn(async () => ({})),
    logIn: jest.fn(async (id: string) => {
      calls.push(`logIn:${id}`);
      return { customerInfo: rcInfo({ productIdentifier: "app.skalzy.ios.pro.monthly" }) as never, created: false };
    }),
    logOut: jest.fn(async () => {
      calls.push("logOut");
      return rcInfo() as never;
    }),
    isAnonymous: jest.fn(async () => false),
    addCustomerInfoUpdateListener: jest.fn(),
    ...overrides,
  };
  return { sdk, calls };
}

const rcService = (sdk: RevenueCatSdk, opts: { userId?: string | null; native?: boolean } = {}) =>
  createRevenueCatPurchases({ apiKey: "test_abc", sdk, initialUserId: () => opts.userId ?? null, nativeStoreAvailable: opts.native ?? true });

// --- État Pro ---------------------------------------------------------------------------------

describe("état Pro : entitlement `skalzy_pro` OU pro_until", () => {
  it("lit l'entitlement pro de RevenueCat", () => {
    expect(toCustomerInfo(rcInfo())).toEqual({ proActive: false, activePlan: null, proExpiresAt: null });
    expect(toCustomerInfo(rcInfo({ productIdentifier: "app.skalzy.ios.pro.yearly", expirationDateMillis: NOW + DAY }))).toEqual({
      proActive: true,
      activePlan: "annual",
      proExpiresAt: NOW + DAY,
    });
    // Produit du Test Store : la formule se déduit de l'identifiant.
    expect(toCustomerInfo(rcInfo({ productIdentifier: "monthly_test" })).activePlan).toBe("monthly");
  });

  it("ignore un autre entitlement que pro", () => {
    const info = { entitlements: { all: {}, active: { premium: { isActive: true, productIdentifier: "x" } } } } as unknown as RcInfo;
    expect(toCustomerInfo(info).proActive).toBe(false);
  });

  it("combine abonnement et jours offerts par le parrainage", () => {
    const fromRc = (info: RcInfo) => toCustomerInfo(info).proActive;
    expect(isProAt({ proPurchased: fromRc(rcInfo({ productIdentifier: "app.skalzy.ios.pro.monthly" })), proUntil: null }, NOW)).toBe(true);
    expect(isProAt({ proPurchased: fromRc(rcInfo()), proUntil: NOW + 3 * DAY }, NOW)).toBe(true);
    expect(isProAt({ proPurchased: true, proUntil: NOW - DAY }, NOW)).toBe(true);
    expect(isProAt({ proPurchased: fromRc(rcInfo()), proUntil: NOW - 1 }, NOW)).toBe(false);
    expect(isProAt({ proPurchased: false, proUntil: null }, NOW)).toBe(false);
  });
});

// --- Choix de l'implémentation ------------------------------------------------------------------

describe("build de production sans clé RevenueCat", () => {
  it("jamais le mock (qui réussit tout) : aucun achat possible, rien n'est donné", async () => {
    const mock = createMockPurchases({ delayMs: 0 });
    const service = selectPurchasesService({ apiKey: undefined, revenueCat: jest.fn(), mock: () => mock, dev: false });
    expect(service.source).toBe("unavailable");
    expect((await service.purchase("annual")).ok).toBe(false);
    expect((await service.purchase("annual")).customer.proActive).toBe(false);
    expect((await service.purchaseConsumable("gems4000")).ok).toBe(false);
  });
});

describe("repli sur le mock sans clé RevenueCat", () => {
  const mock = createMockPurchases({ delayMs: 0 });
  const make = (apiKey: string | undefined) => {
    const revenueCat = jest.fn((): PurchasesService => ({ ...mock, source: "revenuecat" }));
    const service = selectPurchasesService({ apiKey, revenueCat, mock: () => mock, dev: true });
    return { service, revenueCat };
  };

  it("clé absente ou vide : mock, sans toucher au SDK", () => {
    for (const key of [undefined, "", "   "]) {
      const { service, revenueCat } = make(key);
      expect(service.source).toBe("mock");
      expect(revenueCat).not.toHaveBeenCalled();
    }
  });

  it("clé test_ présente : RevenueCat", () => {
    const { service, revenueCat } = make(" test_abc ");
    expect(service.source).toBe("revenuecat");
    expect(revenueCat).toHaveBeenCalledWith("test_abc");
  });

  it("le mock garde les prix du catalogue et n'a pas d'identité", async () => {
    expect((await mock.getPlans()).map((p) => [p.id, p.priceLabel, p.source])).toEqual([
      ["annual", "59,99 €/an", "fallback"],
      ["monthly", "9,99 €/mois", "fallback"],
    ]);
    expect(await mock.identify("user-1")).toBeNull();
  });
});

// --- RevenueCat (SDK simulé) --------------------------------------------------------------------

describe("couche RevenueCat", () => {
  it("offres de l'offering par défaut avec les prix localisés du store", async () => {
    const { sdk } = fakeSdk();
    const plans = await rcService(sdk).getPlans();
    expect(plans.map((p) => [p.id, p.priceLabel, p.monthlyEquivalentLabel, p.trialDays, p.savingsLabel, p.source])).toEqual([
      ["annual", "59,99 €/an", "≈ 5,00 €/mois", 7, "−50 %", "store"],
      ["monthly", "9,99 €/mois", undefined, undefined, undefined, "store"],
    ]);
  });

  it("prix codés en dur si l'offering est introuvable ou le réseau coupé", async () => {
    const { sdk } = fakeSdk({ getOfferings: jest.fn(async () => Promise.reject({ code: "10" })) });
    expect(await rcService(sdk).getPlans()).toEqual(PLANS.slice());
    const { sdk: empty } = fakeSdk({ getOfferings: jest.fn(async () => ({ current: null, all: {} }) as never) });
    expect(await rcService(empty).getPlans()).toEqual(PLANS.slice());
  });

  it("consommables via getProducts (prix du store, repli sinon)", async () => {
    const { sdk } = fakeSdk();
    const items = await rcService(sdk).getConsumables();
    expect(sdk.getProducts).toHaveBeenCalledWith(
      [
        "app.skalzy.ios.hearts5",
        "app.skalzy.ios.unlimited24h",
        "app.skalzy.ios.unlimited7d",
        "app.skalzy.ios.gems500",
        "app.skalzy.ios.gems1500",
        "app.skalzy.ios.gems4000",
      ],
      undefined,
    );
    expect(items.map((p) => p.priceLabel)).toEqual(["1,09 €", "3,99 €", "5,49 €", "0,99 €", "2,99 €", "6,99 €"]);
  });

  it("achat d'abonnement : succès, annulation, attente, réseau", async () => {
    const { sdk } = fakeSdk();
    const service = rcService(sdk);
    expect(await service.purchase("annual")).toMatchObject({ ok: true, customer: { proActive: true, activePlan: "annual" } });

    (sdk.purchasePackage as jest.Mock).mockRejectedValueOnce({ code: "1", userCancelled: true });
    expect(await service.purchase("annual")).toMatchObject({ ok: false, cancelled: true });
    (sdk.purchasePackage as jest.Mock).mockRejectedValueOnce({ code: "20", userCancelled: false });
    expect(await service.purchase("monthly")).toMatchObject({ ok: false, pending: true, message: PURCHASE_MESSAGES.pending });
    (sdk.purchasePackage as jest.Mock).mockRejectedValueOnce({ code: "35" });
    expect(await service.purchase("monthly")).toMatchObject({ ok: false, message: PURCHASE_MESSAGES.network });
  });

  it("Expo Go (mode aperçu) : achat terminé sans entitlement -> message vers les Outils de test", async () => {
    const { sdk } = fakeSdk({ purchasePackage: jest.fn(async () => ({ customerInfo: rcInfo() }) as never) });
    const result = await rcService(sdk, { native: false }).purchase("annual");
    expect(result).toMatchObject({ ok: false, preview: true, customer: { proActive: false } });
    expect(result.message).toBe("Dans Expo Go, les achats sont simulés : utilise “Outils de test → Activer Pro”");

    // Build natif : l'ancien message (paiement reçu, Pro pas encore actif) reste.
    const { sdk: nativeSdk } = fakeSdk({ purchasePackage: jest.fn(async () => ({ customerInfo: rcInfo() }) as never) });
    expect(await rcService(nativeSdk).purchase("annual")).toEqual({
      ok: false,
      message: PURCHASE_MESSAGES.notActivated,
      customer: { proActive: false, activePlan: null, proExpiresAt: null },
    });
  });

  it("mode des achats affiché dans les Outils de test", () => {
    expect(purchasesModeOf("mock", false)).toBe("simulé");
    expect(purchasesModeOf("mock", true)).toBe("simulé");
    expect(purchasesModeOf("revenuecat", true)).toBe("aperçu");
    expect(purchasesModeOf("revenuecat", false)).toBe("réel");
  });

  it("achat d'un pack : transaction renvoyée ; indisponible dans Expo Go", async () => {
    const { sdk } = fakeSdk();
    expect(await rcService(sdk).purchaseConsumable("hearts5")).toEqual({ ok: true, productId: "hearts5", transactionId: "tx-1" });

    const { sdk: goSdk } = fakeSdk();
    const go = rcService(goSdk, { native: false });
    expect(await go.purchaseConsumable("hearts5")).toEqual({ ok: false, message: PURCHASE_MESSAGES.unavailableInExpoGo, productId: "hearts5" });
    expect(goSdk.getProducts).not.toHaveBeenCalled();
  });

  it("restauration : droits relus, message en cas d'erreur", async () => {
    const { sdk } = fakeSdk();
    const service = rcService(sdk);
    expect(await service.restore()).toEqual({ customer: { proActive: false, activePlan: null, proExpiresAt: null } });
    (sdk.restorePurchases as jest.Mock).mockRejectedValueOnce({ code: "10" });
    expect(await service.restore()).toEqual({ customer: null, message: PURCHASE_MESSAGES.network });
  });

  it("configure avec l'id Supabase, puis logIn / logOut aux changements de session", async () => {
    const { sdk, calls } = fakeSdk();
    const service = rcService(sdk, { userId: "user-1" });
    expect(await service.identify("user-1")).toBeNull(); // déjà identifié au configure
    expect(await service.identify("user-2")).toMatchObject({ proActive: true, activePlan: "monthly" });
    expect(await service.identify(null)).toMatchObject({ proActive: false });
    (sdk.isAnonymous as jest.Mock).mockResolvedValueOnce(true);
    expect(await service.identify(null)).toBeNull();
    expect(calls).toEqual(["configure:user-1", "logIn:user-2", "logOut"]);
  });

  it("invité : configure anonyme, puis logIn à la connexion", async () => {
    const { sdk, calls } = fakeSdk();
    const service = rcService(sdk);
    expect(await service.identify(null)).toBeNull();
    await service.identify("user-1");
    expect(calls).toEqual(["configure:anonyme", "logIn:user-1"]);
  });

  it("1er identify : configure directement avec l'id Supabase", async () => {
    const { sdk, calls } = fakeSdk();
    expect(await rcService(sdk).identify("user-9")).toBeNull();
    expect(calls).toEqual(["configure:user-9"]);
  });
});

// --- Renonciation au droit de rétractation ------------------------------------------------------

describe("renonciation obligatoire avant achat", () => {
  it("bloque l'achat tant que la case n'est pas cochée", async () => {
    const record = jest.fn();
    const run = jest.fn(async () => "acheté");
    expect(await runWithWaiver({ accepted: false, productId: "app.skalzy.ios.hearts5", now: NOW }, record, run)).toEqual({ blocked: true });
    expect(run).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it("enregistre l'acceptation horodatée puis lance l'achat", async () => {
    const order: string[] = [];
    const record = jest.fn((entry: WaiverRecord) => void order.push(`record:${entry.acceptedAt}`));
    const run = jest.fn(async () => {
      order.push("achat");
      return "acheté";
    });
    const outcome = await runWithWaiver({ accepted: true, productId: "app.skalzy.ios.pro.yearly", now: NOW }, record, run);
    expect(outcome).toEqual({ blocked: false, result: "acheté" });
    expect(record).toHaveBeenCalledWith({ acceptedAt: NOW, productId: "app.skalzy.ios.pro.yearly", version: WITHDRAWAL_WAIVER_VERSION });
    expect(order).toEqual([`record:${NOW}`, "achat"]);
  });

  it("mémorise l'acceptation dans le store local", async () => {
    useConsent.setState({ waivers: [] });
    const blocked = await purchaseWithWaiver(false, "app.skalzy.ios.unlimited24h", async () => true);
    expect(blocked.blocked).toBe(true);
    expect(useConsent.getState().waivers).toHaveLength(0);
    await purchaseWithWaiver(true, "app.skalzy.ios.unlimited24h", async () => true);
    const [saved] = useConsent.getState().waivers;
    expect(saved).toMatchObject({ productId: "app.skalzy.ios.unlimited24h", version: WITHDRAWAL_WAIVER_VERSION });
    expect(typeof saved.acceptedAt).toBe("number");
  });

  it("textes légaux : article cité, renouvellement, résiliation, prix et durée", () => {
    expect(WITHDRAWAL_WAIVER_TEXT).toContain("L221-28 13°");
    const annual = subscriptionDisclosure(PLANS[0]);
    expect(annual).toContain("Essai gratuit de 7 jours, puis 59,99 €/an");
    expect(annual).toContain("renouvelé automatiquement");
    expect(annual).toContain("Abonnements");
    expect(subscriptionDisclosure(PLANS[1])).toContain("Abonnement de 1 mois");
  });
});

describe("entitlement RevenueCat", () => {
  it("lit l'identifiant réel du tableau de bord (skalzy_pro), pas son nom affiché", () => {
    expect(PRO_ENTITLEMENT).toBe("skalzy_pro");
  });
});

describe("gérer l'abonnement", () => {
  it("fenêtre native d'iOS ; false si elle échoue ou sans StoreKit (Expo Go) : la page web prend le relais", async () => {
    const { sdk } = fakeSdk();
    expect(await createRevenueCatPurchases({ apiKey: "appl_abc", sdk }).manageSubscriptions()).toBe(true);
    expect(sdk.showManageSubscriptions).toHaveBeenCalledTimes(1);

    const failing = fakeSdk({ showManageSubscriptions: jest.fn(async () => Promise.reject(new Error("indisponible"))) });
    expect(await createRevenueCatPurchases({ apiKey: "appl_abc", sdk: failing.sdk }).manageSubscriptions()).toBe(false);

    const expoGo = fakeSdk();
    expect(await createRevenueCatPurchases({ apiKey: "test_abc", sdk: expoGo.sdk, nativeStoreAvailable: false }).manageSubscriptions()).toBe(false);
    expect(expoGo.sdk.showManageSubscriptions).not.toHaveBeenCalled();
  });
});

describe("essai gratuit", () => {
  it("masqué si ce compte Apple l'a déjà utilisé (ou s'il n'y en a pas), gardé si l'éligibilité est inconnue", async () => {
    const { sdk } = fakeSdk({ checkTrialOrIntroductoryPriceEligibility: jest.fn(async () => ({ "app.skalzy.ios.pro.yearly": { status: 1 } })) });
    const plans = await createRevenueCatPurchases({ apiKey: "appl_abc", sdk }).getPlans();
    expect(plans.find((p) => p.id === "annual")?.trialDays).toBeUndefined();

    const unknown = fakeSdk({ checkTrialOrIntroductoryPriceEligibility: jest.fn(async () => ({ "app.skalzy.ios.pro.yearly": { status: 0 } })) });
    expect((await createRevenueCatPurchases({ apiKey: "appl_abc", sdk: unknown.sdk }).getPlans()).find((p) => p.id === "annual")?.trialDays).toBe(7);
  });
});

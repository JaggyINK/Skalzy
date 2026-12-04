// Démarrage dans Expo Go avec une clé App Store (`appl_…`) : le SDK RevenueCat refuse la configuration.
// Aucune promesse ne doit rester rejetée (« Uncaught (in promise) ») et les offres retombent sur le catalogue.
import { CONSUMABLES, PLANS } from "../services/purchases/catalog";
import { createRevenueCatPurchases, isKeyUsableWithoutNativeStore, type RevenueCatSdk } from "../services/purchases/revenuecat";

function sdkRejectingKey() {
  const fail = jest.fn(async () => {
    throw new Error("non configuré");
  });
  const sdk = {
    configure: jest.fn(() => {
      throw new Error("Invalid API key. The native store is not available when running inside Expo Go");
    }),
    getOfferings: fail,
    getProducts: fail,
    purchasePackage: fail,
    purchaseStoreProduct: fail,
    restorePurchases: fail,
    getCustomerInfo: fail,
    logIn: fail,
    logOut: fail,
    isAnonymous: jest.fn(async () => true),
    addCustomerInfoUpdateListener: jest.fn(),
  } as unknown as RevenueCatSdk;
  return sdk;
}

describe("RevenueCat : clé refusée au démarrage", () => {
  it("reconnaît les clés utilisables sans StoreKit (Test Store, Web Billing)", () => {
    expect(isKeyUsableWithoutNativeStore("test_abc")).toBe(true);
    expect(isKeyUsableWithoutNativeStore("rcb_abc")).toBe(true);
    expect(isKeyUsableWithoutNativeStore("appl_abc")).toBe(false);
  });

  it("Expo Go + clé appl_ : le SDK n'est jamais configuré, identify se résout, erreur signalée une fois", async () => {
    const sdk = sdkRejectingKey();
    const onConfigureError = jest.fn();
    const service = createRevenueCatPurchases({ apiKey: "appl_abc", sdk, nativeStoreAvailable: false, onConfigureError });

    await expect(service.identify(null)).resolves.toBeNull();
    await expect(service.identify("user-1")).resolves.toBeNull();
    await expect(service.getCustomerInfo()).resolves.toBeNull();
    await expect(service.getPlans()).resolves.toEqual(PLANS.slice());
    await expect(service.getConsumables()).resolves.toEqual(CONSUMABLES.slice());
    const purchase = await service.purchase("annual");
    expect(purchase.ok).toBe(false);

    expect(sdk.configure).not.toHaveBeenCalled();
    expect(onConfigureError).toHaveBeenCalledTimes(1);
    expect(String(onConfigureError.mock.calls[0][0])).toContain("Expo Go");
  });

  it("configure qui lève (clé invalide) : identify se résout quand même, sans nouvel essai", async () => {
    const sdk = sdkRejectingKey();
    const onConfigureError = jest.fn();
    const service = createRevenueCatPurchases({ apiKey: "appl_abc", sdk, nativeStoreAvailable: true, onConfigureError });

    await expect(service.identify("user-1")).resolves.toBeNull();
    await expect(service.getPlans()).resolves.toEqual(PLANS.slice());
    expect(sdk.configure).toHaveBeenCalledTimes(1);
    expect(onConfigureError).toHaveBeenCalledTimes(1);
    expect(sdk.addCustomerInfoUpdateListener).not.toHaveBeenCalled();
  });

  it("warnInDev : console.warn en développement uniquement", () => {
    jest.isolateModules(() => {
      jest.doMock("react-native-purchases", () => ({ __esModule: true, default: {}, PRODUCT_CATEGORY: { NON_SUBSCRIPTION: "NON_SUBSCRIPTION" } }));
      const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { warnInDev } = require("../services/purchases") as typeof import("../services/purchases");
      const g = globalThis as { __DEV__?: boolean };
      const previous = g.__DEV__;
      try {
        g.__DEV__ = true;
        warnInDev(new Error("Invalid API key"));
        expect(warn).toHaveBeenCalledWith(expect.stringContaining("Invalid API key"));
        warn.mockClear();
        g.__DEV__ = false;
        warnInDev(new Error("Invalid API key"));
        expect(warn).not.toHaveBeenCalled();
      } finally {
        g.__DEV__ = previous;
        warn.mockRestore();
      }
    });
  });
});

// Mock Jest de react-native-purchases (le vrai paquet charge purchases-js en ESM).
// Les tests de la couche d'achats injectent leur propre faux SDK (voir src/__tests__/purchases.test.ts).
export const PRODUCT_CATEGORY = { NON_SUBSCRIPTION: "NON_SUBSCRIPTION", SUBSCRIPTION: "SUBSCRIPTION", UNKNOWN: "UNKNOWN" } as const;

const Purchases = {
  configure: jest.fn(),
  getOfferings: jest.fn(async () => ({ current: null, all: {} })),
  getProducts: jest.fn(async () => []),
  purchasePackage: jest.fn(),
  purchaseStoreProduct: jest.fn(),
  restorePurchases: jest.fn(),
  getCustomerInfo: jest.fn(),
  logIn: jest.fn(),
  logOut: jest.fn(),
  isAnonymous: jest.fn(async () => true),
  addCustomerInfoUpdateListener: jest.fn(),
};

export default Purchases;

import { useEntitlements } from "../store/entitlementsStore";

jest.mock("@react-native-async-storage/async-storage", () => jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("../services/supabase/client", () => ({ supabase: null }));

describe("code de parrainage sans compte (ou hors ligne)", () => {
  it("le code est gardé pour le serveur, mais aucun jour de Pro n'est donné avant sa validation", async () => {
    const result = await useEntitlements.getState().redeemReferral("AAAAAA");
    expect(result.ok).toBe(true);
    expect(useEntitlements.getState().redeemedCode).toBe("AAAAAA");
    expect(useEntitlements.getState().proUntil).toBeNull();
  });
});

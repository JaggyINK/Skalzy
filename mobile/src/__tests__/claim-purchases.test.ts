// Achats faits en invité réclamés après logIn : Edge Function claim-purchases simulée
// (contrat de supabase/functions/claim-purchases/index.ts : 200 {delivered}, 401, 502, 503).
import { claimGuestPurchases, isGuestToAccount } from "../services/purchases/claim";
import { createFakeSupabase, type FakeSupabase } from "../test-utils/fakeSupabase";

const USER = "44444444-4444-4444-8444-444444444444";

function run(fake: FakeSupabase) {
  const resyncs: number[] = [];
  const promise = claimGuestPurchases({
    invoke: () => fake.client.functions.invoke("claim-purchases", { body: {} }),
    onDelivered: (count) => resyncs.push(count),
  });
  return { promise, resyncs };
}

describe("claim-purchases après le passage invité -> compte", () => {
  it("ne réclame qu'après un logIn réussi d'un invité vers un compte", () => {
    expect(isGuestToAccount(null, USER, true)).toBe(true);
    expect(isGuestToAccount(null, USER, false)).toBe(false); // logIn échoué (hors ligne)
    expect(isGuestToAccount("autre", USER, true)).toBe(false); // changement de compte
    expect(isGuestToAccount(USER, null, true)).toBe(false); // déconnexion
  });

  it("achats livrés : relit le solde une fois, sans rien envoyer d'autre que le JWT", async () => {
    const fake = createFakeSupabase(USER);
    fake.functionHandlers["claim-purchases"] = () => ({ status: 200, body: { delivered: 2 } });
    const { promise, resyncs } = run(fake);
    expect(await promise).toBe(2);
    expect(resyncs).toEqual([2]);
    expect(fake.functionCalls).toEqual([{ name: "claim-purchases", body: {} }]);
  });

  it("rien à livrer : pas de relecture", async () => {
    const fake = createFakeSupabase(USER);
    fake.functionHandlers["claim-purchases"] = () => ({ status: 200, body: { delivered: 0 } });
    const { promise, resyncs } = run(fake);
    expect(await promise).toBe(0);
    expect(resyncs).toEqual([]);
  });

  it.each([401, 429, 502, 503, 500])("erreur %i : silencieuse, aucune relecture, à retenter (null)", async (status) => {
    const fake = createFakeSupabase(USER);
    fake.functionHandlers["claim-purchases"] = () => ({ status, body: { error: "x" } });
    const { promise, resyncs } = run(fake);
    await expect(promise).resolves.toBeNull();
    expect(resyncs).toEqual([]);
  });

  it("hors ligne ou exception : silencieuse, à retenter (null)", async () => {
    const fake = createFakeSupabase(USER);
    fake.setOffline(true);
    await expect(run(fake).promise).resolves.toBeNull();
    await expect(
      claimGuestPurchases({ invoke: () => Promise.reject(new Error("boom")), onDelivered: () => undefined }),
    ).resolves.toBeNull();
  });
});

import { REDEEM_ERROR_TEXT, type RedeemError } from "../lib/referral";
import { createServerReferralService, REDEEM_STATUS_ERRORS, redeemResponseToResult } from "../services/referrals";
import { createFakeSupabase } from "../test-utils/fakeSupabase";

const USER = "22222222-2222-2222-2222-222222222222";

describe("parrainage serveur : les 6 statuts de redeem_referral", () => {
  const cases: [string, RedeemError][] = [
    ["code_invalide", "unknown_code"],
    ["deja_utilise", "already_redeemed"],
    ["propre_code", "own_code"],
    ["trop_tard", "too_late"],
    ["croise", "crossed"],
  ];

  it("ok : code validé, jours et fin du Pro renvoyés par le serveur", async () => {
    const fake = createFakeSupabase(USER);
    fake.rpcResponses.redeem_referral = {
      data: { status: "ok", code: "K7PQ2M", bonus_days: 3, pro_until: "2026-12-06T12:00:00+00:00" },
      error: null,
    };
    const service = createServerReferralService(fake.client, () => USER);
    const result = await service.redeem({ code: " k7pq-2m ", ownCode: "ZZZZZZ", alreadyRedeemed: false });
    expect(result).toEqual({ ok: true, code: "K7PQ2M", bonusDays: 3, proUntil: Date.parse("2026-12-06T12:00:00Z"), verified: true });
    // Code normalisé avant l'appel.
    expect(fake.rpcCalls).toEqual([{ fn: "redeem_referral", args: { code: "K7PQ2M" } }]);
  });

  it.each(cases)("%s -> %s, avec un message clair", async (status, error) => {
    const fake = createFakeSupabase(USER);
    fake.rpcResponses.redeem_referral = { data: { status }, error: null };
    const result = await createServerReferralService(fake.client, () => USER).redeem({ code: "K7PQ2M", ownCode: "", alreadyRedeemed: false });
    expect(result).toEqual({ ok: false, error });
    expect(REDEEM_ERROR_TEXT[error].length).toBeGreaterThan(10);
  });

  it("chaque statut d'erreur a son propre message", () => {
    const messages = Object.values(REDEEM_STATUS_ERRORS).map((e) => REDEEM_ERROR_TEXT[e]);
    expect(new Set(messages).size).toBe(Object.keys(REDEEM_STATUS_ERRORS).length);
    expect(REDEEM_STATUS_ERRORS.email_non_confirme).toBe("unconfirmed");
    expect(REDEEM_ERROR_TEXT.too_late).toMatch(/7 jours/);
    expect(REDEEM_ERROR_TEXT.crossed).toMatch(/l'un l'autre/);
  });

  it("hors ligne -> erreur réseau (le code sera revalidé plus tard)", async () => {
    const fake = createFakeSupabase(USER);
    fake.setOffline(true);
    const result = await createServerReferralService(fake.client, () => USER).redeem({ code: "K7PQ2M", ownCode: "", alreadyRedeemed: false });
    expect(result).toEqual({ ok: false, error: "network" });
  });

  it("statut inconnu ou RPC absente -> erreur serveur générique", async () => {
    expect(redeemResponseToResult({ status: "nouveau_statut" }, "K7PQ2M")).toEqual({ ok: false, error: "server" });
    expect(redeemResponseToResult(null, "K7PQ2M")).toEqual({ ok: false, error: "server" });
    const fake = createFakeSupabase(USER); // aucune réponse configurée = fonction absente du schéma
    const result = await createServerReferralService(fake.client, () => USER).redeem({ code: "K7PQ2M", ownCode: "", alreadyRedeemed: false });
    expect(result).toEqual({ ok: false, error: "server" });
  });

  it("nombre de filleuls lu dans referrals (parrain = moi)", async () => {
    const fake = createFakeSupabase(USER);
    fake.tables.referrals.push(
      { id: 1, referrer_id: USER, referee_id: "a" },
      { id: 2, referrer_id: USER, referee_id: "b" },
      { id: 3, referrer_id: "c", referee_id: USER },
    );
    expect(await createServerReferralService(fake.client, () => USER).getStats("")).toEqual({ referrals: 2 });
  });
});

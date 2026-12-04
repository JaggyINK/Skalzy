// Tests des règles pures de claim-purchases, exécutables sans Deno :
//   node --test supabase/functions/_tests/claim-purchases.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bearerToken,
  extractPurchases,
  ledgerKeysOf,
  type LedgerRow,
  selectClaimable,
  subscriberUrl,
} from "../claim-purchases/logic.ts";

const USER = "6f1c2a9e-1111-4222-8333-944455556666";
const OTHER = "7a2d3b0f-2222-4333-8444-a55566667777";
const ANON = "$RCAnonymousID:abc123";

/** Réponse RevenueCat v1 GET /subscribers/{id} (format documenté, store_transaction_id en nombre ou texte). */
const rcResponse = {
  request_date: "2026-12-04T10:00:00Z",
  subscriber: {
    original_app_user_id: ANON,
    non_subscriptions: {
      "app.skalzy.ios.gems1500": [
        { id: "cadba0c81b", is_sandbox: false, purchase_date: "2026-12-04T09:00:00Z", store: "app_store", store_transaction_id: 2000000123 },
      ],
      "app.skalzy.ios.hearts5": [
        { id: "aa11", purchase_date: "2026-12-04T09:01:00Z", store: "app_store", store_transaction_id: "2000000124" },
        { id: "aa12", purchase_date: "2026-12-04T09:01:00Z", store: "app_store", store_transaction_id: "2000000124" },
        { id: "aa13", purchase_date: "2026-12-04T09:02:00Z", store: "app_store" },
      ],
      "app.inconnu": [{ id: "x", store_transaction_id: "999" }],
    },
    subscriptions: { "app.skalzy.ios.pro.monthly": { store_transaction_id: "555" } },
  },
};

const pending = (transaction_id: string, rc_ids: string[] = [ANON]): LedgerRow => ({
  transaction_id, user_id: null, applied_at: null, rc_ids,
});

test("URL RevenueCat : UUID du compte seulement, encodé", () => {
  assert.equal(subscriberUrl(USER), `https://api.revenuecat.com/v1/subscribers/${USER}`);
  assert.throws(() => subscriberUrl("$RCAnonymousID:x"));
  assert.throws(() => subscriberUrl("../projects"));
});

test("jeton Bearer obligatoire", () => {
  assert.equal(bearerToken("Bearer abc.def"), "abc.def");
  assert.equal(bearerToken("bearer   abc"), "abc");
  assert.equal(bearerToken("abc"), null);
  assert.equal(bearerToken("Bearer "), null);
  assert.equal(bearerToken(null), null);
});

test("extraction : packs seulement, store_transaction_id en texte, sans doublon ni transaction vide", () => {
  const { rcIds, transactions } = extractPurchases(rcResponse);
  assert.deepEqual(rcIds, [ANON]);
  assert.deepEqual(transactions, [
    { productId: "app.skalzy.ios.gems1500", rcId: "cadba0c81b", storeTransactionId: "2000000123", purchaseDate: "2026-12-04T09:00:00Z" },
    { productId: "app.skalzy.ios.hearts5", rcId: "aa11", storeTransactionId: "2000000124", purchaseDate: "2026-12-04T09:01:00Z" },
  ]);
  assert.deepEqual(ledgerKeysOf(transactions), ["2000000123", "CANCELLATION:2000000123", "2000000124", "CANCELLATION:2000000124"]);
});

test("extraction : alias lus s'ils sont présents ; réponse vide ou invalide = rien", () => {
  const withAliases = extractPurchases({ subscriber: { original_app_user_id: ANON, aliases: [ANON, USER, ""], non_subscriptions: {} } });
  assert.deepEqual(withAliases.rcIds, [ANON, USER]);
  for (const body of [null, {}, { subscriber: null }, { subscriber: { non_subscriptions: "x" } }, "texte"]) {
    assert.deepEqual(extractPurchases(body).transactions, []);
  }
});

test("croisement : seules les lignes en attente prouvées par RevenueCat sont réclamées", () => {
  const { transactions } = extractPurchases(rcResponse);
  const rows: LedgerRow[] = [
    pending("2000000123"),
    pending("CANCELLATION:2000000124"),
  ];
  assert.deepEqual(selectClaimable(USER, transactions, rows), ["2000000123", "2000000124"]);
});

test("croisement : transaction inconnue de RevenueCat (autre invité non relié) = aucun effet", () => {
  const { transactions } = extractPurchases(rcResponse);
  assert.deepEqual(selectClaimable(USER, transactions, [pending("3000000999", ["$RCAnonymousID:autre"])]), []);
  assert.deepEqual(selectClaimable(USER, [], [pending("2000000123")]), []);
});

test("croisement : achat rattaché à un autre compte Supabase = refusé", () => {
  const { transactions } = extractPurchases(rcResponse);
  assert.deepEqual(selectClaimable(USER, transactions, [pending("2000000123", [ANON, OTHER])]), []);
  assert.deepEqual(selectClaimable(USER, transactions, [pending("2000000123", [ANON, USER])]), ["2000000123"]);
});

test("idempotence : une ligne déjà livrée n'est plus jamais réclamée", () => {
  const { transactions } = extractPurchases(rcResponse);
  const delivered: LedgerRow = { transaction_id: "2000000123", user_id: USER, applied_at: "2026-12-04T09:05:00Z", rc_ids: [ANON] };
  const appliedElsewhere: LedgerRow = { transaction_id: "2000000124", user_id: null, applied_at: "2026-12-04T09:05:00Z", rc_ids: [ANON] };
  assert.deepEqual(selectClaimable(USER, transactions, [delivered, appliedElsewhere]), []);
});

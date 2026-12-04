// Tests des règles pures des Edge Functions, exécutables sans Deno :
//   node --test supabase/functions/_tests/edge-logic.test.ts
// (Node ≥ 22.18 / 24 : les fichiers .ts sont lus directement, types effacés.)
// Le dossier commence par « _ » : la CLI Supabase ne le déploie pas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { isAuthorized, pickUserId, planEvent, planTransfer, safeEqual } from "../revenuecat-webhook/logic.ts";
import {
  clientSecretParts,
  createAppleClientSecret,
  decideDeletion,
  isAppleUser,
  pemToPkcs8,
  revokeRequestBody,
  tokenRequestBody,
} from "../delete-account/logic.ts";

const USER = "6f1c2a9e-1111-4222-8333-944455556666";
const SECRET = "un-secret-de-test-assez-long";

// ---------------------------------------------------------------------------
// revenuecat-webhook
// ---------------------------------------------------------------------------

test("autorisation : Bearer ou secret seul, rien d'autre", () => {
  assert.equal(isAuthorized(`Bearer ${SECRET}`, SECRET), true);
  assert.equal(isAuthorized(`bearer   ${SECRET}`, SECRET), true);
  assert.equal(isAuthorized(SECRET, SECRET), true);
  assert.equal(isAuthorized(`Bearer ${SECRET}x`, SECRET), false);
  assert.equal(isAuthorized("Bearer ", SECRET), false);
  assert.equal(isAuthorized(null, SECRET), false);
  assert.equal(isAuthorized(SECRET, ""), false, "secret non configuré = refus");
  assert.equal(isAuthorized("court", "court"), false, "secret trop court refusé");
  assert.equal(safeEqual("abc", "abd"), false);
  assert.equal(safeEqual("abc", "abc"), true);
});

test("pack de vies : +5, clé = transaction_id", () => {
  for (const [product, lives] of [["app.skalzy.ios.hearts5", 5]] as const) {
    const plan = planEvent({
      id: "evt", type: "NON_RENEWING_PURCHASE", app_user_id: USER, product_id: product,
      transaction_id: "2000000123", purchased_at_ms: 1764800000000, environment: "PRODUCTION",
    });
    assert.equal(plan.action, "apply");
    if (plan.action !== "apply") return;
    assert.deepEqual(plan.write.p_effect, { extra_lives: lives });
    assert.equal(plan.write.p_ledger_key, "2000000123");
    assert.equal(plan.write.p_app_user_id, USER);
    assert.equal(plan.write.p_environment, "PRODUCTION");
    assert.equal(plan.write.p_purchased_at, new Date(1764800000000).toISOString());
  }
});

test("vies illimitées : 24 h et 7 j en secondes, INITIAL_PURCHASE accepté aussi", () => {
  const p24 = planEvent({ type: "INITIAL_PURCHASE", app_user_id: USER, product_id: "app.skalzy.ios.unlimited24h", transaction_id: "t1" });
  const p7 = planEvent({ type: "NON_RENEWING_PURCHASE", app_user_id: USER, product_id: "app.skalzy.ios.unlimited7d", transaction_id: "t2", environment: "SANDBOX" });
  assert.ok(p24.action === "apply" && p24.write.p_effect.energy_seconds === 86400);
  assert.ok(p7.action === "apply" && p7.write.p_effect.energy_seconds === 604800 && p7.write.p_environment === "SANDBOX");
});

test("remboursement d'un pack : effet inverse, clé distincte de l'achat", () => {
  const plan = planEvent({
    id: "evt-c", type: "CANCELLATION", app_user_id: USER, product_id: "app.skalzy.ios.hearts5",
    transaction_id: "t9", cancel_reason: "CUSTOMER_SUPPORT",
  });
  assert.ok(plan.action === "apply");
  if (plan.action !== "apply") return;
  assert.equal(plan.write.p_ledger_key, "CANCELLATION:t9");
  assert.equal(plan.write.p_effect.extra_lives, -5);
  assert.equal(plan.write.p_effect.cancel_reason, "CUSTOMER_SUPPORT");
});

test("packs de gemmes : +500 / +1 500 / +4 000, clé = transaction_id, rien d'autre", () => {
  for (const [product, gems] of [
    ["app.skalzy.ios.gems500", 500], ["app.skalzy.ios.gems1500", 1500], ["app.skalzy.ios.gems4000", 4000],
  ] as const) {
    for (const type of ["NON_RENEWING_PURCHASE", "INITIAL_PURCHASE"]) {
      const plan = planEvent({
        id: `evt-${type}`, type, app_user_id: USER, product_id: product,
        transaction_id: "2000000777", purchased_at_ms: 1764800000000, environment: "PRODUCTION",
      });
      assert.ok(plan.action === "apply", `${product} ${type}`);
      if (plan.action !== "apply") return;
      assert.deepEqual(plan.write.p_effect, { gems }, `${product} ${type}`);
      assert.equal(plan.write.p_ledger_key, "2000000777", "clé = transaction_id, pas l'id de l'événement");
      assert.equal(plan.write.p_product_id, product);
    }
  }
});

test("packs de gemmes : idempotence par transaction_id (webhook rejoué = même clé)", () => {
  const event = { type: "NON_RENEWING_PURCHASE", app_user_id: USER, product_id: "app.skalzy.ios.gems1500", transaction_id: "tx-g" };
  const a = planEvent({ ...event, id: "envoi-1" });
  const b = planEvent({ ...event, id: "envoi-2-rejoue" });
  assert.ok(a.action === "apply" && b.action === "apply");
  if (a.action !== "apply" || b.action !== "apply") return;
  assert.equal(a.write.p_ledger_key, b.write.p_ledger_key, "même transaction = même clé unique au registre");
  assert.equal(planEvent({ ...event, transaction_id: undefined }).action, "ignore", "sans transaction_id : ignoré");
});

test("packs de gemmes : remboursement = gemmes retirées, clé distincte de l'achat", () => {
  const plan = planEvent({
    id: "evt-g", type: "CANCELLATION", app_user_id: USER, product_id: "app.skalzy.ios.gems4000",
    transaction_id: "tx-g4", cancel_reason: "CUSTOMER_SUPPORT",
  });
  assert.ok(plan.action === "apply");
  if (plan.action !== "apply") return;
  assert.equal(plan.write.p_ledger_key, "CANCELLATION:tx-g4");
  assert.deepEqual(plan.write.p_effect, { gems: -4000, cancel_reason: "CUSTOMER_SUPPORT" });
  const replay = planEvent({ id: "evt-g-bis", type: "CANCELLATION", app_user_id: USER, product_id: "app.skalzy.ios.gems4000", transaction_id: "tx-g4" });
  assert.ok(replay.action === "apply" && replay.write.p_ledger_key === "CANCELLATION:tx-g4", "remboursement rejoué : même clé");
});

test("15 vies abandonné : plus de crédit, gardé au registre comme produit inconnu", () => {
  const plan = planEvent({ id: "e15", type: "NON_RENEWING_PURCHASE", app_user_id: USER, product_id: "app.skalzy.ios.hearts15", transaction_id: "t15" });
  assert.ok(plan.action === "apply" && plan.write.p_effect.note === "produit_inconnu" && plan.write.p_effect.extra_lives === undefined);
});

test("abonnement Pro : registre seulement, jamais de vies, de gemmes ni pro_until", () => {
  const cases = [
    { type: "INITIAL_PURCHASE", key: "tx-pro" },
    { type: "RENEWAL", key: "tx-pro" },
    { type: "CANCELLATION", key: "CANCELLATION:evt-pro" },
    { type: "EXPIRATION", key: "EXPIRATION:evt-pro" },
    { type: "PRODUCT_CHANGE", key: "PRODUCT_CHANGE:evt-pro" },
  ];
  for (const c of cases) {
    const plan = planEvent({
      id: "evt-pro", type: c.type, app_user_id: USER, product_id: "app.skalzy.ios.pro.monthly",
      new_product_id: "app.skalzy.ios.pro.yearly", transaction_id: "tx-pro", expiration_at_ms: 1767000000000,
    });
    assert.ok(plan.action === "apply", c.type);
    if (plan.action !== "apply") return;
    assert.equal(plan.write.p_ledger_key, c.key, c.type);
    assert.equal(plan.write.p_effect.pro, "revenuecat");
    assert.equal(plan.write.p_effect.extra_lives, undefined);
    assert.equal(plan.write.p_effect.energy_seconds, undefined);
    assert.equal(plan.write.p_effect.gems, undefined);
    assert.equal(plan.write.p_effect.expires_at, new Date(1767000000000).toISOString());
    assert.equal(plan.write.p_effect.new_product_id, c.type === "PRODUCT_CHANGE" ? "app.skalzy.ios.pro.yearly" : undefined);
  }
});

test("événements ignorés (200 sans écriture)", () => {
  for (const type of ["TEST", "TRANSFER", "BILLING_ISSUE", "SUBSCRIBER_ALIAS", undefined]) {
    assert.equal(planEvent({ type, app_user_id: USER, product_id: "app.skalzy.ios.hearts5" }).action, "ignore", String(type));
  }
  assert.equal(planEvent(null).action, "ignore");
  assert.equal(planEvent({ type: "NON_RENEWING_PURCHASE", app_user_id: USER }).action, "ignore", "sans produit");
  assert.equal(planEvent({ type: "NON_RENEWING_PURCHASE", app_user_id: USER, product_id: "app.skalzy.ios.hearts5" }).action,
    "ignore", "pack sans transaction : impossible de garantir l'idempotence");
});

test("produit inconnu : gardé au registre sans effet", () => {
  const plan = planEvent({ id: "e", type: "NON_RENEWING_PURCHASE", app_user_id: USER, product_id: "app.autre", transaction_id: "x" });
  assert.ok(plan.action === "apply" && plan.write.p_effect.note === "produit_inconnu" && plan.write.p_ledger_key === "NON_RENEWING_PURCHASE:e");
});

test("id Supabase retrouvé parmi les alias (achat fait en invité puis connecté)", () => {
  assert.equal(pickUserId({ app_user_id: "$RCAnonymousID:abc", aliases: ["$RCAnonymousID:abc", USER] }), USER);
  assert.equal(pickUserId({ app_user_id: "$RCAnonymousID:abc" }), "$RCAnonymousID:abc");
});

const ANON = "$RCAnonymousID:8b1f0c2d4e";

test("achat d'un invité : écrit au registre avec l'id anonyme (le serveur le garde en attente)", () => {
  const plan = planEvent({
    id: "evt-anon", type: "NON_RENEWING_PURCHASE", app_user_id: ANON, original_app_user_id: ANON, aliases: [ANON],
    product_id: "app.skalzy.ios.gems1500", transaction_id: "tx-anon", environment: "PRODUCTION",
  });
  assert.ok(plan.action === "apply");
  if (plan.action !== "apply") return;
  assert.equal(plan.write.p_app_user_id, ANON, "pas de compte : id anonyme transmis tel quel");
  assert.equal(plan.write.p_ledger_key, "tx-anon", "clé = transaction : livraison unique plus tard");
  assert.deepEqual(plan.write.p_effect, { gems: 1500 });
});

test("connexion rapide puis webhook en retard : l'alias Supabase fait livrer directement au compte", () => {
  const plan = planEvent({
    type: "NON_RENEWING_PURCHASE", app_user_id: ANON, original_app_user_id: ANON, aliases: [ANON, USER],
    product_id: "app.skalzy.ios.hearts5", transaction_id: "tx-late",
  });
  assert.ok(plan.action === "apply" && plan.write.p_app_user_id === USER && plan.write.p_ledger_key === "tx-late");
});

test("TRANSFER invité -> compte : RPC de transfert, ids nettoyés, clé = id de l'événement", () => {
  const plan = planEvent({
    id: "evt-tr", type: "TRANSFER", transferred_from: [ANON, ANON, ""], transferred_to: [USER], environment: "PRODUCTION",
  });
  assert.equal(plan.action, "transfer");
  if (plan.action !== "transfer") return;
  assert.deepEqual(plan.write, { p_event_key: "evt-tr", p_from: [ANON], p_to: [USER], p_environment: "PRODUCTION" });
  // Rejoué : même clé (le serveur ne trouve plus rien en attente, aucun double crédit).
  const replay = planTransfer({ id: "evt-tr", type: "TRANSFER", transferred_from: [ANON], transferred_to: [USER] });
  assert.ok(replay.action === "transfer" && replay.write.p_event_key === "evt-tr" && replay.write.p_environment === "SANDBOX");
  const noId = planTransfer({ type: "TRANSFER", transferred_from: [ANON], transferred_to: [USER] });
  assert.ok(noId.action === "transfer" && noId.write.p_event_key === `${ANON}>${USER}`, "sans id : clé stable");
});

test("TRANSFER sans compte Supabase ou incomplet : ignoré (200)", () => {
  assert.deepEqual(planEvent({ type: "TRANSFER", transferred_from: [ANON], transferred_to: ["$RCAnonymousID:autre"] }),
    { action: "ignore", reason: "transfert_sans_compte" });
  assert.deepEqual(planEvent({ type: "TRANSFER", transferred_from: [], transferred_to: [USER] }),
    { action: "ignore", reason: "transfert_vide" });
  assert.deepEqual(planEvent({ type: "TRANSFER" }), { action: "ignore", reason: "transfert_vide" });
});

test("remboursement après transfert : retrait sur le compte (id Supabase parmi les alias)", () => {
  const plan = planEvent({
    type: "CANCELLATION", app_user_id: ANON, aliases: [ANON, USER], product_id: "app.skalzy.ios.gems500", transaction_id: "tx-anon",
  });
  assert.ok(plan.action === "apply");
  if (plan.action !== "apply") return;
  assert.equal(plan.write.p_app_user_id, USER);
  assert.equal(plan.write.p_ledger_key, "CANCELLATION:tx-anon");
  assert.equal(plan.write.p_effect.gems, -500);
});

// ---------------------------------------------------------------------------
// delete-account
// ---------------------------------------------------------------------------

test("décision : email -> suppression ; Apple -> code requis, révocation, ou force", () => {
  const email = { app_metadata: { provider: "email", providers: ["email"] } };
  const apple = { app_metadata: { provider: "email", providers: ["email", "apple"] } };
  assert.equal(isAppleUser(email), false);
  assert.equal(isAppleUser(apple), true);
  assert.equal(isAppleUser({ identities: [{ provider: "apple" }] }), true);
  assert.deepEqual(decideDeletion(email, {}), { step: "delete_only" });
  assert.deepEqual(decideDeletion(apple, {}), { step: "need_apple_code" });
  assert.deepEqual(decideDeletion(apple, { authorization_code: " c0de " }), { step: "revoke_then_delete", code: "c0de" });
  assert.deepEqual(decideDeletion(apple, { force: true }), { step: "delete_without_revoke", reason: "code_absent" });
  assert.deepEqual(decideDeletion(apple, { force: "true" }), { step: "need_apple_code" }, "force strictement booléen");
});

test("corps des requêtes Apple", () => {
  const t = tokenRequestBody("app.skalzy.ios", "s", "c");
  assert.equal(t.get("grant_type"), "authorization_code");
  assert.equal(t.get("code"), "c");
  const r = revokeRequestBody("app.skalzy.ios", "s", "rt", "refresh_token");
  assert.equal(r.get("token_type_hint"), "refresh_token");
  assert.equal(r.get("client_id"), "app.skalzy.ios");
});

test("client secret Apple : JWT ES256 valide, signé par la clé .p8", async () => {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const der = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
  const b64 = Buffer.from(der).toString("base64").match(/.{1,64}/g)!.join("\n");
  const pem = `-----BEGIN PRIVATE KEY-----\n${b64}\n-----END PRIVATE KEY-----`;
  assert.deepEqual(pemToPkcs8(pem.replace(/\n/g, "\\n")), der, "accepte les \\n littéraux");

  const cfg = { teamId: "TEAM123456", keyId: "KEY1234567", privateKey: pem, clientId: "app.skalzy.ios" };
  const jwt = await createAppleClientSecret(cfg, 1764800000);
  const [h, p, s] = jwt.split(".");
  const decode = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
  assert.deepEqual(decode(h), { alg: "ES256", kid: "KEY1234567", typ: "JWT" });
  assert.deepEqual(decode(p), clientSecretParts(cfg, 1764800000).payload);
  assert.equal(decode(p).aud, "https://appleid.apple.com");
  assert.equal(decode(p).sub, "app.skalzy.ios");
  assert.equal(decode(p).exp - decode(p).iat, 300);

  const signature = Buffer.from(s, "base64url");
  assert.equal(signature.length, 64, "signature JOSE r||s");
  const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pair.publicKey, signature,
    new TextEncoder().encode(`${h}.${p}`));
  assert.equal(ok, true, "signature vérifiée avec la clé publique");

  await assert.rejects(createAppleClientSecret({ ...cfg, keyId: "" }), /APPLE|keyId/);
});

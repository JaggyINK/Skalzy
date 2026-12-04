// Règles pures de claim-purchases (aucune dépendance Deno ni réseau) :
// lecture de la réponse « GET /v1/subscribers/{app_user_id} » de RevenueCat, puis croisement des
// transactions prouvées avec les achats « en attente » du registre (migrations 0004 et 0005).
// Testé avec Node (supabase/functions/_tests).
import { PRODUCTS } from "../revenuecat-webhook/logic.ts";

export const REVENUECAT_API = "https://api.revenuecat.com/v1";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

/** URL de l'API REST RevenueCat v1 pour ce client (l'UUID vient du JWT, jamais du corps). */
export function subscriberUrl(userId: string): string {
  if (!isUuid(userId)) throw new Error("identifiant de compte invalide");
  return `${REVENUECAT_API}/subscribers/${encodeURIComponent(userId)}`;
}

/** Achat ponctuel renvoyé par RevenueCat (subscriber.non_subscriptions[product_id][]). */
export type ProvenTransaction = {
  productId: string;
  /** Id interne RevenueCat de l'achat (« id »). */
  rcId: string;
  /** Id de transaction App Store (« store_transaction_id ») = clé transaction_id du registre. */
  storeTransactionId: string;
  purchaseDate: string | null;
};

export type SubscriberPurchases = {
  /** original_app_user_id + alias éventuels (non documentés en v1, lus s'ils sont présents). */
  rcIds: string[];
  transactions: ProvenTransaction[];
};

const text = (value: unknown): string =>
  typeof value === "string" ? value.trim() : typeof value === "number" && Number.isFinite(value) ? String(value) : "";

/**
 * Réponse RevenueCat v1 -> transactions des packs (consommables) de ce client.
 * Format : { subscriber: { original_app_user_id, non_subscriptions: { <product_id>: [ { id,
 * store_transaction_id, purchase_date, store, is_sandbox } ] } } }. store_transaction_id peut être
 * un nombre : converti en texte. Les abonnements (Pro) et les produits inconnus sont ignorés.
 */
export function extractPurchases(body: unknown): SubscriberPurchases {
  const subscriber = (body as { subscriber?: Record<string, unknown> } | null)?.subscriber;
  if (!subscriber || typeof subscriber !== "object") return { rcIds: [], transactions: [] };

  const ids = [text(subscriber.original_app_user_id)];
  if (Array.isArray(subscriber.aliases)) ids.push(...subscriber.aliases.map(text));
  const rcIds = [...new Set(ids.filter(Boolean))];

  const transactions: ProvenTransaction[] = [];
  const seen = new Set<string>();
  const all = subscriber.non_subscriptions;
  if (all && typeof all === "object") {
    for (const [productId, list] of Object.entries(all as Record<string, unknown>)) {
      if (PRODUCTS[productId]?.kind !== "consumable" || !Array.isArray(list)) continue;
      for (const item of list as Record<string, unknown>[]) {
        const storeTransactionId = text(item?.store_transaction_id);
        if (!storeTransactionId || seen.has(storeTransactionId)) continue;
        seen.add(storeTransactionId);
        transactions.push({
          productId,
          rcId: text(item?.id),
          storeTransactionId,
          purchaseDate: text(item?.purchase_date) || null,
        });
      }
    }
  }
  return { rcIds, transactions };
}

/** Clés du registre à lire : achat (= store_transaction_id) et son éventuel remboursement. */
export const ledgerKeysOf = (transactions: readonly ProvenTransaction[]): string[] =>
  transactions.flatMap((t) => [t.storeTransactionId, `CANCELLATION:${t.storeTransactionId}`]);

/** Ligne du registre (purchases_ledger) utile au croisement. */
export type LedgerRow = {
  transaction_id: string;
  user_id: string | null;
  applied_at: string | null;
  rc_ids: string[] | null;
};

/**
 * Transactions prouvées ∩ lignes en attente -> store_transaction_id à réclamer.
 * Mêmes règles que la RPC claim_revenuecat_purchases (qui les revérifie dans la transaction SQL) :
 * ligne en attente (user_id et applied_at null), transaction renvoyée par RevenueCat pour ce compte,
 * aucun AUTRE compte Supabase parmi ses identifiants. Déjà livrée ou inconnue : ignorée.
 */
export function selectClaimable(
  userId: string,
  transactions: readonly ProvenTransaction[],
  rows: readonly LedgerRow[],
): string[] {
  const proven = new Set(transactions.map((t) => t.storeTransactionId));
  const out = new Set<string>();
  for (const row of rows) {
    if (row.user_id !== null || row.applied_at !== null) continue;
    const tx = row.transaction_id.startsWith("CANCELLATION:")
      ? row.transaction_id.slice("CANCELLATION:".length)
      : row.transaction_id;
    if (!proven.has(tx)) continue;
    if ((row.rc_ids ?? []).some((id) => isUuid(id) && id.toLowerCase() !== userId.toLowerCase())) continue;
    out.add(tx);
  }
  return [...out];
}

/** Jeton du header Authorization (« Bearer <jwt> »), ou null. */
export function bearerToken(header: string | null | undefined): string | null {
  const match = /^bearer\s+(\S+)\s*$/i.exec(header?.trim() ?? "");
  return match ? match[1] : null;
}

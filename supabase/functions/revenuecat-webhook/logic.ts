// Règles pures du webhook RevenueCat (aucune dépendance Deno ni réseau) :
// vérification du header d'autorisation et traduction d'un événement en écriture
// pour apply_revenuecat_event (migrations 0002 à 0004) ou apply_revenuecat_transfer (migration 0004).
// Testé avec Node (supabase/functions/_tests).

// extra_lives : vies ajoutées au stock · energy_seconds : durée de vies illimitées
// (colonne historique profiles.energy_until) · gems : gemmes créditées (migration 0003).
export type ProductEffect = { extra_lives?: number; energy_seconds?: number; gems?: number };

export type ProductDef =
  | { kind: "consumable"; effect: ProductEffect }
  | { kind: "subscription" };

// « hearts15 » (15 vies) a été abandonné avant toute soumission à Apple : aucun achat réel
// ne peut exister. Retiré de la table ; un événement égaré serait gardé au registre
// comme « produit_inconnu », sans effet.
export const PRODUCTS: Readonly<Record<string, ProductDef>> = {
  "app.skalzy.ios.hearts5": { kind: "consumable", effect: { extra_lives: 5 } },
  "app.skalzy.ios.unlimited24h": { kind: "consumable", effect: { energy_seconds: 24 * 3600 } },
  "app.skalzy.ios.unlimited7d": { kind: "consumable", effect: { energy_seconds: 7 * 24 * 3600 } },
  "app.skalzy.ios.gems500": { kind: "consumable", effect: { gems: 500 } },
  "app.skalzy.ios.gems1500": { kind: "consumable", effect: { gems: 1500 } },
  "app.skalzy.ios.gems4000": { kind: "consumable", effect: { gems: 4000 } },
  "app.skalzy.ios.pro.monthly": { kind: "subscription" },
  "app.skalzy.ios.pro.yearly": { kind: "subscription" },
};

export const HANDLED_EVENTS = [
  "INITIAL_PURCHASE",
  "RENEWAL",
  "NON_RENEWING_PURCHASE",
  "CANCELLATION",
  "EXPIRATION",
  "PRODUCT_CHANGE",
] as const;
export type HandledEvent = (typeof HANDLED_EVENTS)[number];

/** Sous-ensemble utile du champ `event` d'un webhook RevenueCat. */
export type RevenueCatEvent = {
  id?: string;
  type?: string;
  app_user_id?: string;
  original_app_user_id?: string;
  aliases?: string[];
  product_id?: string;
  new_product_id?: string;
  transaction_id?: string;
  original_transaction_id?: string;
  purchased_at_ms?: number;
  expiration_at_ms?: number | null;
  environment?: string;
  cancel_reason?: string;
  expiration_reason?: string;
  // TRANSFER : achats déplacés d'un identifiant à un autre (invité -> compte, par exemple).
  transferred_from?: string[];
  transferred_to?: string[];
};

/** Arguments de la RPC apply_revenuecat_event. */
export type LedgerWrite = {
  p_ledger_key: string;
  p_app_user_id: string;
  p_product_id: string;
  p_event_type: HandledEvent;
  p_environment: "PRODUCTION" | "SANDBOX";
  p_purchased_at: string;
  p_effect: Record<string, unknown>;
};

/** Arguments de la RPC apply_revenuecat_transfer (migration 0004). */
export type TransferWrite = {
  p_event_key: string;
  p_from: string[];
  p_to: string[];
  p_environment: "PRODUCTION" | "SANDBOX";
};

export type Plan =
  | { action: "ignore"; reason: string }
  | { action: "apply"; write: LedgerWrite }
  | { action: "transfer"; write: TransferWrite };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Comparaison à temps constant (évite de deviner le secret caractère par caractère). */
export function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  const len = Math.max(x.length, y.length);
  for (let i = 0; i < len; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/**
 * RevenueCat envoie tel quel le texte saisi dans « Authorization header value ».
 * On accepte « Bearer <secret> » (recommandé) ou le secret seul.
 */
export function isAuthorized(header: string | null | undefined, secret: string | null | undefined): boolean {
  if (!secret || secret.length < 16 || !header) return false;
  const value = header.trim();
  const token = /^bearer\s+/i.test(value) ? value.replace(/^bearer\s+/i, "") : value;
  return safeEqual(token, secret);
}

/** Id Supabase de l'acheteur : le premier UUID parmi app_user_id, original_app_user_id, aliases. */
export function pickUserId(event: RevenueCatEvent): string {
  const candidates = [event.app_user_id, event.original_app_user_id, ...(event.aliases ?? [])];
  return candidates.find((c): c is string => typeof c === "string" && UUID.test(c)) ?? event.app_user_id ?? "";
}

const negate = (effect: ProductEffect): ProductEffect => {
  const out: ProductEffect = {};
  if (effect.extra_lives) out.extra_lives = -effect.extra_lives;
  if (effect.energy_seconds) out.energy_seconds = -effect.energy_seconds;
  if (effect.gems) out.gems = -effect.gems;
  return out;
};

const idList = (value: unknown): string[] =>
  Array.isArray(value) ? [...new Set(value.filter((v): v is string => typeof v === "string" && v.length > 0))] : [];

/**
 * TRANSFER -> livraison des achats en attente (migration 0004). Un invité achète sous un id
 * « $RCAnonymousID:… » : l'achat reste en attente au registre. Quand RevenueCat transfère cet id
 * vers un compte Supabase (transferred_to), le serveur livre ces achats une seule fois.
 * Sans compte Supabase dans transferred_to, rien à faire.
 */
export function planTransfer(event: RevenueCatEvent): Plan {
  const from = idList(event.transferred_from);
  const to = idList(event.transferred_to);
  if (from.length === 0 || to.length === 0) return { action: "ignore", reason: "transfert_vide" };
  if (!to.some((id) => UUID.test(id))) return { action: "ignore", reason: "transfert_sans_compte" };
  return {
    action: "transfer",
    write: {
      p_event_key: event.id || `${from.join(",")}>${to.join(",")}`,
      p_from: from,
      p_to: to,
      p_environment: event.environment === "PRODUCTION" ? "PRODUCTION" : "SANDBOX",
    },
  };
}

/**
 * Événement -> écriture au registre.
 * - Packs (consommables) : INITIAL_PURCHASE / NON_RENEWING_PURCHASE / RENEWAL créditent l'effet,
 *   clé = transaction_id (une transaction App Store = un crédit, même si le webhook est rejoué).
 *   CANCELLATION d'un pack = remboursement : effet inverse (vies et gemmes jamais sous 0), clé « CANCELLATION:<tx> ».
 * - Abonnements Pro : registre seulement (audit), aucun champ modifié. La source de vérité
 *   du Pro reste RevenueCat (CustomerInfo côté app) ; pro_until est réservé aux jours offerts.
 * - Achat d'un invité (id anonyme, aucun UUID dans les alias) : même écriture ; le serveur le garde
 *   en attente et le livre au compte relié plus tard (TRANSFER ou alias, migration 0004).
 * - TRANSFER : voir planTransfer.
 */
export function planEvent(event: RevenueCatEvent | null | undefined): Plan {
  if (!event || typeof event !== "object") return { action: "ignore", reason: "evenement_absent" };
  const type = event.type ?? "";
  if (type === "TRANSFER") return planTransfer(event);
  if (!(HANDLED_EVENTS as readonly string[]).includes(type)) {
    return { action: "ignore", reason: `type_non_gere:${type || "?"}` };
  }
  const eventType = type as HandledEvent;
  const productId = event.product_id ?? "";
  if (!productId) return { action: "ignore", reason: "produit_absent" };

  const product = PRODUCTS[productId];
  const tx = event.transaction_id || event.original_transaction_id || "";
  const eventKey = `${eventType}:${event.id ?? tx}`;
  const environment = event.environment === "PRODUCTION" ? "PRODUCTION" : "SANDBOX";
  const purchasedAt = new Date(
    typeof event.purchased_at_ms === "number" ? event.purchased_at_ms : Date.now(),
  ).toISOString();

  let ledgerKey = eventKey;
  let effect: Record<string, unknown> = {};

  if (!product) {
    effect = { note: "produit_inconnu" };
  } else if (product.kind === "consumable") {
    if (eventType === "INITIAL_PURCHASE" || eventType === "NON_RENEWING_PURCHASE" || eventType === "RENEWAL") {
      if (!tx) return { action: "ignore", reason: "transaction_absente" };
      ledgerKey = tx;
      effect = { ...product.effect };
    } else if (eventType === "CANCELLATION") {
      if (!tx) return { action: "ignore", reason: "transaction_absente" };
      ledgerKey = `CANCELLATION:${tx}`;
      effect = { ...negate(product.effect), cancel_reason: event.cancel_reason ?? null };
    } else {
      effect = { note: "sans_effet" };
    }
  } else {
    if ((eventType === "INITIAL_PURCHASE" || eventType === "RENEWAL") && tx) ledgerKey = tx;
    effect = {
      pro: "revenuecat",
      expires_at: event.expiration_at_ms ? new Date(event.expiration_at_ms).toISOString() : null,
      ...(eventType === "PRODUCT_CHANGE" && event.new_product_id ? { new_product_id: event.new_product_id } : {}),
      ...(event.cancel_reason ? { cancel_reason: event.cancel_reason } : {}),
      ...(event.expiration_reason ? { expiration_reason: event.expiration_reason } : {}),
    };
  }

  return {
    action: "apply",
    write: {
      p_ledger_key: ledgerKey,
      p_app_user_id: pickUserId(event),
      p_product_id: productId,
      p_event_type: eventType,
      p_environment: environment,
      p_purchased_at: purchasedAt,
      p_effect: effect,
    },
  };
}

// Boutique à gemmes. Invité : règles locales (lib/motivation/shop.ts), comme avant.
// Compte (mode serveur) : achat par la RPC spend_gems(item). Le solde baisse tout de suite (optimiste),
// puis prend la valeur renvoyée par le serveur ; un refus (fonds insuffisants…) ou une coupure annule tout.
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  type GemsMode,
  parseSpendResponse,
  reconcileGems,
  SPEND_REFUSAL,
  type SpendItem,
  type SpendResponse,
} from "../../lib/motivation/claims";
import { FREEZE_COST, getOutfit, HEARTS_REFILL_COST, MAX_FREEZES, type OutfitId, type ShopRefusal } from "../../lib/motivation/shop";
import { REPAIR_COST } from "../../lib/motivation/streakGuard";
import { getAquariumItem } from "../../lib/puffy/aquarium";
import { FEED_COST } from "../../lib/puffy/care";

export type ShopPurchase =
  | { kind: "freeze" }
  | { kind: "hearts"; isPro: boolean }
  | { kind: "outfit"; id: OutfitId }
  | { kind: "repair"; isPro: boolean }
  /** Repas du jour de Puffy (5 gemmes, une fois par jour). */
  | { kind: "feed" }
  /** Poisson ou décor de l'aquarium. */
  | { kind: "aquarium"; id: string };

export type ShopOutcome = { ok: true } | { ok: false; reason: ShopRefusal };

/** Ce que la boutique lit et écrit dans le portefeuille (progressStore, injecté pour les tests). */
export interface WalletPort {
  read: () => { gemsMode: GemsMode; gems: number; streakFreezes: number; outfits: readonly OutfitId[]; canRepair: boolean };
  setGems: (gems: number) => void;
  /** Achat validé par le serveur : gels, tenue, vies ou série selon l'article. */
  applyServerPurchase: (purchase: ShopPurchase, response: SpendResponse, gems: number) => void;
  /** Achat local (invité ou serveur sans la migration 0002). */
  buyLocally: (purchase: ShopPurchase) => ShopOutcome;
}

export interface GemShopDeps {
  client: SupabaseClient | null;
  wallet: WalletPort;
  /** Gemmes réclamées mais pas encore confirmées par le serveur. */
  pendingGems: () => number;
  /** Envoie d'abord les réclamations en attente (le serveur doit les connaître avant de débiter). */
  flushClaims: () => Promise<unknown>;
  isNetworkError: (error: unknown) => boolean;
}

export function spendItemFor(purchase: ShopPurchase): SpendItem {
  switch (purchase.kind) {
    case "freeze":
      return "streak_freeze";
    case "hearts":
      return "hearts_refill";
    case "repair":
      return "streak_repair";
    case "outfit":
      return `outfit:${purchase.id}`;
    case "feed":
      return "puffy_food";
    case "aquarium":
      return `aquarium:${purchase.id}`;
  }
}

export function priceOf(purchase: ShopPurchase): number {
  switch (purchase.kind) {
    case "freeze":
      return FREEZE_COST;
    case "hearts":
      return HEARTS_REFILL_COST;
    case "repair":
      return purchase.isPro ? 0 : REPAIR_COST;
    case "outfit":
      return getOutfit(purchase.id).cost;
    case "feed":
      return FEED_COST;
    case "aquarium":
      return getAquariumItem(purchase.id)?.cost ?? 0;
  }
}

async function withTimeout(promise: Promise<unknown>, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([promise.catch(() => undefined), new Promise((resolve) => (timer = setTimeout(resolve, ms)))]);
  clearTimeout(timer);
}

export function createGemShop(deps: GemShopDeps) {
  async function purchase(item: ShopPurchase): Promise<ShopOutcome> {
    const wallet = deps.wallet.read();
    if (wallet.gemsMode !== "server" || !deps.client) return deps.wallet.buyLocally(item);

    // Refus évidents, avant tout appel (mêmes règles que le serveur).
    if (item.kind === "freeze" && wallet.streakFreezes >= MAX_FREEZES) return { ok: false, reason: "max" };
    if (item.kind === "outfit" && wallet.outfits.includes(item.id)) return { ok: false, reason: "owned" };
    if (item.kind === "hearts" && item.isPro) return { ok: false, reason: "pro" };
    if (item.kind === "repair") {
      if (!wallet.canRepair) return { ok: false, reason: "unknown" };
      // Réparation gratuite avec Pro : rien à débiter (le serveur ne doit pas être appelé).
      if (item.isPro) return deps.wallet.buyLocally(item);
    }

    await withTimeout(deps.flushClaims(), 4_000);
    const before = deps.wallet.read().gems;
    deps.wallet.setGems(Math.max(0, before - priceOf(item)));

    let response: SpendResponse | null = null;
    try {
      const { data, error } = await deps.client.rpc("spend_gems", { item: spendItemFor(item) });
      if (error) {
        deps.wallet.setGems(before);
        return { ok: false, reason: deps.isNetworkError(error) ? "offline" : "server" };
      }
      response = parseSpendResponse(data);
    } catch (error) {
      deps.wallet.setGems(before);
      return { ok: false, reason: deps.isNetworkError(error) ? "offline" : "server" };
    }
    if (!response) {
      deps.wallet.setGems(before);
      return { ok: false, reason: "server" };
    }

    const gems = response.gems !== null ? reconcileGems(response.gems, deps.pendingGems()) : before;
    if (response.status !== "ok") {
      deps.wallet.setGems(gems);
      return { ok: false, reason: SPEND_REFUSAL[response.status] };
    }
    deps.wallet.applyServerPurchase(item, response, gems);
    return { ok: true };
  }

  return { purchase };
}

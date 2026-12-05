// Branchement réel de la boutique et du coffre sur les stores, le client Supabase et la file de synchro.
import type { ClaimResponse } from "../../lib/motivation/claims";
import { canRepair } from "../../lib/motivation/streakGuard";
import { useAccount } from "../../store/accountStore";
import { useProgress } from "../../store/progressStore";
import { usePuffy } from "../../store/puffyStore";
import { getAquariumItem } from "../../lib/puffy/aquarium";
import { canFeed, FEED_COST } from "../../lib/puffy/care";
import { supabase } from "../supabase/client";
import { isNetworkError } from "../supabase/errors";
import { syncEngine } from "../sync";
import { pendingClaimGems } from "../sync/queue";
import { createGemShop, type ShopOutcome, type ShopPurchase } from "./shop";

export type { ShopOutcome, ShopPurchase };

const shop = createGemShop({
  client: supabase,
  pendingGems: () => pendingClaimGems(useAccount.getState().queue),
  flushClaims: () => syncEngine.flush(),
  isNetworkError,
  wallet: {
    read: () => {
      const p = useProgress.getState();
      return {
        gemsMode: useAccount.getState().userId ? p.gemsMode : "local",
        gems: p.gems,
        streakFreezes: p.streakFreezes,
        outfits: p.outfits,
        canRepair: canRepair(p.streakLoss, Date.now()),
      };
    },
    setGems: (gems) => useProgress.getState().applyWallet({ gems }),
    applyServerPurchase: (purchase, response, gems) => {
      const p = useProgress.getState();
      switch (purchase.kind) {
        case "freeze":
          p.applyWallet({ gems, streakFreezes: response.streakFreezes ?? p.streakFreezes + 1 });
          break;
        case "outfit":
          p.applyWallet({
            gems,
            outfits: p.outfits.includes(purchase.id) ? p.outfits : [...p.outfits, purchase.id],
            equippedOutfit: response.outfit ?? purchase.id,
          });
          break;
        case "hearts":
          p.applyWallet({ gems });
          p.refillHeartsPaid();
          break;
        case "repair":
          p.applyWallet({ gems });
          p.repairStreakPaid();
          break;
        case "feed":
          p.applyWallet({ gems });
          usePuffy.getState().markFed();
          break;
        case "aquarium":
          p.applyWallet({ gems });
          usePuffy.getState().addAquariumItems([purchase.id]);
          break;
      }
      // Le serveur a déjà la tenue / les gels : la base suit, pour ne pas renvoyer l'ancienne valeur.
      const base = useAccount.getState().motivationBase;
      const now = useProgress.getState();
      if (base) useAccount.getState().setMotivationBase({ freezes: now.streakFreezes, outfit: now.equippedOutfit });
    },
    buyLocally: (purchase) => {
      const p = useProgress.getState();
      switch (purchase.kind) {
        case "freeze":
          return p.buyFreeze();
        case "hearts":
          return p.buyHeartsRefill(purchase.isPro);
        case "outfit":
          return p.buyOutfit(purchase.id);
        case "repair":
          return p.repairStreak(purchase.isPro);
        case "feed": {
          if (!canFeed(usePuffy.getState().care, new Date())) return { ok: false, reason: "max" };
          if (p.gems < FEED_COST) return { ok: false, reason: "insufficient" };
          p.applyWallet({ gems: p.gems - FEED_COST });
          usePuffy.getState().markFed();
          return { ok: true };
        }
        case "aquarium": {
          const item = getAquariumItem(purchase.id);
          // Invité : pas d'achat d'aquarium (réservé aux comptes).
          if (!item || !useAccount.getState().userId) return { ok: false, reason: "unknown" };
          if (usePuffy.getState().aquarium.includes(item.id)) return { ok: false, reason: "owned" };
          if (p.gems < item.cost) return { ok: false, reason: "insufficient" };
          p.applyWallet({ gems: p.gems - item.cost });
          usePuffy.getState().addAquariumItems([item.id]);
          return { ok: true };
        }
      }
    },
  },
});

/** Achat en gemmes (local en invité, serveur sur un compte). */
export const purchaseWithGems = (item: ShopPurchase): Promise<ShopOutcome> => shop.purchase(item);

/**
 * Réponse du serveur à une réclamation (coffre : montant réel). Après `timeoutMs` sans réponse
 * (hors ligne), renvoie null : la réclamation reste dans la file et sera envoyée plus tard.
 */
export async function awaitClaim(id: string, timeoutMs = 6_000): Promise<ClaimResponse | null> {
  void syncEngine.flush();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const response = await Promise.race([
    syncEngine.awaitClaim(id),
    new Promise<null>((resolve) => (timer = setTimeout(() => resolve(null), timeoutMs))),
  ]);
  clearTimeout(timer);
  return response;
}

/** Relectures du solde serveur après l'achat d'un pack sur un compte (le webhook crédite en quelques secondes). */
export const GEM_PACK_RESYNC_DELAYS_MS = [4_000, 15_000] as const;

/**
 * Pack de gemmes payé (transaction confirmée par le store). Le crédit est unique par transaction.
 * - Invité, ou sans Supabase : crédit local, qui fait foi.
 * - Compte (mode serveur) : le webhook RevenueCat crédite le serveur ; l'app affiche le crédit tout de suite
 *   (optimiste) puis relit le solde serveur, qui fait foi.
 */
export function creditPurchasedGems(transactionId: string, amount: number): boolean {
  const credited = useProgress.getState().creditGemPack(transactionId, amount);
  if (!credited) return false;
  const serverMode = !!supabase && !!useAccount.getState().userId && useProgress.getState().gemsMode === "server";
  if (serverMode) {
    for (const delay of GEM_PACK_RESYNC_DELAYS_MS) setTimeout(() => syncEngine.request(), delay);
  }
  return true;
}

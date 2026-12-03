// Branchement réel de la boutique et du coffre sur les stores, le client Supabase et la file de synchro.
import type { ClaimResponse } from "../../lib/motivation/claims";
import { canRepair } from "../../lib/motivation/streakGuard";
import { useAccount } from "../../store/accountStore";
import { useProgress } from "../../store/progressStore";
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

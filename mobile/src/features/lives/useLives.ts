import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Alert } from "react-native";

import { useNow } from "../../hooks/useNow";
import { canEarnReviewHeart, livesStatus, type LivesStatus, reviewsLeftToday } from "../../lib/gamification";
import { canBuildReview } from "../../lib/review";
import { creditPurchasedGems } from "../../services/gems";
import { type ConsumableId, type ConsumablePurchaseResult, getConsumable, purchases } from "../../services/purchases";
import { isProAt, useEntitlements, useIsPro } from "../../store/entitlementsStore";
import { useProgress } from "../../store/progressStore";

/** État des vies (stock, vies illimitées, Pro), réévalué toutes les `intervalMs`. */
export function useLives(intervalMs = 30_000): LivesStatus {
  const now = useNow(intervalMs);
  const hearts = useProgress((s) => s.hearts);
  const energyUntil = useProgress((s) => s.energyUntil);
  const isPro = useIsPro();
  return useMemo(() => livesStatus({ hearts, energyUntil, isPro }, now), [hearts, energyUntil, isPro, now]);
}

/** État des vies à l'instant présent, hors rendu (au moment d'un appui). */
export function currentLives(): LivesStatus {
  const now = Date.now();
  const { hearts, energyUntil } = useProgress.getState();
  return livesStatus({ hearts, energyUntil, isPro: isProAt(useEntitlements.getState(), now) }, now);
}

/** Avant de démarrer une leçon : true si on peut jouer, sinon ouvre l'écran « Plus de vies ». */
export function useEnsureLives() {
  return useCallback(() => {
    if (!currentLives().blocked) return true;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    router.push("/out-of-hearts");
    return false;
  }, []);
}

/** Révision pour regagner une vie : restantes aujourd'hui, et si elle peut être lancée. */
export function useReviewAvailability() {
  const now = useNow(60_000);
  const hearts = useProgress((s) => s.hearts);
  const reviewLog = useProgress((s) => s.reviewLog);
  const completedLessons = useProgress((s) => s.completedLessons);
  const missedExercises = useProgress((s) => s.missedExercises);
  const enoughExercises = useMemo(() => canBuildReview(completedLessons, missedExercises), [completedLessons, missedExercises]);
  return useMemo(() => {
    const left = reviewsLeftToday(reviewLog, new Date(now));
    return { left, enoughExercises, canEarn: enoughExercises && canEarnReviewHeart(hearts, reviewLog, now) };
  }, [reviewLog, hearts, now, enoughExercises]);
}

/**
 * Achat d'un pack (5 vies, vies illimitées ou gemmes) : appelle la couche d'achats puis crédite le compte.
 * La renonciation au droit de rétractation est vérifiée avant (voir PackCheckoutSheet).
 */
export function useBuyConsumable() {
  const grantConsumable = useProgress((s) => s.grantConsumable);
  const [pending, setPending] = useState<ConsumableId | null>(null);
  const buy = useCallback(
    async (id: ConsumableId): Promise<ConsumablePurchaseResult | null> => {
      if (pending) return null;
      setPending(id);
      try {
        const result = await purchases.purchaseConsumable(id);
        if (result.ok) {
          const grant = getConsumable(id).grant;
          if (grant.kind === "gems") {
            // Une seule fois par transaction (clé = identifiant Apple / RevenueCat).
            creditPurchasedGems(result.transactionId ?? `${id}-${Date.now()}`, grant.amount);
          } else {
            // TODO(RevenueCat → serveur) : crédit local provisoire. La source de vérité sera le webhook
            // RevenueCat -> table `purchases_ledger`, relue par la synchro (voir services/purchases/index.ts).
            grantConsumable(grant);
          }
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else if (result.message) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          Alert.alert(result.pending ? "Achat en attente" : "Achat non abouti", result.message);
        }
        return result;
      } finally {
        setPending(null);
      }
    },
    [pending, grantConsumable],
  );
  return { buy, pending };
}

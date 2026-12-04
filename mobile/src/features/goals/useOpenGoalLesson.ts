import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useCallback } from "react";

import { useModuleAccess } from "../../hooks/useModuleAccess";
import { useEnsureLives } from "../lives/useLives";

/**
 * Ouvre une leçon d'objectif avec exactement la logique des autres écrans (accueil, Modules, parcours) :
 * vies d'abord (« Plus de vies » à 0), puis place gratuite consommée ou paywall, puis la leçon.
 * Une leçon d'un module déjà verrouillé ouvre directement le paywall (comme le bouton du parcours de module).
 */
export function useOpenGoalLesson() {
  const { accessOf, ensureStarted, startedModules, allUnlocked } = useModuleAccess();
  const ensureLives = useEnsureLives();

  const open = useCallback(
    (moduleId: string, lessonId: string) => {
      if (accessOf(moduleId) === "paywall") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        router.push({ pathname: "/paywall", params: { reason: "modules" } });
        return;
      }
      if (!ensureLives() || !ensureStarted(moduleId)) return;
      router.push({ pathname: "/lesson/[moduleId]/[lessonId]", params: { moduleId, lessonId } });
    },
    [accessOf, ensureLives, ensureStarted],
  );

  return { open, accessOf, startedModules, allUnlocked };
}

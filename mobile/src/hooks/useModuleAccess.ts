import { router } from "expo-router";
import { useCallback } from "react";

import { moduleAccess } from "../lib/freemium";
import { useIsPro, useTestModulesUnlocked } from "../store/entitlementsStore";
import { useProgress } from "../store/progressStore";

/** Accès freemium aux modules + action « ouvrir une leçon/un jeu » qui consomme une place ou affiche le paywall. */
export function useModuleAccess() {
  const isPro = useIsPro();
  const testUnlocked = useTestModulesUnlocked();
  /** Tous les modules ouverts : Pro, ou limite levée par les Outils de test. */
  const allUnlocked = isPro || testUnlocked;
  const startedModules = useProgress((s) => s.startedModules);
  const startModule = useProgress((s) => s.startModule);
  const rememberModule = useProgress((s) => s.rememberModule);

  const accessOf = useCallback(
    (moduleId: string) => moduleAccess(moduleId, startedModules, allUnlocked),
    [startedModules, allUnlocked],
  );

  /** Renvoie true si on peut démarrer ; sinon ouvre le paywall. */
  const ensureStarted = useCallback(
    (moduleId: string) => {
      const access = moduleAccess(moduleId, startedModules, allUnlocked);
      if (access === "paywall") {
        router.push({ pathname: "/paywall", params: { reason: "modules" } });
        return false;
      }
      // Seule une vraie place gratuite est enregistrée : un module ouvert pendant le Pro (essai,
      // parrainage) ne reste pas gratuit après la fin du Pro.
      if (access === "free_slot") startModule(moduleId);
      else rememberModule(moduleId);
      return true;
    },
    [startedModules, allUnlocked, startModule, rememberModule],
  );

  return { isPro, allUnlocked, startedModules, accessOf, ensureStarted };
}

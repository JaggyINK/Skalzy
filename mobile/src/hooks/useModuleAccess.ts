import { router } from "expo-router";
import { useCallback } from "react";

import { moduleAccess } from "../lib/freemium";
import { useIsPro } from "../store/entitlementsStore";
import { useProgress } from "../store/progressStore";

/** Accès freemium aux modules + action « ouvrir une leçon/un jeu » qui consomme une place ou affiche le paywall. */
export function useModuleAccess() {
  const isPro = useIsPro();
  const startedModules = useProgress((s) => s.startedModules);
  const startModule = useProgress((s) => s.startModule);

  const accessOf = useCallback((moduleId: string) => moduleAccess(moduleId, startedModules, isPro), [startedModules, isPro]);

  /** Renvoie true si on peut démarrer ; sinon ouvre le paywall. */
  const ensureStarted = useCallback(
    (moduleId: string) => {
      const access = moduleAccess(moduleId, startedModules, isPro);
      if (access === "paywall") {
        router.push({ pathname: "/paywall", params: { reason: "modules" } });
        return false;
      }
      startModule(moduleId);
      return true;
    },
    [startedModules, isPro, startModule],
  );

  return { isPro, startedModules, accessOf, ensureStarted };
}

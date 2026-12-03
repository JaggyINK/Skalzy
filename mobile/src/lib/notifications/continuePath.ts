// Écran ouvert par le rappel quotidien et la série en danger : la leçon en cours si on peut la lancer.
import { moduleAccess } from "../freemium";
import { currentModuleIndex, nextLessonIndex, type ProgressSnapshot } from "../progression";
import type { Module } from "../../types/content";
import { HOME_PATH } from "./links";

export function continuePath(modules: readonly Module[], progress: ProgressSnapshot, isPro: boolean): string {
  const current = modules[currentModuleIndex(modules, progress)];
  if (!current) return HOME_PATH;
  const next = nextLessonIndex(current, progress);
  // Module fini, ou pas encore démarré (le démarrer consomme une place gratuite) : on passe par l'écran module.
  if (next === undefined || moduleAccess(current.id, progress.startedModules ?? [], isPro) !== "open") {
    return `/module/${current.id}`;
  }
  return `/lesson/${current.id}/${current.lessons[next].id}`;
}

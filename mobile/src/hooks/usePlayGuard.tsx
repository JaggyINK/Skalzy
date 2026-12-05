import { Redirect } from "expo-router";

import { getModule } from "../lib/content";
import { playDecision, type PlayTarget } from "../lib/playGuard";
import { useTestModulesUnlocked } from "../store/entitlementsStore";
import { useProgress } from "../store/progressStore";
import { useModuleAccess } from "./useModuleAccess";

/** Redirection à afficher à la place du jeu (paywall ou écran du module), ou null si on peut jouer. */
export function usePlayGuard(moduleId: string | undefined, target: PlayTarget | null) {
  const { accessOf } = useModuleAccess();
  const completedLessons = useProgress((s) => s.completedLessons);
  const passedQuizzes = useProgress((s) => s.passedQuizzes);
  const completedGames = useProgress((s) => s.completedGames);
  // Outils de test (TestFlight) : tout le contenu ouvert, sans ordre ni limite gratuite.
  const testUnlocked = useTestModulesUnlocked();
  const module = getModule(moduleId);
  if (!module || !target || testUnlocked) return null;
  const decision = playDecision(module, target, { completedLessons, passedQuizzes, completedGames }, accessOf(module.id));
  if (decision === "paywall") return <Redirect href={{ pathname: "/paywall", params: { reason: "modules" } }} />;
  if (decision === "module") return <Redirect href={{ pathname: "/module/[id]", params: { id: module.id } }} />;
  return null;
}

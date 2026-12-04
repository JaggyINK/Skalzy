import type { Game, Module } from "../../../types/content";
import type { IconName } from "../../../icons/icons.generated";

/** Jeux d'un module, triés par position ; tolère l'absence de `games`. */
export function gamesOf(module: Module): Game[] {
  const games = Array.isArray(module.games) ? module.games : [];
  return games
    .filter((g) => g && typeof g.id === "string")
    .slice()
    .sort((a, b) => a.afterLesson - b.afterLesson);
}

export const GAME_META: Record<Game["type"], { icon: IconName; label: string }> = {
  swipe: { icon: "swipe", label: "Tri express" },
  simulator: { icon: "sliders", label: "Simulateur" },
  spot_error: { icon: "search", label: "Trouve l'erreur" },
  speed_round: { icon: "stopwatch", label: "Chrono" },
  builder: { icon: "puzzle", label: "Assemble" },
};

import type { Game, Module } from "../../../types/content";

/** Jeux d'un module, triés par position ; tolère l'absence de `games`. */
export function gamesOf(module: Module): Game[] {
  const games = Array.isArray(module.games) ? module.games : [];
  return games
    .filter((g) => g && typeof g.id === "string")
    .slice()
    .sort((a, b) => a.afterLesson - b.afterLesson);
}

export const GAME_META: Record<Game["type"], { emoji: string; label: string }> = {
  swipe: { emoji: "👆", label: "Tri express" },
  simulator: { emoji: "🎛️", label: "Simulateur" },
  spot_error: { emoji: "🔎", label: "Trouve l'erreur" },
  speed_round: { emoji: "⏱️", label: "Chrono" },
  builder: { emoji: "🧩", label: "Assemble" },
};

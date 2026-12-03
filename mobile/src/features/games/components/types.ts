import type { Game } from "../../../types/content";

export interface GameOutcome {
  /** De 0 à 1. */
  score: number;
  /** Résumé affiché à la fin (« 7 / 8 bien triées »). */
  summary: string;
}

export interface GameProps<G extends Game> {
  game: G;
  onFinish: (outcome: GameOutcome) => void;
}

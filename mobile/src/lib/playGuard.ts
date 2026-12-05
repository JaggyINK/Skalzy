// Contrôle d'accès des écrans de jeu (leçon, quiz, mini-jeu), y compris ouverts par un lien direct
// (skalzy://lesson/…, skalzy://game/…, notification) : mêmes règles que l'écran du module.
import type { Game, Module } from "../types/content";
import type { ModuleAccess } from "./freemium";
import { gameStatus, type ProgressSnapshot, quizStatus } from "./progression";

export type PlayTarget = { kind: "lesson" } | { kind: "quiz" } | { kind: "game"; game: Game };

/**
 * - `play` : on peut jouer ;
 * - `paywall` : module payant (limite gratuite atteinte) ;
 * - `module` : passer par l'écran du module (choisir ce module gratuit, ou contenu pas encore débloqué).
 * Les leçons ne sont pas bloquées par l'ordre : les objectifs (goal/[id]) en ouvrent dans le désordre.
 */
export function playDecision(module: Module, target: PlayTarget, progress: ProgressSnapshot, access: ModuleAccess): "play" | "paywall" | "module" {
  if (access === "paywall") return "paywall";
  if (access === "free_slot") return "module";
  if (target.kind === "quiz") return quizStatus(module, progress) === "locked" ? "module" : "play";
  if (target.kind === "game") return gameStatus(module, target.game, progress) === "locked" ? "module" : "play";
  return "play";
}

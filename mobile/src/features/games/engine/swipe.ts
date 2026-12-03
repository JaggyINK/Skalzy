import type { SwipeCard } from "../../../types/content";

export type Side = "left" | "right";

export function gradeSwipe(card: SwipeCard, side: Side): boolean {
  return card.side === side;
}

/** Côté choisi selon le déplacement horizontal et la vitesse (lancer rapide accepté). */
export function swipeDecision(translationX: number, velocityX: number, threshold: number): Side | null {
  "worklet";
  if (translationX > threshold || (translationX > threshold / 3 && velocityX > 800)) return "right";
  if (translationX < -threshold || (translationX < -threshold / 3 && velocityX < -800)) return "left";
  return null;
}

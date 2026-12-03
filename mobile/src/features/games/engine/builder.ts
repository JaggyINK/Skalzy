import type { BuilderGame, BuilderSlot } from "../../../types/content";

/** Compare par le texte : les options sont mélangées à l'affichage. */
export function gradeBuilderSlot(slot: BuilderSlot, chosenText: string): boolean {
  return slot.options[slot.answer]?.trim() === chosenText.trim();
}

export function gradeBuilder(game: BuilderGame, chosen: readonly (string | null)[]): boolean[] {
  return game.slots.map((slot, i) => chosen[i] != null && gradeBuilderSlot(slot, chosen[i]!));
}

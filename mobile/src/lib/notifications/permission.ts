// Quand proposer les notifications : après la 1re leçon, jamais au lancement, et pas avant 7 jours après un refus.
import { DAY_MS } from "./types";

export type PermissionStatus = "undetermined" | "granted" | "denied";

export const REASK_DELAY_MS = 7 * DAY_MS;

export interface PermissionState {
  /** Statut iOS connu. */
  status: PermissionStatus;
  /** Dernier « Pas maintenant » (écran de Puffy) ou refus iOS (ms), ou null. */
  declinedAt: number | null;
}

/** Proposer l'écran de Puffy maintenant ? */
export function shouldOfferPermission(state: PermissionState, completedLessons: number, now: number): boolean {
  if (state.status === "granted" || completedLessons < 1) return false;
  return state.declinedAt === null || now - state.declinedAt >= REASK_DELAY_MS;
}

// Renonciation au droit de rétractation avant un achat (logique pure, CGU art. 9).
import { WITHDRAWAL_WAIVER_VERSION } from "./legal";

export interface WaiverRecord {
  /** Horodatage de l'acceptation (ms). */
  acceptedAt: number;
  /** Produit acheté (identifiant App Store). */
  productId: string;
  /** Version du texte accepté. */
  version: string;
}

export type WaiverGuarded<T> = { blocked: true } | { blocked: false; result: T };

/**
 * N'exécute l'achat que si la renonciation est cochée ; l'acceptation est enregistrée juste avant.
 * Sinon renvoie `{ blocked: true }` sans rien appeler.
 */
export async function runWithWaiver<T>(
  { accepted, productId, now = Date.now() }: { accepted: boolean; productId: string; now?: number },
  record: (entry: WaiverRecord) => void,
  run: () => Promise<T>,
): Promise<WaiverGuarded<T>> {
  if (!accepted) return { blocked: true };
  record({ acceptedAt: now, productId, version: WITHDRAWAL_WAIVER_VERSION });
  return { blocked: false, result: await run() };
}

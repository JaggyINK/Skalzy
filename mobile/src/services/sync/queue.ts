// File d'attente hors ligne : les opérations qui doivent atteindre le serveur,
// rejouées dans l'ordre dès que le réseau revient. Fonctions pures.
import type { GemClaim } from "../../lib/motivation/claims";
import type { ProfileUpdate } from "../supabase/types";

export type QueueOp =
  /** Synchro complète (fusion + upsert). Une seule à la fois dans la file. */
  | { type: "sync" }
  /** Modification du profil (pseudo...). Les modifications successives sont regroupées. */
  | { type: "profile"; patch: ProfileUpdate }
  /** Effacer la progression du compte (bouton « Réinitialiser »). */
  | { type: "resetRemote" }
  /** Code de parrainage saisi en invité ou hors ligne, à faire valider par le serveur. */
  | { type: "redeem"; code: string }
  /**
   * Gemmes à réclamer (claim_gems). Toujours APRÈS une synchro qui n'a pas encore commencé : le serveur
   * vérifie la leçon / le jeu / le quiz dans ses tables, qui doivent donc être envoyées d'abord.
   */
  | { type: "claim"; claim: GemClaim };

export interface EnqueueOptions {
  /** Une synchro est en cours (en tête de file) : elle a peut-être lu l'état local avant le gain. */
  syncRunning?: boolean;
}

/** Ajoute une opération en regroupant ce qui peut l'être. */
export function enqueue(queue: readonly QueueOp[], op: QueueOp, options: EnqueueOptions = {}): QueueOp[] {
  switch (op.type) {
    case "claim": {
      if (queue.some((q) => q.type === "claim" && q.claim.id === op.claim.id)) return [...queue];
      const from = options.syncRunning && queue[0]?.type === "sync" ? 1 : 0;
      const syncBefore = queue.slice(from).some((q) => q.type === "sync");
      return syncBefore ? [...queue, op] : [...queue, { type: "sync" }, op];
    }
    case "sync":
      return queue.some((q) => q.type === "sync") ? [...queue] : [...queue, op];
    case "profile": {
      const i = queue.findIndex((q) => q.type === "profile");
      if (i === -1) return [...queue, { type: "profile", patch: { ...op.patch } }];
      const existing = queue[i] as Extract<QueueOp, { type: "profile" }>;
      const next = [...queue];
      next[i] = { type: "profile", patch: { ...existing.patch, ...op.patch } };
      return next;
    }
    case "resetRemote":
      // Une synchro en attente renverrait l'ancienne progression : la réinitialisation passe d'abord,
      // puis une synchro repart de zéro.
      return [...queue.filter((q) => q.type !== "sync" && q.type !== "resetRemote"), op, { type: "sync" }];
    case "redeem":
      // Un seul code par compte : le dernier saisi remplace l'ancien, avant toute synchro.
      return [op, ...queue.filter((q) => q.type !== "redeem")];
  }
}

/** Délai avant la prochaine tentative (5 s, 15 s, 45 s... plafonné à 5 min). */
export const retryDelayMs = (attempt: number) => Math.min(5 * 60_000, 5_000 * 3 ** Math.max(0, attempt));

/** Gemmes en attente de réponse du serveur (affichage optimiste). */
export const pendingClaimGems = (queue: readonly QueueOp[], exceptId?: string): number =>
  queue.reduce((n, q) => (q.type === "claim" && q.claim.id !== exceptId ? n + Math.max(0, q.claim.amount) : n), 0);

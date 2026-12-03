// File d'attente hors ligne : les opérations qui doivent atteindre le serveur,
// rejouées dans l'ordre dès que le réseau revient. Fonctions pures.
import type { ProfileUpdate } from "../supabase/types";

export type QueueOp =
  /** Synchro complète (fusion + upsert). Une seule à la fois dans la file. */
  | { type: "sync" }
  /** Modification du profil (pseudo...). Les modifications successives sont regroupées. */
  | { type: "profile"; patch: ProfileUpdate }
  /** Effacer la progression du compte (bouton « Réinitialiser »). */
  | { type: "resetRemote" }
  /** Code de parrainage saisi en invité ou hors ligne, à faire valider par le serveur. */
  | { type: "redeem"; code: string };

/** Ajoute une opération en regroupant ce qui peut l'être. */
export function enqueue(queue: readonly QueueOp[], op: QueueOp): QueueOp[] {
  switch (op.type) {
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

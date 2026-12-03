import type { SpotErrorGame } from "../../../types/content";

export type BlockVerdict = "found" | "missed" | "wrong" | "neutral";

export interface SpotErrorResult {
  verdicts: Record<string, BlockVerdict>;
  found: number;
  total: number;
  wrong: number;
  /** Parfait : toutes les erreurs trouvées, aucun faux positif. */
  perfect: boolean;
}

export function gradeSpotError(game: SpotErrorGame, selected: ReadonlySet<string>): SpotErrorResult {
  const errorIds = new Set(game.errors.map((e) => e.blockId));
  const verdicts: Record<string, BlockVerdict> = {};
  let found = 0;
  let wrong = 0;
  for (const block of game.blocks) {
    const isError = errorIds.has(block.id);
    const picked = selected.has(block.id);
    if (isError && picked) {
      verdicts[block.id] = "found";
      found++;
    } else if (isError) verdicts[block.id] = "missed";
    else if (picked) {
      verdicts[block.id] = "wrong";
      wrong++;
    } else verdicts[block.id] = "neutral";
  }
  return { verdicts, found, total: errorIds.size, wrong, perfect: found === errorIds.size && wrong === 0 };
}

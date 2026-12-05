// Fiche publique d'un joueur (RPC get_player_card, migration 0012).
import { isOutfitId, type OutfitId } from "../motivation/shop";
import { isAquariumId } from "../puffy/aquarium";
import type { EvolutionStage } from "../puffy/evolution";
import { getTrophy } from "../motivation/trophies";
import { isThemeId, type ThemeId } from "../../theme/themes";

export interface PlayerCard {
  userId: string;
  pseudo: string;
  theme: ThemeId;
  outfit: OutfitId | null;
  stage: EvolutionStage;
  xp: number;
  streak: number;
  lessons: number;
  badges: number;
  trophyTiers: number;
  showcase: { id: string; tier: number }[];
  aquarium: string[];
  joined: string | null;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** null : réponse illisible ; "missing" : joueur introuvable ou bloqué. */
export function parsePlayerCard(data: unknown): PlayerCard | "missing" | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (d.status === "introuvable") return "missing";
  if (d.status !== "ok" || typeof d.user_id !== "string" || typeof d.pseudo !== "string") return null;
  const stage = Math.min(4, Math.max(0, Math.round(num(d.stage)))) as EvolutionStage;
  const showcase = Array.isArray(d.showcase)
    ? d.showcase.flatMap((t) => {
        const r = t as { id?: unknown; tier?: unknown };
        return typeof r.id === "string" && getTrophy(r.id) ? [{ id: r.id, tier: Math.min(3, Math.max(1, Math.round(num(r.tier)))) }] : [];
      })
    : [];
  return {
    userId: d.user_id,
    pseudo: d.pseudo,
    theme: isThemeId(d.theme) ? d.theme : "menthe",
    outfit: isOutfitId(d.outfit) ? d.outfit : null,
    stage,
    xp: num(d.xp),
    streak: num(d.streak),
    lessons: num(d.lessons),
    badges: num(d.badges),
    trophyTiers: num(d.trophy_tiers),
    showcase,
    aquarium: Array.isArray(d.aquarium) ? d.aquarium.filter((x): x is string => typeof x === "string" && isAquariumId(x)) : [],
    joined: typeof d.joined === "string" ? d.joined : null,
  };
}

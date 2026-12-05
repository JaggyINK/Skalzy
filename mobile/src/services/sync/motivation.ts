// Synchro des données de motivation avec la migration 0002 (gemmes, gels, tenues, trophées, quêtes du jour).
//
// Le serveur fait foi : gemmes (claim_gems / spend_gems), tenues achetées, récompenses des quêtes.
// L'app peut seulement : consommer un gel (streak_freezes à la baisse), porter une tenue achetée
// (equipped_outfit), faire avancer la progression des quêtes (fusionnée par maximum côté serveur).
// Sans la migration 0002 (colonne user_stats.gems absente), rien ne change : les gemmes restent locales.
import type { SupabaseClient } from "@supabase/supabase-js";

import { type GemsMode, reconcileGems } from "../../lib/motivation/claims";
import { emptyQuestState, type QuestState } from "../../lib/motivation/quests";
import { isOutfitId, MAX_FREEZES, type OutfitId } from "../../lib/motivation/shop";
import { getTrophy, type TrophyUnlocks } from "../../lib/motivation/trophies";
import { toMs } from "./mapping";
import { SyncError } from "./remote";

export interface LocalMotivation {
  gemsMode: GemsMode;
  gems: number;
  streakFreezes: number;
  outfits: OutfitId[];
  equippedOutfit: OutfitId | null;
  trophies: TrophyUnlocks;
  quests: QuestState;
}

export interface ServerTrophyRow {
  trophy_id: string;
  tier: number;
  unlocked_at: string;
}

export interface ServerQuestRow {
  day: string;
  progress: Record<string, unknown>;
  rewarded: string[];
  chest_opened: boolean;
}

export interface ServerMotivation {
  gems: number;
  streakFreezes: number;
  equippedOutfit: string | null;
  outfits: string[];
  /** Poissons et décors achetés (migration 0011 ; vide si la table n'existe pas encore). */
  aquarium?: string[];
  trophies: ServerTrophyRow[];
  /** Quêtes du jour (null si aucune ligne). */
  quest: ServerQuestRow | null;
}

/** Valeurs vues par le serveur après la dernière synchro (fusion à trois voies des gels et de la tenue). */
export interface MotivationBase {
  freezes: number;
  outfit: OutfitId | null;
}

export interface MotivationPush {
  /** Gels consommés sur l'appareil depuis la base : nouvelle valeur (plus basse) à écrire. */
  streakFreezes?: number;
  equippedOutfit?: OutfitId | null;
  /** `exists` : la ligne du jour existe déjà côté serveur (UPDATE de `progress`, seule colonne modifiable). */
  questProgress?: { day: string; progress: Record<string, number>; exists: boolean };
}

export interface MotivationMerge {
  local: LocalMotivation;
  push: MotivationPush;
  base: MotivationBase;
  /** L'appareil passe du mode invité au mode serveur (les gemmes locales ne sont pas importées). */
  switched: boolean;
}

const clampFreezes = (n: number) => Math.min(MAX_FREEZES, Math.max(0, Math.floor(Number.isFinite(n) ? n : 0)));

function mergeQuests(local: QuestState, server: ServerQuestRow | null, today: string): { quests: QuestState; push: MotivationPush["questProgress"] } {
  const mine = local.day === today ? local : { ...emptyQuestState(), day: today };
  if (!server || server.day !== today) {
    const hasProgress = Object.values(mine.progress).some((v) => v > 0);
    return { quests: mine, push: hasProgress ? { day: today, progress: { ...mine.progress }, exists: false } : undefined };
  }
  const serverProgress: Record<string, number> = {};
  for (const [key, value] of Object.entries(server.progress ?? {})) {
    const n = Number(value);
    if (Number.isFinite(n)) serverProgress[key] = n;
  }
  const progress: Record<string, number> = { ...serverProgress };
  let ahead = false;
  for (const [key, value] of Object.entries(mine.progress)) {
    if (value > (serverProgress[key] ?? 0)) ahead = true;
    progress[key] = Math.max(value, serverProgress[key] ?? 0);
  }
  return {
    quests: {
      ...mine,
      progress,
      rewarded: [...new Set([...mine.rewarded, ...(server.rewarded ?? [])])],
      chestOpened: mine.chestOpened || !!server.chest_opened,
    },
    push: ahead ? { day: today, progress, exists: true } : undefined,
  };
}

function mergeTrophies(local: TrophyUnlocks, rows: readonly ServerTrophyRow[]): TrophyUnlocks {
  let next = local;
  for (const row of rows) {
    const def = getTrophy(row.trophy_id);
    if (!def) continue;
    const tier = Math.min(def.tiers.length, Math.max(0, Math.floor(row.tier)));
    if (tier > (next[row.trophy_id]?.tier ?? 0)) {
      next = { ...next, [row.trophy_id]: { tier, at: toMs(row.unlocked_at) ?? Date.now() } };
    }
  }
  return next;
}

/**
 * Fusion : gemmes = solde serveur + réclamations en attente ; tenues = celles achetées sur le serveur ;
 * gels = serveur moins ceux consommés ici depuis la base ; tenue portée = choix local s'il a changé ;
 * trophées = palier le plus haut ; quêtes = progression au maximum, récompenses réunies.
 */
export function mergeMotivation(
  local: LocalMotivation,
  server: ServerMotivation,
  base: MotivationBase | null,
  options: { today: string; pendingGems: number },
): MotivationMerge {
  const switched = local.gemsMode !== "server";
  // Passage en mode serveur (création du compte, connexion) : rien de l'invité n'est importé
  // (anti-triche). La base de l'invité ne compte pas.
  const effectiveBase = switched ? null : base;

  const outfits = [...new Set(server.outfits.filter(isOutfitId))];
  const serverFreezes = clampFreezes(server.streakFreezes);
  const consumed = effectiveBase ? Math.max(0, effectiveBase.freezes - clampFreezes(local.streakFreezes)) : 0;
  const streakFreezes = Math.max(0, serverFreezes - consumed);

  const serverOutfit = isOutfitId(server.equippedOutfit) && outfits.includes(server.equippedOutfit) ? server.equippedOutfit : null;
  const localChanged = effectiveBase !== null && local.equippedOutfit !== effectiveBase.outfit;
  const wanted = localChanged ? local.equippedOutfit : serverOutfit;
  const equippedOutfit = wanted === null || outfits.includes(wanted) ? wanted : serverOutfit;

  const quests = mergeQuests(local.quests, server.quest, options.today);
  const push: MotivationPush = {};
  if (streakFreezes < serverFreezes) push.streakFreezes = streakFreezes;
  if (equippedOutfit !== (isOutfitId(server.equippedOutfit) ? server.equippedOutfit : null)) push.equippedOutfit = equippedOutfit;
  if (quests.push) push.questProgress = quests.push;

  return {
    local: {
      gemsMode: "server",
      gems: reconcileGems(server.gems, options.pendingGems),
      streakFreezes,
      outfits,
      equippedOutfit,
      trophies: mergeTrophies(local.trophies, server.trophies),
      quests: quests.quests,
    },
    push,
    base: { freezes: streakFreezes, outfit: equippedOutfit },
    switched,
  };
}

export const isEmptyMotivationPush = (push: MotivationPush) =>
  push.streakFreezes === undefined && push.equippedOutfit === undefined && !push.questProgress;

/** La migration 0002 est installée : la ligne user_stats a une colonne `gems`. */
export function hasServerGems(stats: unknown): stats is { gems: number; streak_freezes?: number; equipped_outfit?: string | null } {
  return !!stats && typeof stats === "object" && typeof (stats as { gems?: unknown }).gems === "number";
}

interface Result<T> {
  data: T | null;
  error: unknown;
}

function unwrap<T>(label: string, result: Result<T>): T {
  if (result.error) throw new SyncError(`${label} : échec`, result.error);
  return result.data as T;
}

/** Tenues, trophées et quêtes du jour (les colonnes de user_stats viennent du snapshot principal). */
export async function fetchMotivation(
  client: SupabaseClient,
  userId: string,
  stats: { gems: number; streak_freezes?: number; equipped_outfit?: string | null },
  today: string,
): Promise<ServerMotivation> {
  const [outfits, trophies, quest, aquarium] = await Promise.all([
    client.from("user_outfits").select("outfit_id").eq("user_id", userId),
    client.from("user_trophies").select("trophy_id, tier, unlocked_at").eq("user_id", userId),
    client.from("daily_quests").select("day, progress, rewarded, chest_opened").eq("user_id", userId).eq("day", today).maybeSingle(),
    client.from("user_aquarium").select("item_id").eq("user_id", userId),
  ]);
  return {
    gems: stats.gems,
    streakFreezes: stats.streak_freezes ?? 0,
    equippedOutfit: stats.equipped_outfit ?? null,
    outfits: (unwrap<{ outfit_id: string }[]>("tenues", outfits) ?? []).map((r) => r.outfit_id),
    // Avant la migration 0011 : pas de table, pas d'erreur bloquante.
    aquarium: aquarium.error ? [] : ((aquarium.data as { item_id: string }[] | null) ?? []).map((r) => r.item_id),
    trophies: unwrap<ServerTrophyRow[]>("trophées", trophies) ?? [],
    quest: unwrap<ServerQuestRow | null>("quêtes", quest),
  };
}

/** Écritures autorisées par la migration 0002 (jamais les gemmes ni les récompenses). */
export async function pushMotivation(client: SupabaseClient, userId: string, push: MotivationPush): Promise<void> {
  const stats: Record<string, unknown> = {};
  if (push.streakFreezes !== undefined) stats.streak_freezes = push.streakFreezes;
  if (push.equippedOutfit !== undefined) stats.equipped_outfit = push.equippedOutfit;
  if (Object.keys(stats).length > 0) unwrap("gels et tenue", await client.from("user_stats").update(stats).eq("user_id", userId));
  if (push.questProgress) {
    const { day, progress, exists } = push.questProgress;
    const update = () => client.from("daily_quests").update({ progress }).eq("user_id", userId).eq("day", day);
    // INSERT (user_id, day, progress) ou UPDATE (progress) : les seules colonnes accordées au client.
    // Si la ligne vient d'être créée par claim_gems entre-temps, l'insertion échoue : on met à jour.
    const first = exists ? await update() : await client.from("daily_quests").insert([{ user_id: userId, day, progress }]);
    if (first.error) unwrap("quêtes", exists ? first : await update());
  }
}

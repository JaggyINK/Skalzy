// Migrations du store de progression (fonctions pures, testées dans motivation.test.ts).
import { MODULES } from "../lib/content";
import { FREE_MODULE_LIMIT } from "../lib/freemium";
import { emptyQuestState } from "../lib/motivation/quests";
import { emptyLearningStats } from "../lib/motivation/stats";
import type { ProgressData } from "./progressStore";

export const PROGRESS_VERSION = 5;

/** Données de motivation encore locales : exclues de la synchro Supabase. */
export const LOCAL_ONLY_PROGRESS_KEYS = [
  "gems",
  "streakFreezes",
  "protectedDays",
  "streakLoss",
  "streakNotice",
  "quests",
  "trophies",
  "outfits",
  "equippedOutfit",
  "learning",
  "activeDays",
  "practicedAt",
  "gemsMode",
  "creditedGemTransactions",
] as const satisfies readonly (keyof ProgressData)[];

export type LocalOnlyProgressKey = (typeof LOCAL_ONLY_PROGRESS_KEYS)[number];


/** Valeurs de départ des données de motivation (locales). */
export const initialMotivation = (): Pick<ProgressData, LocalOnlyProgressKey> => ({
  gems: 0,
  streakFreezes: 0,
  protectedDays: [],
  streakLoss: null,
  streakNotice: null,
  quests: emptyQuestState(),
  trophies: {},
  outfits: [],
  equippedOutfit: null,
  learning: emptyLearningStats(),
  activeDays: [],
  practicedAt: {},
  creditedGemTransactions: [],
  gemsMode: "local",
});

export function migrateProgress(persisted: unknown, version: number): ProgressData {
  const data = { ...((persisted ?? {}) as Partial<ProgressData>) };
  if (version < 2) {
    // v1 -> v2 : les modules déjà commencés comptent comme démarrés (freemium).
    const prefixes = new Set(Object.keys(data.completedLessons ?? {}).map((id) => id.split("-")[0]));
    data.startedModules = MODULES.filter((m) => prefixes.has(m.id.split("-")[0])).map((m) => m.id);
    data.completedGames = {};
    data.lastModuleId = data.startedModules.at(-1) ?? null;
  }
  if (version < 3) {
    // v2 -> v3 : vies illimitées (energyUntil), révisions, exercices ratés (recharge passée de 30 min à 4 h).
    data.energyUntil = null;
    data.reviewLog = { day: null, count: 0 };
    data.missedExercises = {};
  }
  if (version < 4) {
    // v3 -> v4 : gemmes, gels, quêtes, trophées, tenues, statistiques (données locales).
    const fresh = initialMotivation();
    const xpByDay = data.xpByDay ?? {};
    Object.assign(data, {
      ...fresh,
      learning: { ...fresh.learning, bestStreak: data.streak?.count ?? 0 },
      activeDays: Object.keys(xpByDay)
        .filter((day) => (xpByDay[day] ?? 0) > 0)
        .sort(),
    });
  }
  if (version < 5) {
    // v4 -> v5 : startedModules = places gratuites seulement (3). Les modules ouverts pendant le Pro
    // n'en consomment plus ; ceux déjà enregistrés au-delà de 3 sont retirés.
    data.startedModules = (data.startedModules ?? []).slice(0, FREE_MODULE_LIMIT);
  }
  return data as ProgressData;
}

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { type ThemeId } from "../theme/themes";
import { useAccount } from "./accountStore";
import { useAlerts } from "./alertsStore";
import { useConsent } from "./consentStore";
import { useEntitlements } from "./entitlementsStore";
import { useNotifications } from "./notificationsStore";
import { useProgress } from "./progressStore";
import { useSocial } from "./socialStore";
import type { IconName } from "../icons/icons.generated";
import { isLevel, type Level } from "../lib/levelPath";

export type GoalId = "lancer" | "side" | "scaler" | "curieux";

export const GOALS: readonly { id: GoalId; icon: IconName; label: string }[] = [
  { id: "lancer", icon: "rocket", label: "Lancer mon premier business" },
  { id: "side", icon: "gem", label: "Un revenu en plus à côté" },
  { id: "scaler", icon: "chart", label: "Faire grandir ma boutique" },
  { id: "curieux", icon: "lightbulb", label: "Juste comprendre le e-commerce" },
];

/** Apparence : « auto » suit le réglage d'iOS. */
export type Appearance = "auto" | "light" | "dark";
export const APPEARANCES: readonly { id: Appearance; label: string }[] = [
  { id: "auto", label: "Automatique" },
  { id: "light", label: "Clair" },
  { id: "dark", label: "Sombre" },
];

export const DAILY_MINUTES = [5, 10, 15, 20] as const;
export type DailyMinutes = (typeof DAILY_MINUTES)[number];

interface SettingsData {
  onboarded: boolean;
  themeId: ThemeId;
  goal: GoalId | null;
  /** Niveau déclaré (onboarding, onglet Modules, Profil) : oriente le parcours recommandé. null = pas encore dit. */
  level: Level | null;
  dailyMinutes: DailyMinutes;
  appearance: Appearance;
  soundsEnabled: boolean;
  /**
   * Pseudo choisi à la fin de l'accueil. Unique sur le serveur : il est donné au compte dès sa création
   * (features/account/usePseudoClaim). null = pas encore choisi.
   */
  pseudo: string | null;
}

interface SettingsActions {
  setTheme: (themeId: ThemeId) => void;
  setGoal: (goal: GoalId) => void;
  setLevel: (level: Level) => void;
  setDailyMinutes: (minutes: DailyMinutes) => void;
  setAppearance: (appearance: Appearance) => void;
  setSoundsEnabled: (enabled: boolean) => void;
  setPseudo: (pseudo: string | null) => void;
  completeOnboarding: () => void;
  resetOnboarding: () => void;
}

const initial: SettingsData = {
  onboarded: false,
  themeId: "menthe",
  goal: null,
  level: null,
  dailyMinutes: 10,
  appearance: "auto",
  soundsEnabled: true,
  pseudo: null,
};

/** v2 : ajout du niveau (`level`). */
export const SETTINGS_VERSION = 2;

/**
 * Relecture des réglages enregistrés par une version précédente : un `level` absent (v1) ou invalide
 * devient null, et l'onglet Modules proposera de le choisir. Les autres champs sont gardés tels quels.
 */
export function migrateSettings(persisted: unknown): Partial<SettingsData> {
  const data = (persisted && typeof persisted === "object" ? persisted : {}) as Partial<SettingsData> & { level?: unknown };
  return { ...data, level: isLevel(data.level) ? data.level : null };
}

export const useSettings = create<SettingsData & SettingsActions>()(
  persist(
    (set) => ({
      ...initial,
      setTheme: (themeId) => set({ themeId }),
      setGoal: (goal) => set({ goal }),
      setLevel: (level) => set({ level }),
      setDailyMinutes: (dailyMinutes) => set({ dailyMinutes }),
      setAppearance: (appearance) => set({ appearance }),
      setSoundsEnabled: (soundsEnabled) => set({ soundsEnabled }),
      setPseudo: (pseudo) => set({ pseudo }),
      completeOnboarding: () => set({ onboarded: true }),
      resetOnboarding: () => set({ onboarded: false }),
    }),
    {
      name: "skalzy.settings.v1",
      version: SETTINGS_VERSION,
      storage: createJSONStorage(() => AsyncStorage),
      migrate: migrateSettings,
      // Les champs ajoutés après coup (apparence, sons) prennent leur valeur par défaut à la relecture.
      partialize: ({ onboarded, themeId, goal, level, dailyMinutes, appearance, soundsEnabled, pseudo }) => ({
        onboarded,
        themeId,
        goal,
        level,
        dailyMinutes,
        appearance,
        soundsEnabled,
        pseudo,
      }),
    },
  ),
);

/**
 * Inventaire de TOUS les stores persistés (AsyncStorage) : relus au démarrage, et tous effacés par
 * « Nouveau départ » / « Réinitialiser la progression » (services/reset). Un nouveau store persisté va ici
 * (le test src/__tests__/reset.test.ts échoue sinon).
 */
export const PERSISTED_STORES = [
  useSettings,
  useProgress,
  useEntitlements,
  useAccount,
  useNotifications,
  useAlerts,
  useSocial,
  useConsent,
] as const;

const areAllStoresHydrated = () => PERSISTED_STORES.every((store) => store.persist.hasHydrated());

/** Vrai quand les stores persistés sont relus depuis le disque. */
export function useStoresHydrated(): boolean {
  const [hydrated, setHydrated] = useState(areAllStoresHydrated);
  useEffect(() => {
    const check = () => setHydrated(areAllStoresHydrated());
    const unsubs = PERSISTED_STORES.map((store) => store.persist.onFinishHydration(check));
    check();
    return () => unsubs.forEach((unsub) => unsub());
  }, []);
  return hydrated;
}

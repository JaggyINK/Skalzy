import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { type ThemeId } from "../theme/themes";
import { useAccount } from "./accountStore";
import { useEntitlements } from "./entitlementsStore";
import { useProgress } from "./progressStore";

export type GoalId = "lancer" | "side" | "scaler" | "curieux";

export const GOALS: readonly { id: GoalId; emoji: string; label: string }[] = [
  { id: "lancer", emoji: "🚀", label: "Lancer mon premier business" },
  { id: "side", emoji: "💸", label: "Un revenu en plus à côté" },
  { id: "scaler", emoji: "📈", label: "Faire grandir ma boutique" },
  { id: "curieux", emoji: "🤓", label: "Juste comprendre le e-commerce" },
];

export const DAILY_MINUTES = [5, 10, 15, 20] as const;
export type DailyMinutes = (typeof DAILY_MINUTES)[number];

interface SettingsData {
  onboarded: boolean;
  themeId: ThemeId;
  goal: GoalId | null;
  dailyMinutes: DailyMinutes;
  notificationsEnabled: boolean;
}

interface SettingsActions {
  setTheme: (themeId: ThemeId) => void;
  setGoal: (goal: GoalId) => void;
  setDailyMinutes: (minutes: DailyMinutes) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  completeOnboarding: () => void;
  resetOnboarding: () => void;
}

const initial: SettingsData = {
  onboarded: false,
  themeId: "menthe",
  goal: null,
  dailyMinutes: 10,
  notificationsEnabled: false,
};

export const useSettings = create<SettingsData & SettingsActions>()(
  persist(
    (set) => ({
      ...initial,
      setTheme: (themeId) => set({ themeId }),
      setGoal: (goal) => set({ goal }),
      setDailyMinutes: (dailyMinutes) => set({ dailyMinutes }),
      setNotificationsEnabled: (notificationsEnabled) => set({ notificationsEnabled }),
      completeOnboarding: () => set({ onboarded: true }),
      resetOnboarding: () => set({ onboarded: false }),
    }),
    {
      name: "skalzy.settings.v1",
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ onboarded, themeId, goal, dailyMinutes, notificationsEnabled }) => ({
        onboarded,
        themeId,
        goal,
        dailyMinutes,
        notificationsEnabled,
      }),
    },
  ),
);

const PERSISTED_STORES = [useSettings, useProgress, useEntitlements, useAccount] as const;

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

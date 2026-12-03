// Centre d'alertes : journal local (AsyncStorage). Pour le synchroniser plus tard, il suffit
// de pousser / relire `alerts` ici (les identifiants sont stables, donc idempotents).
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { addAlerts, type AlertLog, type AppAlert, markAllRead, unreadCount } from "../lib/alerts";

interface AlertsActions {
  push: (incoming: readonly Omit<AppAlert, "read">[]) => void;
  markAllRead: () => void;
  clear: () => void;
}

export const useAlerts = create<AlertLog & AlertsActions>()(
  persist(
    (set) => ({
      alerts: [],
      knownIds: [],
      push: (incoming) =>
        set((s) => {
          const next = addAlerts(s, incoming);
          return next === s ? s : next;
        }),
      markAllRead: () => set((s) => ({ alerts: markAllRead(s.alerts) })),
      clear: () => set({ alerts: [] }),
    }),
    {
      name: "skalzy.alerts.v1",
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ alerts, knownIds }) => ({ alerts, knownIds }),
    },
  ),
);

export function useUnreadAlerts(): number {
  return useAlerts((s) => unreadCount(s.alerts));
}

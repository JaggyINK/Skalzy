// Notifications : réglages par type, heure du rappel, autorisation iOS et historique de planification.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { type PermissionStatus } from "../lib/notifications/permission";
import { type PlanHistory, settleHistory } from "../lib/notifications/planner";
import {
  clampReminderMinutes,
  DEFAULT_PREFS,
  type NotificationKind,
  type NotificationPrefs,
  type PlannedNotification,
} from "../lib/notifications/types";

interface NotificationsData extends PlanHistory {
  prefs: NotificationPrefs;
  permission: PermissionStatus;
  /** iOS peut encore afficher sa demande (false après un refus : il faut passer par les Réglages). */
  canAskAgain: boolean;
  /** Dernier refus (« Pas maintenant » ou refus iOS), en ms. */
  declinedAt: number | null;
}

interface NotificationsActions {
  setKindEnabled: (kind: NotificationKind, enabled: boolean) => void;
  setReminderMinutes: (minutes: number) => void;
  setPermission: (status: PermissionStatus, canAskAgain: boolean) => void;
  markDeclined: (now: number) => void;
  /** Enregistre le plan programmé (l'historique a déjà été « réglé » à `now`). */
  recordPlan: (plan: readonly PlannedNotification[], history: PlanHistory) => void;
  /** Historique à jour à l'instant `now` (notifications passées comptées comme parties). */
  settledHistory: (now: number) => PlanHistory;
}

const initial: NotificationsData = {
  prefs: DEFAULT_PREFS,
  permission: "undetermined",
  canAskAgain: true,
  declinedAt: null,
  lastPlan: [],
  sent: [],
  lastMessage: {},
};

export const useNotifications = create<NotificationsData & NotificationsActions>()(
  persist(
    (set, get) => ({
      ...initial,
      setKindEnabled: (kind, enabled) =>
        set((s) => ({ prefs: { ...s.prefs, enabled: { ...s.prefs.enabled, [kind]: enabled } } })),
      setReminderMinutes: (minutes) => set((s) => ({ prefs: { ...s.prefs, reminderMinutes: clampReminderMinutes(minutes) } })),
      setPermission: (permission, canAskAgain) =>
        set((s) => (s.permission === permission && s.canAskAgain === canAskAgain ? s : { permission, canAskAgain })),
      markDeclined: (now) => set({ declinedAt: now }),
      recordPlan: (plan, history) =>
        set({
          lastPlan: plan.map(({ kind, date, messageIndex }) => ({ kind, date, messageIndex })),
          sent: [...history.sent],
          lastMessage: history.lastMessage,
        }),
      settledHistory: (now) => {
        const { lastPlan, sent, lastMessage } = get();
        return settleHistory({ lastPlan, sent, lastMessage }, now);
      },
    }),
    {
      name: "skalzy.notifications.v1",
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ prefs, permission, canAskAgain, declinedAt, lastPlan, sent, lastMessage }) => ({
        prefs,
        permission,
        canAskAgain,
        declinedAt,
        lastPlan,
        sent,
        lastMessage,
      }),
      // Nouveaux types ajoutés plus tard : activés par défaut.
      merge: (persisted, current) => {
        const data = (persisted ?? {}) as Partial<NotificationsData>;
        return {
          ...current,
          ...data,
          prefs: {
            reminderMinutes: data.prefs?.reminderMinutes ?? DEFAULT_PREFS.reminderMinutes,
            enabled: { ...DEFAULT_PREFS.enabled, ...data.prefs?.enabled },
          },
        };
      },
    },
  ),
);

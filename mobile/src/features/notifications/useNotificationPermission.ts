import * as Haptics from "expo-haptics";
import { useCallback } from "react";

import { shouldOfferPermission } from "../../lib/notifications/permission";
import { openSystemSettings, requestPermission } from "../../services/notifications/native";
import { useNotifications } from "../../store/notificationsStore";
import { useProgress } from "../../store/progressStore";

/** Autorisation iOS : état connu, demande système, refus (pas de nouvelle proposition avant 7 jours). */
export function useNotificationPermission() {
  const status = useNotifications((s) => s.permission);
  const canAskAgain = useNotifications((s) => s.canAskAgain);
  const setPermission = useNotifications((s) => s.setPermission);
  const markDeclined = useNotifications((s) => s.markDeclined);

  /** Demande système iOS. Renvoie true si c'est accordé. */
  const ask = useCallback(async (): Promise<boolean> => {
    try {
      const info = await requestPermission();
      setPermission(info.status, info.canAskAgain);
      if (info.status === "granted") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        return true;
      }
    } catch {
      // Module natif indisponible : traité comme un refus.
    }
    markDeclined(Date.now());
    return false;
  }, [setPermission, markDeclined]);

  const decline = useCallback(() => markDeclined(Date.now()), [markDeclined]);

  return { status, canAskAgain, ask, decline, openSettings: openSystemSettings };
}

/** Faut-il montrer l'écran de Puffy maintenant (après une leçon) ? Lu au moment de l'appui. */
export function shouldOfferNotificationsNow(): boolean {
  const { permission, declinedAt } = useNotifications.getState();
  const lessons = Object.keys(useProgress.getState().completedLessons).length;
  return shouldOfferPermission({ status: permission, declinedAt }, lessons, Date.now());
}

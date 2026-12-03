import { useEffect } from "react";

import { subscribeToTaps } from "../../services/notifications/native";
import { useSettings } from "../../store/settingsStore";
import { openAppPath } from "./openAppPath";

/** Lancement à froid : on laisse la redirection de démarrage (index -> accueil) se faire avant d'empiler l'écran. */
const COLD_START_DELAY_MS = 350;

/** Taper une notification ouvre le bon écran (deep link skalzy://…). Actif une fois l'app prête. */
export function useNotificationTaps(ready: boolean): void {
  useEffect(() => {
    if (!ready) return;
    const startedAt = Date.now();
    const timers: ReturnType<typeof setTimeout>[] = [];
    const unsubscribe = subscribeToTaps((path) => {
      if (!useSettings.getState().onboarded) return;
      const wait = Math.max(0, COLD_START_DELAY_MS - (Date.now() - startedAt));
      timers.push(setTimeout(() => openAppPath(path), wait));
    });
    return () => {
      unsubscribe();
      timers.forEach(clearTimeout);
    };
  }, [ready]);
}

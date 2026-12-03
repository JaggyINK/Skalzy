import * as Haptics from "expo-haptics";
import { useCallback, useRef, useState } from "react";

import type { AuthOutcome } from "../../services/auth/authService";

/** Exécute une action de compte : état « en cours », message d'erreur, retour haptique. */
export function useAuthAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const run = useCallback(async (action: () => Promise<AuthOutcome>): Promise<AuthOutcome | null> => {
    if (inFlight.current) return null;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const outcome = await action();
      if (outcome.ok) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      else if (!outcome.cancelled) {
        setError(outcome.message);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      return outcome;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }, []);

  return { busy, error, setError, run };
}

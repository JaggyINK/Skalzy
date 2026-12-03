import * as Haptics from "expo-haptics";
import { useCallback, useState } from "react";
import { AccessibilityInfo } from "react-native";

import { purchaseWithWaiver } from "../../store/consentStore";

const NUDGE_ANNOUNCEMENT = "Coche d'abord la case sur le droit de rétractation pour continuer.";

/**
 * Case de renonciation + garde d'achat : tant qu'elle n'est pas cochée, l'achat n'est pas lancé
 * (la case tremble). Une fois cochée, l'acceptation est horodatée en local puis l'achat démarre.
 */
export function useWaiverGate() {
  const [checked, setChecked] = useState(false);
  const [nudge, setNudge] = useState(0);

  const guard = useCallback(
    async <T,>(productId: string, run: () => Promise<T>): Promise<T | null> => {
      const outcome = await purchaseWithWaiver(checked, productId, run);
      if (!outcome.blocked) return outcome.result;
      setNudge((n) => n + 1);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      AccessibilityInfo.announceForAccessibility(NUDGE_ANNOUNCEMENT);
      return null;
    },
    [checked],
  );

  const reset = useCallback(() => {
    setChecked(false);
    setNudge(0);
  }, []);

  return { checked, setChecked, nudge, guard, reset };
}

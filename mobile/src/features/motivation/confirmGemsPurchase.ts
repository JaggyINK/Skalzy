import * as Haptics from "expo-haptics";
import { Alert } from "react-native";

import { formatGems } from "../../lib/motivation/gems";
import { SHOP_REFUSAL_TEXT } from "../../lib/motivation/shop";
import type { ShopOutcome } from "../../services/gems";

/** Confirme un achat en gemmes, puis l'exécute (haptique et message d'erreur en français). Boutique et feuille Série. */
export function confirmGemsPurchase(title: string, cost: number, run: () => Promise<ShopOutcome>, onDone?: () => void, onCancel?: () => void) {
  Alert.alert(title, `Ça te coûtera ${formatGems(cost)} gemmes.`, [
    { text: "Annuler", style: "cancel", onPress: onCancel },
    {
      text: "Acheter",
      onPress: async () => {
        const result = await run();
        if (result.ok) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          onDone?.();
        } else {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          Alert.alert("Achat impossible", SHOP_REFUSAL_TEXT[result.reason]);
          onCancel?.();
        }
      },
    },
  ]);
}

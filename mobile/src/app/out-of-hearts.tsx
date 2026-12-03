import { router } from "expo-router";
import { View } from "react-native";

import { OutOfLivesView } from "../features/lives/OutOfLivesView";
import { useColors } from "../theme/useTheme";

/** « Plus de vies », ouvert quand on veut commencer une leçon à 0 vie (ou depuis le compteur). */
export default function OutOfHeartsScreen() {
  const c = useColors();
  const back = () => (router.canGoBack() ? router.back() : router.replace("/learn"));
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <OutOfLivesView
        onWait={() => router.dismissTo("/learn")}
        // La révision remplace cet écran : à la fin, « Continuer » ramène là où on était.
        onReview={() => router.replace("/review")}
        onResume={back}
        resumeLabel="C'est parti"
      />
    </View>
  );
}

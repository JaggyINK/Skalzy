import { router } from "expo-router";
import { StyleSheet } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { useColors } from "../../../theme/useTheme";
import { OutOfLivesView } from "../../lives/OutOfLivesView";

interface OutOfHeartsProps {
  /** Des vies sont revenues : on reprend la leçon là où on en était. */
  onResume: () => void;
}

/** Plus de vies pendant une leçon : écran « Plus de vies » par-dessus la leçon (qui reste en mémoire). */
export function OutOfHearts({ onResume }: OutOfHeartsProps) {
  const c = useColors();
  return (
    <Animated.View entering={FadeIn} style={[StyleSheet.absoluteFill, styles.root, { backgroundColor: c.bg }]} accessibilityViewIsModal>
      <OutOfLivesView
        onWait={() => router.dismissTo("/learn")}
        onReview={() => router.push("/review")}
        onResume={onResume}
        resumeLabel="Reprendre la leçon"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 10 },
});

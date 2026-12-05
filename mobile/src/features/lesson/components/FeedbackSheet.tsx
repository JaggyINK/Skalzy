import { useEffect } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import Animated, { SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../../../components/Button";
import { Markdown } from "../../../components/Markdown";
import { Puffy } from "../../../components/Puffy";
import { Txt } from "../../../components/Txt";
import { radius, space } from "../../../theme/tokens";
import { SHADOW } from "../../../theme/themes";
import { useColors } from "../../../theme/useTheme";
import type { GradeResult } from "../engine/grading";
import { Icon } from "../../../components/Icon";

const PRAISES = ["Bien joué !", "Excellent !", "Parfait !", "Bravo !", "Tu gères !"];

interface FeedbackSheetProps {
  result: GradeResult;
  explanation: string;
  /** Graine stable pour choisir le message (évite de changer à chaque rendu). */
  seed: number;
  onContinue: () => void;
}

/** Feuille de retour après VÉRIFIER : succès (teinte du thème) ou erreur (rouge + bonne réponse). */
export function FeedbackSheet({ result, explanation, seed, onContinue }: FeedbackSheetProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const ok = result.correct;
  const title = ok ? PRAISES[seed % PRAISES.length] : "Pas tout à fait…";
  const titleColor = ok ? c.accent : c.errorDark;

  // VoiceOver (iOS) : accessibilityLiveRegion n'existe que sur Android ; on annonce le verdict et la solution.
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(ok ? title : `${title} Bonne réponse : ${result.solution}`);
  }, [ok, title, result.solution]);

  return (
    <Animated.View
      entering={SlideInDown.duration(260)}
      style={[
        styles.sheet,
        { backgroundColor: ok ? c.tint : c.errorTint, paddingBottom: insets.bottom + space.md },
      ]}
      accessibilityViewIsModal
    >
      <View style={styles.head}>
        <Puffy size={64} pose={ok ? "bravo" : "oups"} float={false} reactKey={seed} />
        <Txt variant="title" color={titleColor} style={styles.flex} accessibilityRole="header">
          {title}
        </Txt>
        <Icon name={ok ? "check" : "cross"} size={36} />
      </View>
      {!ok && (
        <View style={styles.solution}>
          <Txt variant="label" color={c.errorDark}>
            Bonne réponse
          </Txt>
          <Txt variant="bodyBold" color={c.errorDark}>
            {result.solution}
          </Txt>
        </View>
      )}
      <Markdown variant="caption" color={c.ink}>
        {explanation}
      </Markdown>
      <Button label="Continuer" variant={ok ? "primary" : "danger"} onPress={onContinue} style={styles.button} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
    gap: space.md,
    shadowColor: SHADOW,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
  },
  head: { flexDirection: "row", alignItems: "center", gap: space.md },
  flex: { flex: 1 },
  solution: { gap: 2 },
  button: { marginTop: space.xs },
});

import * as Haptics from "expo-haptics";
import { useEffect } from "react";
import { AccessibilityInfo, Modal, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { Button } from "../../components/Button";
import { Confetti } from "../../components/Confetti";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { type LeagueResult, resultMessage, tierInfo } from "../../lib/social/league";
import { playSound } from "../../services/sounds";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { LeagueBadge } from "./LeagueBadge";

const TRAVEL = 120;

/**
 * Fin de semaine : l'ancien badge s'efface pendant que le nouveau monte (promotion, confettis) ou
 * descend (relégation). Avec « Réduire les animations » : simple fondu, sans déplacement.
 */
export function LeagueResultOverlay({ result, onClose }: { result: LeagueResult; onClose: () => void }) {
  const c = useColors();
  const reduceMotion = useReduceMotion();
  const promoted = result.outcome === "promu";
  const relegated = result.outcome === "relegue";
  const direction = promoted ? 1 : relegated ? -1 : 0;
  const { title, body } = resultMessage(result);

  const oldY = useSharedValue(0);
  const oldOpacity = useSharedValue(direction === 0 ? 0 : 1);
  const newY = useSharedValue(reduceMotion ? 0 : direction * TRAVEL);
  const newScale = useSharedValue(reduceMotion || direction === 0 ? 1 : 0.6);
  const newOpacity = useSharedValue(direction === 0 || reduceMotion ? 1 : 0);

  useEffect(() => {
    void Haptics.notificationAsync(promoted ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
    if (promoted) playSound("trophy");
    AccessibilityInfo.announceForAccessibility(`${title}. ${body}`);
    if (reduceMotion || direction === 0) {
      oldOpacity.set(withTiming(0, { duration: 200 }));
      return;
    }
    const ease = Easing.out(Easing.cubic);
    // L'ancien badge part dans le sens inverse (vers le bas si on monte, vers le haut si on descend).
    oldY.set(withDelay(500, withTiming(-direction * TRAVEL * 0.6, { duration: 500, easing: ease })));
    oldOpacity.set(withDelay(500, withTiming(0, { duration: 400 })));
    newOpacity.set(withDelay(700, withTiming(1, { duration: 250 })));
    newY.set(withDelay(700, withSpring(0, { damping: 11, stiffness: 140 })));
    newScale.set(withDelay(700, withSequence(withSpring(1.15, { damping: 7 }), withSpring(1, { damping: 10 }))));
  }, [reduceMotion, direction, promoted, title, body, oldY, oldOpacity, newY, newScale, newOpacity]);

  const oldStyle = useAnimatedStyle(() => ({ opacity: oldOpacity.get(), transform: [{ translateY: -oldY.get() }] }));
  const newStyle = useAnimatedStyle(() => ({
    opacity: newOpacity.get(),
    transform: [{ translateY: newY.get() }, { scale: newScale.get() }],
  }));

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.scrim, { backgroundColor: c.scrim }]}>
        <Animated.View entering={FadeIn.duration(250)} style={[styles.card, { backgroundColor: c.bg, borderColor: c.line }]} accessibilityViewIsModal>
          <Txt variant="label" color={promoted ? c.accent : relegated ? c.errorDark : c.muted} center>
            {promoted ? "▲ Promotion" : relegated ? "▼ Relégation" : "Fin de semaine"}
          </Txt>
          <View style={styles.stage}>
            {direction !== 0 && (
              <Animated.View style={[styles.badge, oldStyle]}>
                <LeagueBadge tier={result.tier} size={110} decorative />
              </Animated.View>
            )}
            <Animated.View style={[styles.badge, newStyle]}>
              <LeagueBadge tier={result.newTier} size={110} />
            </Animated.View>
          </View>
          <Txt variant="title" center accessibilityRole="header">
            {title}
          </Txt>
          <Txt variant="body" muted center>
            {body}
          </Txt>
          <View style={styles.puffyRow}>
            <Puffy size={72} pose={promoted ? "fete" : relegated ? "reflechit" : "bravo"} float={false} />
            <Txt variant="caption" muted style={styles.flex}>
              {promoted
                ? `Bienvenue en ligue ${tierInfo(result.newTier).name} : les adversaires sont plus coriaces ici !`
                : relegated
                  ? "Pas de panique : le top 7 de la semaine remonte d'une ligue."
                  : "Le top 7 de la semaine monte d'une ligue. À toi de jouer !"}
            </Txt>
          </View>
          <Button label="Continuer" onPress={onClose} />
          {promoted && !reduceMotion && <Confetti count={36} burstKey={result.weekStart} />}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.lg },
  card: { width: "100%", maxWidth: 420, borderRadius: radius.lg, borderWidth: 2, padding: space.xl, gap: space.md, overflow: "hidden" },
  stage: { height: 170, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute" },
  puffyRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  flex: { flex: 1 },
});

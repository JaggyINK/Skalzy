import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { memo, useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { Txt } from "../../components/Txt";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { formatGems } from "../../lib/motivation/gems";
import { useProgress } from "../../store/progressStore";
import { FONT_SCALE, fonts, HIT } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { playSound } from "../../services/sounds";

/** Gemmes 💎 de l'en-tête : « +N » qui s'envole et petit rebond à chaque gain ; un appui ouvre la boutique. */
export const GemsPill = memo(function GemsPill() {
  const c = useColors();
  const gems = useProgress((s) => s.gems);
  const reduceMotion = useReduceMotion();
  // Gain détecté pendant le rendu (pas d'effet en cascade) : clé = solde atteint.
  const [seen, setSeen] = useState(gems);
  const [gain, setGain] = useState<{ amount: number; key: number } | null>(null);
  if (gems !== seen) {
    setSeen(gems);
    setGain(gems > seen ? { amount: gems - seen, key: gems } : null);
  }

  const bump = useSharedValue(1);
  const lift = useSharedValue(0);
  const fade = useSharedValue(0);

  useEffect(() => {
    if (!gain) return;
    playSound("gems");
    if (reduceMotion) {
      fade.set(withSequence(withTiming(1, { duration: 120 }), withDelay(900, withTiming(0, { duration: 200 }))));
      return;
    }
    bump.set(withSequence(withTiming(1.3, { duration: 130 }), withSpring(1, { damping: 7, stiffness: 220 })));
    lift.set(0);
    lift.set(withTiming(-22, { duration: 1100, easing: Easing.out(Easing.cubic) }));
    fade.set(withSequence(withTiming(1, { duration: 150 }), withDelay(650, withTiming(0, { duration: 300 }))));
  }, [gain, reduceMotion, bump, lift, fade]);

  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: bump.get() }] }));
  const gainStyle = useAnimatedStyle(() => ({ opacity: fade.get(), transform: [{ translateY: lift.get() }] }));

  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        router.push("/shop");
      }}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={`${gems} gemme${gems > 1 ? "s" : ""}`}
      accessibilityHint="Ouvre la boutique"
      style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
    >
      <Animated.View style={iconStyle}>
        <Txt style={styles.icon} maxFontSizeMultiplier={FONT_SCALE.compact}>💎</Txt>
      </Animated.View>
      <Txt style={styles.value} color={c.gem} maxFontSizeMultiplier={FONT_SCALE.compact}>
        {formatGems(gems)}
      </Txt>
      {gain && (
        <Animated.View pointerEvents="none" style={[styles.gain, gainStyle]} importantForAccessibility="no-hide-descendants">
          <View style={[styles.gainBubble, { backgroundColor: c.gem }]}>
            <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.gainText} color={c.onColor}>
              +{gain.amount}
            </Txt>
          </View>
        </Animated.View>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  pill: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: HIT, paddingHorizontal: 6 },
  pressed: { opacity: 0.6 },
  icon: { fontSize: 19, lineHeight: 26 },
  value: { fontFamily: fonts.black, fontSize: 17, lineHeight: 22 },
  gain: { position: "absolute", top: 0, right: -4 },
  gainBubble: { borderRadius: 10, paddingHorizontal: 6, paddingVertical: 1 },
  gainText: { fontFamily: fonts.black, fontSize: 12, lineHeight: 16 },
});

import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";

import { Txt } from "../../components/Txt";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { badgeLabel } from "../../lib/alerts";
import { useUnreadAlerts } from "../../store/alertsStore";
import { FONT_SCALE, fonts, HIT } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

/** Cloche de l'en-tête de l'accueil, avec le nombre d'alertes non lues (petit rebond quand il augmente). */
export function AlertsBell() {
  const c = useColors();
  const unread = useUnreadAlerts();
  const reduceMotion = useReduceMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (unread === 0 || reduceMotion) return;
    scale.value = withSequence(withTiming(1.25, { duration: 120 }), withSpring(1, { damping: 8 }));
  }, [unread, reduceMotion, scale]);

  const badgeStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      onPress={() => router.push("/alerts")}
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? `Alertes, ${unread} non lue${unread > 1 ? "s" : ""}` : "Alertes"}
      hitSlop={4}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <SymbolView name="bell.fill" tintColor={unread > 0 ? c.accent : c.muted} size={22} type="monochrome" />
      {unread > 0 && (
        <Animated.View style={[styles.badge, { backgroundColor: c.heart, borderColor: c.bg }, badgeStyle]}>
          <View>
            <Txt style={styles.badgeText} color={c.onColor} maxFontSizeMultiplier={FONT_SCALE.badge}>
              {badgeLabel(unread)}
            </Txt>
          </View>
        </Animated.View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: HIT, height: HIT, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.6 },
  badge: {
    position: "absolute",
    top: 4,
    right: 2,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontFamily: fonts.black, fontSize: 11, lineHeight: 14 },
});

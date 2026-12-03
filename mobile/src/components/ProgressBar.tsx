import { useEffect } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { SHINE } from "../theme/themes";
import { useColors } from "../theme/useTheme";

interface ProgressBarProps {
  /** De 0 à 1. */
  value: number;
  height?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function ProgressBar({ value, height = 16, color, style, accessibilityLabel }: ProgressBarProps) {
  const c = useColors();
  const clamped = Math.min(1, Math.max(0, value));
  const progress = useSharedValue(clamped);

  useEffect(() => {
    progress.value = withSpring(clamped, { damping: 11, stiffness: 150, mass: 0.9 });
  }, [clamped, progress]);

  const fill = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel ?? "Progression"}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[styles.track, { height, borderRadius: height / 2, backgroundColor: c.line }, style]}
    >
      <Animated.View style={[styles.fill, { borderRadius: height / 2, backgroundColor: color ?? c.progress }, fill]}>
        <View style={[styles.shine, { height: height / 4, top: height / 4, borderRadius: height }]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flex: 1, overflow: "hidden" },
  fill: { height: "100%", minWidth: 0 },
  shine: { position: "absolute", left: 8, right: 8, backgroundColor: SHINE },
});

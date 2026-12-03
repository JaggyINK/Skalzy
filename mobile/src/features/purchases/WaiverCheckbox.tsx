import * as Haptics from "expo-haptics";
import { SymbolView } from "expo-symbols";
import { memo, useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { Txt } from "../../components/Txt";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { WITHDRAWAL_WAIVER_TEXT } from "../../lib/legal";
import { FONT_SCALE, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

interface WaiverCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Incrémenté quand on tente d'acheter sans cocher : la case tremble et passe en rouge. */
  nudge: number;
}

/** Case obligatoire de renonciation au droit de rétractation (CGU art. 9). Jamais pré-cochée. */
export const WaiverCheckbox = memo(function WaiverCheckbox({ checked, onChange, nudge }: WaiverCheckboxProps) {
  const c = useColors();
  const reduceMotion = useReduceMotion();
  const shake = useSharedValue(0);
  const pop = useSharedValue(1);
  const warn = nudge > 0 && !checked;

  useEffect(() => {
    if (nudge === 0 || reduceMotion) return;
    shake.value = withSequence(
      withTiming(-8, { duration: 50 }),
      withTiming(8, { duration: 50 }),
      withTiming(-6, { duration: 50 }),
      withTiming(6, { duration: 50 }),
      withTiming(0, { duration: 50 }),
    );
  }, [nudge, reduceMotion, shake]);

  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const boxStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  const toggle = () => {
    void Haptics.selectionAsync();
    if (!reduceMotion) pop.value = withSequence(withTiming(0.85, { duration: 70 }), withSpring(1, { damping: 8, stiffness: 260 }));
    onChange(!checked);
  };

  const border = checked ? c.primary : warn ? c.error : c.line;

  return (
    <Animated.View style={shakeStyle}>
      <Pressable
        onPress={toggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={WITHDRAWAL_WAIVER_TEXT}
        accessibilityHint="Obligatoire pour acheter"
        style={[styles.row, { borderColor: warn ? c.error : c.line, backgroundColor: warn ? c.errorTint : c.surface }]}
      >
        <Animated.View style={[styles.box, { borderColor: border, backgroundColor: checked ? c.primary : c.bg }, boxStyle]}>
          {checked && <SymbolView name="checkmark" tintColor={c.onPrimary} size={14} weight="heavy" type="monochrome" />}
        </Animated.View>
        <View style={styles.flex}>
          <Txt maxFontSizeMultiplier={FONT_SCALE.badge} variant="caption" color={warn ? c.errorDark : c.ink} style={styles.text}>
            {WITHDRAWAL_WAIVER_TEXT}
          </Txt>
        </View>
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.md,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    minHeight: 44,
  },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: "center", justifyContent: "center", marginTop: 1 },
  flex: { flex: 1 },
  text: { fontSize: 12, lineHeight: 16 },
});

import * as Haptics from "expo-haptics";
import { memo, useCallback } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { FONT_SCALE, fonts, HIT } from "../theme/tokens";
import { Txt } from "./Txt";
import { Icon, type IconName } from "./Icon";

interface StatPillProps {
  icon: IconName;
  value: string | number;
  color: string;
  accessibilityLabel: string;
  /** Rend la pastille touchable (ouvre le menu détaillé). */
  onPress?: () => void;
  accessibilityHint?: string;
}

export const StatPill = memo(function StatPill({ icon, value, color, accessibilityLabel, onPress, accessibilityHint }: StatPillProps) {
  const handlePress = useCallback(() => {
    void Haptics.selectionAsync();
    onPress?.();
  }, [onPress]);

  const content = (
    <>
      <Icon name={icon} size={24} />
      <Txt style={styles.value} color={color} maxFontSizeMultiplier={FONT_SCALE.compact}>
        {value}
      </Txt>
    </>
  );

  if (!onPress) {
    return (
      <View style={styles.pill} accessible accessibilityLabel={accessibilityLabel}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      onPress={handlePress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  pill: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: HIT, paddingHorizontal: 6 },
  pressed: { opacity: 0.6 },
  value: { fontFamily: fonts.black, fontSize: 17, lineHeight: 22 },
});

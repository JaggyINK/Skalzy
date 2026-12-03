import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { Pressable, StyleSheet } from "react-native";

import { HIT } from "../theme/tokens";
import { useColors } from "../theme/useTheme";

interface IconButtonProps {
  symbol: SymbolViewProps["name"];
  onPress: () => void;
  accessibilityLabel: string;
  color?: string;
  size?: number;
}

/** Bouton icône SF Symbol avec une cible tactile de 44 pt. */
export function IconButton({ symbol, onPress, accessibilityLabel, color, size = 22 }: IconButtonProps) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={6}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <SymbolView name={symbol} tintColor={color ?? c.muted} size={size} weight="bold" type="monochrome" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: HIT, height: HIT, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.5 },
});

import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";

import { Txt } from "../../components/Txt";
import type { Hunger } from "../../lib/puffy/care";
import { fonts, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { HUNGER_LABEL } from "./usePuffyCompanion";

/** Pastille « Rassasié / Petit creux / Affamé ». */
export function HungerChip({ hunger, style }: { hunger: Hunger; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  const color = hunger === "full" ? c.success : hunger === "hungry" ? c.streak : c.error;
  return (
    <View style={[styles.chip, { backgroundColor: c.bg }, style]} accessible accessibilityLabel={`Faim de Puffy : ${HUNGER_LABEL[hunger]}`}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Txt variant="caption" style={styles.text}>
        {HUNGER_LABEL[hunger]}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontFamily: fonts.bold },
});

import * as Haptics from "expo-haptics";
import { memo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { fonts, HIT, radius, space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";
import { Txt } from "./Txt";

export interface SegmentOption<T extends string> {
  id: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Nom du groupe lu par VoiceOver (« Apparence »). */
  accessibilityLabel: string;
}

/** Sélecteur segmenté façon iOS : un groupe de boutons radio de 44 pt minimum. */
function SegmentedControlBase<T extends string>({ options, value, onChange, accessibilityLabel }: SegmentedControlProps<T>) {
  const c = useColors();
  return (
    <View
      style={[styles.track, { backgroundColor: c.surface, borderColor: c.line }]}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
    >
      {options.map((option, i) => {
        const selected = option.id === value;
        return (
          <Pressable
            key={option.id}
            onPress={() => {
              if (selected) return;
              void Haptics.selectionAsync();
              onChange(option.id);
            }}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected, checked: selected }}
            accessibilityHint={`${i + 1} sur ${options.length}`}
            style={[styles.segment, selected && { backgroundColor: c.bg, borderColor: c.primary }]}
          >
            <Txt style={styles.label} color={selected ? c.ink : c.muted} numberOfLines={1} maxFontSizeMultiplier={1.4}>
              {option.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export const SegmentedControl = memo(SegmentedControlBase) as typeof SegmentedControlBase;

const styles = StyleSheet.create({
  track: { flexDirection: "row", borderWidth: 2, borderRadius: radius.pill, padding: 3 },
  segment: {
    flex: 1,
    minHeight: HIT,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.xs,
  },
  label: { fontFamily: fonts.extrabold, fontSize: 15 },
});

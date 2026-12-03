import * as Haptics from "expo-haptics";
import { memo } from "react";
import { Pressable, ScrollView, StyleSheet } from "react-native";

import { Txt } from "../../components/Txt";
import { fonts, HIT, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import type { Parcours, ParcoursId } from "../../types/content";

interface ParcoursChipsProps {
  parcours: readonly Parcours[];
  selected: ParcoursId;
  onSelect: (id: ParcoursId) => void;
}

/** Puces horizontales des 5 parcours (défilement). */
export const ParcoursChips = memo(function ParcoursChips({ parcours, selected, onSelect }: ParcoursChipsProps) {
  const c = useColors();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole="tablist"
    >
      {parcours.map((p) => {
        const active = p.id === selected;
        return (
          <Pressable
            key={p.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`Parcours ${p.order} : ${p.title}`}
            onPress={() => {
              void Haptics.selectionAsync();
              onSelect(p.id);
            }}
            style={[
              styles.chip,
              {
                backgroundColor: active ? c.primary : c.bg,
                borderColor: active ? c.primaryDark : c.line,
              },
            ]}
          >
            <Txt style={styles.label} color={active ? c.onPrimary : c.ink}>
              {p.emoji} {p.title}
            </Txt>
          </Pressable>
        );
      })}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  row: { gap: space.sm, paddingHorizontal: space.lg },
  chip: {
    minHeight: HIT,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderBottomWidth: 4,
    justifyContent: "center",
  },
  label: { fontFamily: fonts.extrabold, fontSize: 15 },
});

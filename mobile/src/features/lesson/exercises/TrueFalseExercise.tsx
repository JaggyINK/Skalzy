import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { ChoiceTile, type TileState } from "../../../components/ChoiceTile";
import { Markdown } from "../../../components/Markdown";
import { Txt } from "../../../components/Txt";
import { radius, space } from "../../../theme/tokens";
import { useColors } from "../../../theme/useTheme";
import type { TrueFalseExercise as TrueFalseType } from "../../../types/content";
import type { ExerciseProps } from "./types";
import { Icon } from "../../../components/Icon";

const OPTIONS = [
  { value: true, label: "Vrai", icon: "check" },
  { value: false, label: "Faux", icon: "cross" },
] as const;

export function TrueFalseExercise({ exercise, onChange, result }: ExerciseProps<TrueFalseType>) {
  const c = useColors();
  const [selected, setSelected] = useState<boolean | null>(null);

  const stateOf = (value: boolean): TileState => {
    if (!result) return value === selected ? "selected" : "idle";
    if (value === exercise.answer) return "correct";
    if (value === selected) return "wrong";
    return "dimmed";
  };

  return (
    <View style={styles.root}>
      <View style={[styles.statement, { backgroundColor: c.surface, borderColor: c.line }]}>
        <Markdown variant="heading">{exercise.statement}</Markdown>
      </View>
      <View style={styles.row}>
        {OPTIONS.map((option) => (
          <ChoiceTile
            key={option.label}
            style={styles.flex}
            center
            accessibilityLabel={option.label}
            state={stateOf(option.value)}
            disabled={!!result}
            onPress={() => {
              setSelected(option.value);
              onChange({ kind: "boolean", value: option.value });
            }}
          >
            <Icon name={option.icon} size={40} />
            <Txt variant="bodyBold">{option.label}</Txt>
          </ChoiceTile>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.xl },
  statement: { borderRadius: radius.lg, borderWidth: 2, padding: space.xl },
  row: { flexDirection: "row", gap: space.md },
  flex: { flex: 1 },
});

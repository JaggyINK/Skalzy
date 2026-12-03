import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Markdown } from "../../../components/Markdown";
import { Txt } from "../../../components/Txt";
import { fonts, HIT, radius, space } from "../../../theme/tokens";
import { useColors } from "../../../theme/useTheme";
import type { CalcExercise as CalcType } from "../../../types/content";
import { parseNumber } from "../engine/grading";
import { ContextCard } from "./ContextCard";
import type { ExerciseProps } from "./types";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "⌫"] as const;
const MAX_LENGTH = 12;

/** Calcul : clavier numérique intégré (virgule ou point acceptés, tolérance gérée à la correction). */
export function CalcExercise({ exercise, onChange, result }: ExerciseProps<CalcType>) {
  const c = useColors();
  const [raw, setRaw] = useState("");

  const press = (key: (typeof KEYS)[number]) => {
    if (result) return;
    void Haptics.selectionAsync();
    let next = raw;
    if (key === "⌫") next = raw.slice(0, -1);
    else if (key === ",") next = raw.includes(",") ? raw : (raw || "0") + ",";
    else if (raw.length < MAX_LENGTH) next = raw === "0" ? key : raw + key;
    setRaw(next);
    onChange(parseNumber(next) === null ? null : { kind: "number", raw: next });
  };

  const fieldColor = result ? (result.correct ? c.progress : c.error) : raw ? c.primary : c.line;

  return (
    <View style={styles.root}>
      <ContextCard text={exercise.context} />
      <Markdown variant="heading">{exercise.prompt}</Markdown>

      <View
        style={[styles.field, { borderColor: fieldColor, backgroundColor: result && !result.correct ? c.errorTint : c.bg }]}
        accessible
        accessibilityLabel={`Ta réponse : ${raw || "vide"} ${exercise.unit}`}
      >
        <Txt style={styles.value} color={raw ? c.ink : c.muted}>
          {raw || "0"}
        </Txt>
        {!!exercise.unit && (
          <Txt style={styles.unit} muted>
            {exercise.unit}
          </Txt>
        )}
      </View>

      <View style={styles.keypad}>
        {KEYS.map((key) => (
          <Pressable
            key={key}
            disabled={!!result}
            onPress={() => press(key)}
            accessibilityRole="button"
            accessibilityLabel={key === "⌫" ? "Effacer" : key === "," ? "Virgule" : key}
            style={({ pressed }) => [
              styles.key,
              { backgroundColor: pressed ? c.line : c.surface, borderColor: c.line },
            ]}
          >
            <Txt style={styles.keyText}>{key}</Txt>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.lg },
  field: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    gap: 6,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingVertical: space.md,
    minHeight: 64,
  },
  value: { fontFamily: fonts.black, fontSize: 30, lineHeight: 38 },
  unit: { fontFamily: fonts.extrabold, fontSize: 22 },
  keypad: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, justifyContent: "space-between" },
  key: {
    width: "31.5%",
    minHeight: HIT + 4,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  keyText: { fontFamily: fonts.extrabold, fontSize: 22, lineHeight: 28 },
});

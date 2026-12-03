import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { ChoiceTile, type TileState } from "../../../components/ChoiceTile";
import { Markdown } from "../../../components/Markdown";
import { Txt } from "../../../components/Txt";
import { space } from "../../../theme/tokens";
import { useColors } from "../../../theme/useTheme";
import type { ChoiceExercise as ChoiceExerciseType } from "../../../types/content";
import { correctChoiceText } from "../engine/grading";
import { shuffle } from "../engine/shuffle";
import { ContextCard } from "./ContextCard";
import type { ExerciseProps } from "./types";

const BLANK = "___";

/** QCM, texte à trous et mise en situation : choix mélangés, correction par le texte. */
export function ChoiceExercise({ exercise, onChange, result }: ExerciseProps<ChoiceExerciseType>) {
  const c = useColors();
  // Mélange une seule fois par affichage de l'exercice.
  const [choices] = useState(() => shuffle(exercise.choices));
  const [selected, setSelected] = useState<string | null>(null);
  const correctText = correctChoiceText(exercise);

  const select = (text: string) => {
    if (result) return;
    setSelected(text);
    onChange({ kind: "choice", text });
  };

  const stateOf = (text: string): TileState => {
    if (!result) return text === selected ? "selected" : "idle";
    if (text === correctText) return "correct";
    if (text === selected) return "wrong";
    return "dimmed";
  };

  return (
    <View style={styles.root}>
      {exercise.type === "scenario" && <ContextCard text={exercise.context} />}
      {exercise.type === "fill_blank" ? (
        <FillBlankPrompt prompt={exercise.prompt} value={selected} accent={c.accent} line={c.line} />
      ) : (
        <Markdown variant="heading">{exercise.prompt}</Markdown>
      )}
      <View style={styles.choices}>
        {choices.map((text, i) => (
          <ChoiceTile
            key={`${i}-${text}`}
            label={text}
            state={stateOf(text)}
            disabled={!!result}
            onPress={() => select(text)}
          />
        ))}
      </View>
    </View>
  );
}

function FillBlankPrompt({ prompt, value, accent, line }: { prompt: string; value: string | null; accent: string; line: string }) {
  const [before, ...rest] = prompt.split(BLANK);
  const after = rest.join(BLANK);
  return (
    <Txt
      variant="heading"
      accessibilityLabel={`${before.replace(/\*\*/g, "")} ${value ?? "blanc"} ${after.replace(/\*\*/g, "")}`}
    >
      {before.replace(/\*\*/g, "")}
      <Txt
        variant="heading"
        color={value ? accent : line}
        style={[styles.blank, { textDecorationColor: value ? accent : line }]}
      >
        {value ?? " ".repeat(4) + "____" + " ".repeat(4)}
      </Txt>
      {after.replace(/\*\*/g, "")}
    </Txt>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.xl },
  choices: { gap: space.md },
  blank: { textDecorationLine: "underline" },
});

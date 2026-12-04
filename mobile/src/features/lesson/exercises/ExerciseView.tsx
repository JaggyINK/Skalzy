import { StyleSheet, View } from "react-native";

import { Txt } from "../../../components/Txt";
import { space } from "../../../theme/tokens";
import { useColors } from "../../../theme/useTheme";
import type { Exercise } from "../../../types/content";
import { CalcExercise } from "./CalcExercise";
import { ChoiceExercise } from "./ChoiceExercise";
import { MatchExercise } from "./MatchExercise";
import { OrderExercise } from "./OrderExercise";
import { TrueFalseExercise } from "./TrueFalseExercise";
import { EXERCISE_TITLES, type ExerciseProps } from "./types";
import { IconText } from "../../../components/Icon";

/** Aiguille vers le composant de l'exercice selon son type. */
export function ExerciseView({ exercise, onChange, result, retry }: ExerciseProps<Exercise> & { retry: boolean }) {
  const c = useColors();
  return (
    <View style={styles.root}>
      {retry ? (
        <IconText icon="refresh" iconSize={20} variant="label" color={c.error}>
          On réessaie
        </IconText>
      ) : (
        <Txt variant="label" color={c.accent}>
          {EXERCISE_TITLES[exercise.type]}
        </Txt>
      )}
      {(() => {
        switch (exercise.type) {
          case "mcq":
          case "fill_blank":
          case "scenario":
            return <ChoiceExercise exercise={exercise} onChange={onChange} result={result} />;
          case "true_false":
            return <TrueFalseExercise exercise={exercise} onChange={onChange} result={result} />;
          case "order":
            return <OrderExercise exercise={exercise} onChange={onChange} result={result} />;
          case "match":
            return <MatchExercise exercise={exercise} onChange={onChange} result={result} />;
          case "calc":
            return <CalcExercise exercise={exercise} onChange={onChange} result={result} />;
        }
      })()}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.md },
});

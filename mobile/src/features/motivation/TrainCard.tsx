import { router } from "expo-router";
import { memo, useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { Button } from "../../components/Button";
import { Txt } from "../../components/Txt";
import { canBuildReview } from "../../lib/review";
import { useProgress } from "../../store/progressStore";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { Icon } from "../../components/Icon";

/** Entraînement libre depuis l'accueil : exercices ratés ou anciens (répétition espacée). */
export const TrainCard = memo(function TrainCard() {
  const c = useColors();
  const completedLessons = useProgress((s) => s.completedLessons);
  const missedExercises = useProgress((s) => s.missedExercises);
  const missedCount = Object.keys(missedExercises).length;
  const possible = useMemo(() => canBuildReview(completedLessons, missedExercises), [completedLessons, missedExercises]);

  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
      <View style={styles.row}>
        <Icon name="dumbbell" size={40} />
        <View style={styles.flex}>
          <Txt variant="bodyBold">Entraînement libre</Txt>
          <Txt variant="caption" muted>
            {!possible
              ? "Termine une leçon pour débloquer l'entraînement."
              : missedCount > 0
                ? `${missedCount} exercice${missedCount > 1 ? "s" : ""} à retravailler, plus les plus anciens. Erreurs gratuites.`
                : "Tes exercices les plus anciens reviennent pour ne rien oublier. Erreurs gratuites."}
          </Txt>
        </View>
      </View>
      <Button
        label="S'entraîner"
        variant="secondary"
        disabled={!possible}
        accessibilityHint="Lance 5 exercices déjà vus, XP et gemmes réduits"
        onPress={() => router.push({ pathname: "/review", params: { mode: "training" } })}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  card: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  row: { flexDirection: "row", alignItems: "center", gap: space.md },
  flex: { flex: 1 },
});

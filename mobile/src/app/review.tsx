import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../components/Button";
import { Puffy } from "../components/Puffy";
import { Txt } from "../components/Txt";
import { LessonPlayer } from "../features/lesson/LessonPlayer";
import { reviewSource, trainingSource } from "../features/lesson/useLessonSession";
import { REVIEW_SIZE } from "../lib/gamification";
import { buildReview, buildTraining } from "../lib/review";
import { useProgress } from "../store/progressStore";
import { space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";
import { goBack } from "../features/navigation/goBack";

/**
 * Révision (+1 vie) : 5 exercices déjà vus, ratés en priorité.
 * `?mode=training` : entraînement libre (répétition espacée, XP et gemmes réduits, pas de vie).
 */
export default function ReviewScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const training = mode === "training";
  // Tirage figé à l'ouverture : la session ne change pas quand le store bouge.
  const [source] = useState(() => {
    const { completedLessons, missedExercises, practicedAt } = useProgress.getState();
    return training
      ? trainingSource(buildTraining(completedLessons, missedExercises, practicedAt))
      : reviewSource(buildReview(completedLessons, missedExercises));
  });
  const c = useColors();
  const insets = useSafeAreaInsets();

  if (source.exercises.length < REVIEW_SIZE) {
    return (
      <View style={[styles.empty, { backgroundColor: c.bg, paddingTop: insets.top, paddingBottom: insets.bottom + space.lg }]}>
        <View style={styles.body}>
          <Puffy size={160} pose="reflechit" />
          <Txt variant="title" center accessibilityRole="header">
            {training ? "Pas encore d'entraînement" : "Pas encore de révision"}
          </Txt>
          <Txt variant="body" muted center>
            Termine une leçon : ses exercices serviront à tes {training ? "entraînements" : "révisions"}.
          </Txt>
        </View>
        <Button label="Retour" onPress={() => goBack()} />
      </View>
    );
  }
  return <LessonPlayer source={source} />;
}

const styles = StyleSheet.create({
  empty: { flex: 1, paddingHorizontal: space.xl },
  body: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.md },
});
